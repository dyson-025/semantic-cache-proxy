import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";

function createRedisKey(model: string, cachePrompt: string) {
  const hash = createHash("sha256")
    .update(JSON.stringify({ model, cachePrompt }))
    .digest("hex");

  return `llm:${hash}`;
}

describe("Redis cache key generation", () => {
  it("should generate the same key for identical inputs", () => {
    const key1 = createRedisKey("model-a", "Hello");
    const key2 = createRedisKey("model-a", "Hello");

    expect(key1).toBe(key2);
  });

  it("should generate different keys for different prompts", () => {
    const key1 = createRedisKey("model-a", "Hello");
    const key2 = createRedisKey("model-a", "Goodbye");

    expect(key1).not.toBe(key2);
  });

  it("should generate different keys for different models", () => {
    const key1 = createRedisKey("model-a", "Hello");
    const key2 = createRedisKey("model-b", "Hello");

    expect(key1).not.toBe(key2);
  });

  it("should produce a fixed-length SHA-256 hash", () => {
    const key = createRedisKey("model-a", "Hello");

    expect(key).toMatch(/^llm:[a-f0-9]{64}$/);
  });
});
