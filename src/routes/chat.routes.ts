import type { FastifyInstance } from "fastify";
import { getOrGenerateResponse } from "../services/cache.service.js";

interface ChatRequest {
  model: string;
  messages: {
    role: "system" | "user" | "assistant";
    content: string;
  }[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  seed?: number;
}

export async function chatRoutes(app: FastifyInstance) {
  app.post<{ Body: ChatRequest }>(
    "/v1/chat/completions",
    {
      schema: {
        body: {
          type: "object",
          required: ["model", "messages"],
          additionalProperties: false,
          properties: {
            model: {
              type: "string",
              minLength: 1
            },
            messages: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                required: ["role", "content"],
                additionalProperties: false,
                properties: {
                  role: {
                    type: "string",
                    enum: ["system", "user", "assistant"]
                  },
                  content: {
                    type: "string"
                  }
                }
              }
            },
            temperature: {
              type: "number",
              minimum: 0,
              maximum: 2
            },
            top_p: {
              type: "number",
              exclusiveMinimum: 0,
              maximum: 1
            },
            max_tokens: {
              type: "integer",
              minimum: 1
            },
            seed: {
              type: "integer"
            }
          }
        }
      }
    },
    async (request) => {
      const {
        model,
        messages,
        temperature,
        top_p,
        max_tokens,
        seed
      } = request.body;

      const result = await getOrGenerateResponse(
        messages,
        model,
        {
          temperature,
          top_p,
          max_tokens,
          seed
        }
      );

      return {
        model,
        content: result.response,
        usage: result.usage,
        cache_hit: result.cacheHit,
        similarity: result.cacheHit
          ? result.similarity
          : null,
        cache_layer: result.cacheLayer
      };
    }
  );
}
