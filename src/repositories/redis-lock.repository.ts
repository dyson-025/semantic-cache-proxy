import { redis } from "../plugins/redis.js";
import { RedisError } from "../errors/service-errors.js";

export async function acquireLock(
  key: string,
  token: string,
  ttlMs: number
): Promise<boolean> {
  try {
    const result = await redis.set(key, token, {
      NX: true,
      PX: ttlMs
    });

    return result === "OK";
  } catch {
    throw new RedisError();
  }
}

export async function releaseLock(
  key: string,
  token: string
): Promise<boolean> {
  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    else
      return 0
    end
  `;

  try {
    const result = await redis.eval(script, {
      keys: [key],
      arguments: [token]
    });

    return result === 1;
  } catch {
    throw new RedisError();
  }
}

export async function renewLock(
  key: string,
  token: string,
  ttlMs: number
): Promise<boolean> {
  const script = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("PEXPIRE", KEYS[1], ARGV[2])
    else
      return 0
    end
  `;

  try {
    const result = await redis.eval(script, {
      keys: [key],
      arguments: [token, String(ttlMs)]
    });

    return result === 1;
  } catch {
    throw new RedisError();
  }
}
