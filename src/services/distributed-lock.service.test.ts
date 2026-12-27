import { describe, it, expect, beforeAll, afterAll } from "vitest";

import { connectRedis, redis } from "../plugins/redis.js";
import { withDistributedLock } from "./distributed-lock.service.js";

describe("Distributed Lock Service", () => {
  beforeAll(async () => {
    await connectRedis();
  });

  afterAll(async () => {
    if (redis.isOpen) {
      await redis.quit();
    }
  });

  it("should execute the task successfully", async () => {
    const result = await withDistributedLock(
      "test:success",
      async () => "task completed"
    );

    expect(result).toBe("task completed");
  });

  it("should release the lock after task completion", async () => {
    const key = "test:release";

    await withDistributedLock(key, async () => "done");

    const lock = await redis.get(`lock:${key}`);

    expect(lock).toBeNull();
  });

  it("should release the lock when the task fails", async () => {
    const key = "test:failure";

    await expect(
      withDistributedLock(key, async () => {
        throw new Error("Task failed");
      })
    ).rejects.toThrow("Task failed");

    const lock = await redis.get(`lock:${key}`);

    expect(lock).toBeNull();
  });


    
it("should renew the lock while a long-running task executes", async () => {
  const key = `test:long-running:${Date.now()}`;

  await withDistributedLock(key, async () => {
    await new Promise((resolve) => setTimeout(resolve, 11000));

    const remainingTTL = await redis.pTTL(`lock:${key}`);

    expect(remainingTTL).toBeGreaterThan(25000);
  });

  const lock = await redis.get(`lock:${key}`);

  expect(lock).toBeNull();
}, 15000);


it("should detect when lock ownership is lost", async () => {
  const key = `test:ownership-loss:${Date.now()}`;

  await expect(
    withDistributedLock(key, async () => {
      // Simulate another owner taking over the lock.
      await redis.set(`lock:${key}`, "another-owner", {
        PX: 30000
      });

      // Wait for the next renewal attempt.
      await new Promise((resolve) => setTimeout(resolve, 11000));

      return "completed";
    })
  ).rejects.toThrow("Distributed lock ownership lost");

  await redis.del([`lock:${key}`]);
}, 15000);


});
