
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { connectRedis, redis } from "../plugins/redis.js";

const execFileAsync = promisify(execFile);

const workerScript = `
import { createClient } from "redis";
import { randomUUID } from "node:crypto";

const client = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379"
});

client.on("error", (error) => console.error(error));

const lockKey = process.env.LOCK_KEY;
const cacheKey = process.env.CACHE_KEY;
const counterKey = process.env.COUNTER_KEY;
const token = randomUUID();

await client.connect();

try {
  let acquired = false;

  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await client.set(lockKey, token, {
      NX: true,
      PX: 10000
    });

    if (result === "OK") {
      acquired = true;
      break;
    }

    await new Promise(resolve => setTimeout(resolve, 100));
  }

  if (!acquired) {
    throw new Error("Could not acquire lock");
  }

  try {
    let response = await client.get(cacheKey);
    let generated = false;

    if (!response) {
      generated = true;
      await client.incr(counterKey);

      // Simulate a slow LLM generation.
      await new Promise(resolve => setTimeout(resolve, 500));

      response = "Generated response";
      await client.set(cacheKey, response, { EX: 60 });
    }

    console.log(JSON.stringify({ response, generated }));
  } finally {
    await client.eval(
      \`
        if redis.call("GET", KEYS[1]) == ARGV[1] then
          return redis.call("DEL", KEYS[1])
        end
        return 0
      \`,
      {
        keys: [lockKey],
        arguments: [token]
      }
    );
  }
} finally {
  await client.quit();
}
`;

describe("Cross-process distributed locking", () => {
  beforeAll(async () => {
    await connectRedis();
  });

  afterAll(async () => {
    if (redis.isOpen) {
      await redis.quit();
    }
  });

  it("should prevent duplicate generation across two processes", async () => {
    const id = randomUUID();

    const lockKey = `test:lock:${id}`;
    const cacheKey = `test:cache:${id}`;
    const counterKey = `test:counter:${id}`;

    const env = {
      ...process.env,
      LOCK_KEY: lockKey,
      CACHE_KEY: cacheKey,
      COUNTER_KEY: counterKey
    };

    try {
      const [workerA, workerB] = await Promise.all([
        execFileAsync(
          process.execPath,
          ["--input-type=module", "-e", workerScript],
          { env, timeout: 15000 }
        ),
        execFileAsync(
          process.execPath,
          ["--input-type=module", "-e", workerScript],
          { env, timeout: 15000 }
        )
      ]);

      const resultA = JSON.parse(workerA.stdout.trim());
      const resultB = JSON.parse(workerB.stdout.trim());

      expect(resultA.response).toBe("Generated response");
      expect(resultB.response).toBe("Generated response");

      const generationCount = await redis.get(counterKey);

      expect(generationCount).toBe("1");
      expect([resultA.generated, resultB.generated].filter(Boolean))
        .toHaveLength(1);
    } finally {
      await redis.del([lockKey, cacheKey, counterKey]);
    }
  });
});
