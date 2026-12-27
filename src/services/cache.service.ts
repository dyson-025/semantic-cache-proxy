import { createHash } from "node:crypto";

import {
  findSimilarCache,
  saveCache
} from "../repositories/cache.repository.js";

import {
  getRedisCache,
  setRedisCache
} from "../repositories/redis-cache.repository.js";

import { generateEmbedding } from "./embedding.service.js";
import { generateResponse } from "./llm.service.js";

import type {
  ChatMessage,
  GenerationOptions
} from "./llm.service.js";

import { singleFlight } from "../utils/single-flight.js";
import { withDistributedLock } from "./distributed-lock.service.js";

const SIMILARITY_THRESHOLD = 0.90;

function normalizeOptions(options: GenerationOptions = {}) {
  // Values used for cache identity and PostgreSQL filtering.
  const generationConfig = {
    temperature: options.temperature ?? 1,
    top_p: options.top_p ?? 1,
    max_tokens: options.max_tokens ?? null,
    seed: options.seed ?? null
  };

  // Values sent to Groq. Null values must be omitted.
  const generationOptions: GenerationOptions = {
    temperature: generationConfig.temperature,
    top_p: generationConfig.top_p,
    max_tokens: options.max_tokens,
    seed: options.seed
  };

  return {
    generationConfig,
    generationOptions
  };
}

function createCachePrompt(
  messages: ChatMessage[],
  generationConfig: ReturnType<typeof normalizeOptions>["generationConfig"]
) {
  return JSON.stringify({
    messages,
    generation: generationConfig
  });
}

function createRedisKey(model: string, cachePrompt: string) {
  const hash = createHash("sha256")
    .update(JSON.stringify({ model, cachePrompt }))
    .digest("hex");

  return `llm:${hash}`;
}


async function getRedisCacheSafely(key: string) {
  try {
    return await getRedisCache(key);
  } catch {
    return null;
  }
}

async function setRedisCacheSafely(
  key: string,
  response: string
) {
  try {
    await setRedisCache(key, response);
  } catch {
    // Redis is an optional cache layer.
    // The primary response is already available.
  }
}


export async function getOrGenerateResponse(
  messages: ChatMessage[],
  model: string,
  options: GenerationOptions = {}
) {
  const {
    generationConfig,
    generationOptions
  } = normalizeOptions(options);

  const cachePrompt = createCachePrompt(
    messages,
    generationConfig
  );

  const redisKey = createRedisKey(model, cachePrompt);

  return singleFlight(redisKey, async () => {
    return withDistributedLock(redisKey, async () => {

      // 1. Redis exact match
      const redisResult = await getRedisCacheSafely(redisKey);

      if (redisResult) {
        return {
          cacheHit: true as const,
          cacheLayer: "redis" as const,
          response: redisResult,
          similarity: 1,
          usage: null
        };
      }

      // 2. Generate embedding
      const embedding = await generateEmbedding(cachePrompt);

      
// 3. PostgreSQL nearest-neighbour semantic search
const candidate = await findSimilarCache(
  embedding,
  model,
  generationConfig
);

console.log(
  "Semantic cache similarity:",
  candidate?.similarity ?? null
);

console.log("Semantic cache threshold:", SIMILARITY_THRESHOLD);

if (
  candidate &&
  candidate.similarity >= SIMILARITY_THRESHOLD
) {
  await setRedisCacheSafely(redisKey, candidate.response);

  return {
    cacheHit: true as const,
    cacheLayer: "postgres" as const,
    response: candidate.response,
    similarity: candidate.similarity,
    usage: null
  };
}


      // 4. Generate response using Groq
      const result = await generateResponse(
        model,
        messages,
        generationOptions
      );

      const response = result.choices[0]?.message.content;

      if (!response) {
        throw new Error("Groq returned an empty response");
      }

      // 5. Save in PostgreSQL
      await saveCache({
        prompt: cachePrompt,
        embedding,
        response,
        model,
        generationConfig
      });

      // 6. Save in Redis
      await setRedisCacheSafely(redisKey, response);

      return {
        cacheHit: false as const,
        cacheLayer: "none" as const,
        response,
        similarity: null,
        usage: result.usage ?? null
      };
    });
  });
}
