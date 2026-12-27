import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { connectRedis, redis } from "../plugins/redis.js";
import {
  acquireLock,
  releaseLock,
  renewLock
} from "./redis-lock.repository.js";

describe("Redis distributed lock", () => {
  beforeAll(async () => {
    await connectRedis();
  });

  afterAll(async () => {
    if (redis.isOpen) {
      await redis.quit();
    }
  });

  it("should allow only one owner to acquire a lock", async () => {
    const key = "test:lock:single-owner";
    const tokenA = "owner-A";
    const tokenB = "owner-B";

    const first = await acquireLock(key, tokenA, 10000);
    const second = await acquireLock(key, tokenB, 10000);

    expect(first).toBe(true);
    expect(second).toBe(false);

    await releaseLock(key, tokenA);
  });

  it("should not allow another owner to release the lock", async () => {
    const key = "test:lock:ownership";
    const tokenA = "owner-A";
    const tokenB = "owner-B";

    await acquireLock(key, tokenA, 10000);

    const released = await releaseLock(key, tokenB);
    const stillOwned = await redis.get(key);

    expect(released).toBe(false);
    expect(stillOwned).toBe(tokenA);

    await releaseLock(key, tokenA);
  });

  it("should allow a new owner after the lock is released", async () => {
    const key = "test:lock:reacquire";

    await acquireLock(key, "owner-A", 10000);
    await releaseLock(key, "owner-A");

    const acquired = await acquireLock(key, "owner-B", 10000);

    expect(acquired).toBe(true);

    await releaseLock(key, "owner-B");
  });


it("should allow the owner to renew the lock", async () => {
  const key = "test:lock:renew";
  const token = "owner-A";

  await acquireLock(key, token, 1000);

  const renewed = await renewLock(key, token, 5000);

  expect(renewed).toBe(true);

  await releaseLock(key, token);
});

it("should not allow another owner to renew the lock", async () => {
  const key = "test:lock:renew-ownership";

  await acquireLock(key, "owner-A", 5000);

  const renewed = await renewLock(key, "owner-B", 10000);

  expect(renewed).toBe(false);

  await releaseLock(key, "owner-A");
});

it("should keep the lock alive after its original TTL", async () => {
    const key = "test:lock:renew-expiry";
    const token = "owner-A";

    await acquireLock(key, token, 500);

    await renewLock(key, token, 2000);

    await new Promise((resolve) => setTimeout(resolve, 700));

    const currentOwner = await redis.get(key);

    expect(currentOwner).toBe(token);

    await releaseLock(key, token);
});

});
