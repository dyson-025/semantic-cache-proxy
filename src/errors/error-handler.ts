import type { FastifyInstance } from "fastify";
import { AppError } from "./app-error.js";

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    request.log.error(
      {
        err: error,
        requestId: request.id
      },
      "Request failed"
    );

    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: error.message,
        code: error.code,
        request_id: request.id
      });
    }

    // Fastify validation errors
    if (
    typeof error === "object" &&
    error !== null &&
    "validation" in error &&
    error.validation
    ) {
      return reply.code(400).send({
        error: "Invalid request",
        code: "VALIDATION_ERROR",
        request_id: request.id
      });
    }

    // Unexpected internal errors
    return reply.code(500).send({
      error: "Internal server error",
      code: "INTERNAL_SERVER_ERROR",
      request_id: request.id
    });
  });
}
