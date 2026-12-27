
import "dotenv/config";

import autocannon from "autocannon";
import { createClient } from "redis";
import { createHash, randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

const BASE_URL = "http://127.0.0.1:3000";
const ENDPOINT = `${BASE_URL}/v1/chat/completions`;

const MODEL = "openai/gpt-oss-20b";
const REQUEST_COUNT = 20;
const MISS_REQUEST_COUNT = 5;
const AUTOCANNON_DURATION_SECONDS = 10;

const benchmarkSummary = {
  redisVerifiedHits: 0,
  postgresHits: 0,
  cacheMisses: 0,
  providerFailures: 0
};

const redis = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  disableOfflineQueue: true
});

interface ChatRequest {
  model: string;
  messages: {
    role: "user";
    content: string;
  }[];
}

interface ChatResponse {
  cache_hit: boolean;
  cache_layer: string | null;
}

function createRequest(content: string): ChatRequest {
  return {
    model: MODEL,
    messages: [
      {
        role: "user",
        content
      }
    ]
  };
}

// Keep this identical to cache.service.ts.
function getRedisKey(request: ChatRequest): string {
  const generationConfig = {
    temperature: 1,
    top_p: 1,
    max_tokens: null,
    seed: null
  };

  const cachePrompt = JSON.stringify({
    messages: request.messages,
    generation: generationConfig
  });

  const hash = createHash("sha256")
    .update(
      JSON.stringify({
        model: request.model,
        cachePrompt
      })
    )
    .digest("hex");

  return `llm:${hash}`;
}

async function sendRequest(
  request: ChatRequest
): Promise<ChatResponse> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(60_000)
  });

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${await response.text()}`
    );
  }

  return (await response.json()) as ChatResponse;
}

function printAutocannonResults(
  name: string,
  result: Awaited<ReturnType<typeof autocannon>>
) {
  console.log(`\n${name}`);

  console.table({
    requests: result.requests.total,
    errors: result.errors,
    timeouts: result.timeouts,
    throughputReqPerSec: result.requests.average,
    averageLatencyMs: result.latency.average,
    p50Ms: result.latency.p50,
    p97_5Ms: result.latency.p97_5,
    p99Ms: result.latency.p99
  });
}

async function measureSequential(
  name: string,
  operation: () => Promise<void>,
  requestCount = REQUEST_COUNT
) {
  const latencies: number[] = [];
  let errors = 0;

  console.log(`\nRunning ${name}...`);

  for (let i = 0; i < requestCount; i++) {
    const start = performance.now();

    try {
      await operation();
      latencies.push(performance.now() - start);
    } catch (error) {
      errors++;

      console.error(
        `${name} request ${i + 1} failed:`,
        error
      );
    }
  }

  latencies.sort((a, b) => a - b);

  const average = latencies.length
    ? latencies.reduce((sum, value) => sum + value, 0) /
      latencies.length
    : 0;

  function percentile(p: number): number {
    if (!latencies.length) return 0;

    const index = Math.ceil(p * latencies.length) - 1;
    return latencies[Math.max(0, index)];
  }

  console.table({
    scenario: name,
    successfulRequests: latencies.length,
    errors,
    averageMs: average.toFixed(2),
    p50Ms: percentile(0.50).toFixed(2),
    p95Ms: percentile(0.95).toFixed(2),
    p99Ms: percentile(0.99).toFixed(2)
  });

  if (errors > 0) {
    throw new Error(
      `${name} had ${errors} failed requests.`
    );
  }
}

async function benchmarkRedisHit() {
  const request = createRequest(
    "Benchmark: Explain Redis caching and its benefits."
  );

  // Generate and cache the response.
  await sendRequest(request);

  // Verify Redis exact hit.
  const verification = await sendRequest(request);

  if (verification.cache_layer !== "redis") {
    throw new Error(
      `Redis warm-up failed. Got: ${verification.cache_layer}`
    );
  }

  benchmarkSummary.redisVerifiedHits++;

  console.log("Redis exact-hit benchmark ready.");

  const result = await autocannon({
    url: ENDPOINT,
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(request),
    connections: 1,
    duration: AUTOCANNON_DURATION_SECONDS
  });

  printAutocannonResults(
    "Redis exact-hit benchmark",
    result
  );

  if (result.errors > 0 || result.timeouts > 0) {
    throw new Error("Redis benchmark had failed requests.");
  }
}

async function benchmarkPostgresHit() {
  const request = createRequest(
    "Benchmark: Explain PostgreSQL semantic cache retrieval."
  );

  const redisKey = getRedisKey(request);

  console.log("Preparing PostgreSQL semantic-hit benchmark...");

  // Seed the cache.
  const seedResult = await sendRequest(request);

  console.log(
    "Seed request cache layer:",
    seedResult.cache_layer
  );

  // Remove only the exact Redis entry.
  await redis.del(redisKey);

  // Verify PostgreSQL serves this request.
  const verification = await sendRequest(request);

  if (verification.cache_layer !== "postgres") {
    throw new Error(
      `PostgreSQL verification failed. Expected postgres, got: ${verification.cache_layer}. ` +
      "Check the stored embedding, model and generation configuration."
    );
  }

  console.log("PostgreSQL semantic-hit benchmark ready.");

  // Count the verification request.
  benchmarkSummary.postgresHits++;

  await measureSequential(
    "PostgreSQL semantic-hit path",
    async () => {
      // Force PostgreSQL lookup for every measured request.
      await redis.del(redisKey);

      const result = await sendRequest(request);

      if (result.cache_layer !== "postgres") {
        throw new Error(
          `Expected PostgreSQL hit, got: ${result.cache_layer}`
        );
      }

      benchmarkSummary.postgresHits++;
    }
  );
}

async function benchmarkCacheMiss() {
  console.log(
    "\nRunning cache-miss benchmark. This calls the LLM provider."
  );

  let counter = 0;

  await measureSequential(
    "Groq cache miss",
    async () => {
      counter++;

      const request = createRequest(
        `Benchmark cache miss ${counter}: Explain a unique concept ${randomUUID()}.`
      );

      try {
        const result = await sendRequest(request);

        if (result.cache_hit) {
          throw new Error("Expected a cache miss.");
        }

        benchmarkSummary.cacheMisses++;
      } catch (error) {
        benchmarkSummary.providerFailures++;
        throw error;
      }
    },
    MISS_REQUEST_COUNT
  );
}

async function main() {
  try {
    await redis.connect();

    console.log("\nSemantic Cache Proxy Benchmark");
    console.log("==============================");

    console.log("\nChecking API health...");

    const health = await fetch(`${BASE_URL}/health`);

    if (!health.ok) {
      throw new Error("API server is not healthy.");
    }

    console.log("API server is healthy.");

    console.log("\n1. Redis exact-hit benchmark");
    await benchmarkRedisHit();

    console.log("\n2. PostgreSQL semantic-hit benchmark");
    await benchmarkPostgresHit();

    console.log("\n3. Cache-miss benchmark");
    await benchmarkCacheMiss();

    console.log("\nBenchmark completed successfully.");

    console.log("\n========== BENCHMARK SUMMARY ==========");

    console.table(benchmarkSummary);

  } finally {
    if (redis.isOpen) {
      await redis.quit();
    }
  }
}

main().catch(error => {
  console.error("\nBenchmark failed:", error);
  process.exitCode = 1;
});
