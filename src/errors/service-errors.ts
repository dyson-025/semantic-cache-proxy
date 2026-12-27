import { AppError } from "./app-error.js";

export class DatabaseError extends AppError {
  constructor(message = "Database temporarily unavailable") {
    super(message, 503, "DATABASE_UNAVAILABLE");
  }
}

export class RedisError extends AppError {
  constructor(message = "Cache service temporarily unavailable") {
    super(message, 503, "REDIS_UNAVAILABLE");
  }
}

export class EmbeddingError extends AppError {
  constructor(message = "Embedding service unavailable") {
    super(message, 502, "EMBEDDING_SERVICE_UNAVAILABLE");
  }
}

export class LLMProviderError extends AppError {
  constructor(message = "LLM provider request failed") {
    super(message, 502, "LLM_PROVIDER_ERROR");
  }
}

export class DistributedLockError extends AppError {
  constructor(message = "Could not acquire distributed lock") {
    super(message, 503, "DISTRIBUTED_LOCK_ERROR");
  }
}
