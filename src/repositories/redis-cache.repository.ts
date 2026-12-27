
import { redis } from "../plugins/redis.js";
import { RedisError } from "../errors/service-errors.js";

const CACHE_TTL = 3600; // 1 hour

export async function getRedisCache(key: string) {
  try {
    return await redis.get(key);
  } catch {
    throw new RedisError();
  }
}

export async function setRedisCache(
  key: string,
  response: string
) {
  try {
    await redis.set(key, response, {
      EX: CACHE_TTL
    });
  } catch {
    throw new RedisError();
  }
}

export async function deleteRedisCache(key: string) {
  try {
    await redis.del(key);
  } catch {
    throw new RedisError();
  }
}
