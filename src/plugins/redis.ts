
import { createClient } from "redis";

export const redis = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",

  // Reject commands when Redis is unavailable instead of queueing them.
  disableOfflineQueue: true,

  socket: {
    reconnectStrategy: (retries) => {
      if (retries >= 3) {
        return new Error("Redis reconnect limit reached");
      }

      return Math.min((retries + 1) * 250, 1000);
    }
  }
});

redis.on("error", (error) => {
  console.error("Redis Client Error:", error.message);
});

export async function connectRedis() {
  if (redis.isReady) {
    return;
  }

  if (redis.isOpen) {
    throw new Error("Redis client is open but not ready");
  }

  await redis.connect();

  console.log("Redis connected successfully");
}
