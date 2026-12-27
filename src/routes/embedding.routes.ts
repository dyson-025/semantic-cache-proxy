import { FastifyInstance } from "fastify";
import { generateEmbedding } from "../services/embedding.service.js";

interface EmbeddingRequest {
  input: string;
}

export async function embeddingRoutes(app: FastifyInstance) {
  app.post<{ Body: EmbeddingRequest }>(
    "/v1/embeddings",
    {
      schema: {
        body: {
          type: "object",
          required: ["input"],
          additionalProperties: false,
          properties: {
            input: {
              type: "string",
              minLength: 1,
              maxLength: 10000
            }
          }
        }
      }
    },
    async (request, reply) => {
      try {
        const embedding = await generateEmbedding(
          request.body.input
        );

        return {
          model: "nomic-embed-text",
          dimensions: embedding.length,
          embedding
        };
      } catch (error) {
        request.log.error(error);

        return reply.code(502).send({
          error: "Embedding generation failed"
        });
      }
    }
  );
}
