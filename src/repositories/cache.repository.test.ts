
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { pool } from "../plugins/postgres.js";

import {
  saveCache,
  findSimilarCache,
  deleteExpiredCache
} from "./cache.repository.js";

describe("Cache Repository", () => {
  const testPrompt = "Explain binary search in JavaScript";

  const testEmbedding = Array.from(
    { length: 768 },
    (_, index) => index === 0 ? 1 : 0
  );

  const testGenerationConfig = {
    temperature: 1,
    top_p: 1,
    max_tokens: null,
    seed: null
  };

  beforeAll(async () => {
    await pool.query(
      "DELETE FROM semantic_cache WHERE prompt = $1",
      [testPrompt]
    );
  });

  afterAll(async () => {
    await pool.query(
      "DELETE FROM semantic_cache WHERE prompt = $1",
      [testPrompt]
    );

    await pool.end();
  });

  it("should save a cache entry", async () => {
    await saveCache({
      prompt: testPrompt,
      embedding: testEmbedding,
      response: "Binary search repeatedly divides a sorted search space.",
      model: "test-model",
      generationConfig: testGenerationConfig
    });

    const result = await pool.query(
      "SELECT * FROM semantic_cache WHERE prompt = $1",
      [testPrompt]
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].generation_config).toEqual(
      testGenerationConfig
    );
  });

  it("should retrieve the nearest cache candidate", async () => {
    const result = await findSimilarCache(
      testEmbedding,
      "test-model",
      testGenerationConfig
    );

    expect(result).not.toBeNull();

    expect(result?.response).toBe(
      "Binary search repeatedly divides a sorted search space."
    );

    expect(result?.similarity).toBeCloseTo(1, 4);
  });

  it("should return null when generation configurations differ", async () => {
    const differentConfig = {
      temperature: 0.2,
      top_p: 1,
      max_tokens: null,
      seed: null
    };

    const result = await findSimilarCache(
      testEmbedding,
      "test-model",
      differentConfig
    );

    expect(result).toBeNull();
  });

  it("should return null when no matching model exists", async () => {
    const result = await findSimilarCache(
      testEmbedding,
      "nonexistent-model",
      testGenerationConfig
    );

    expect(result).toBeNull();
  });

  it("should delete expired entries", async () => {
    await pool.query(
      `UPDATE semantic_cache
       SET created_at = NOW() - INTERVAL '48 hours'
       WHERE prompt = $1`,
      [testPrompt]
    );

    const deletedCount = await deleteExpiredCache(24);

    expect(deletedCount).toBeGreaterThan(0);
  });
});
