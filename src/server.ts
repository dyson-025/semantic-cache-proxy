import "dotenv/config";
import Fastify from "fastify";

import { chatRoutes } from "./routes/chat.routes.js";
import { embeddingRoutes } from "./routes/embedding.routes.js";
import { dbRoutes } from "./routes/db.routes.js";

import { pool } from "./plugins/postgres.js";
import { connectRedis, redis } from "./plugins/redis.js";
import { registerErrorHandler } from "./errors/error-handler.js";

const app = Fastify({
  logger: true
});

registerErrorHandler(app);

app.get("/health", async () => {
  return {
    status: "ok",
    service: "semantic-cache-proxy"
  };
});

const start = async () => {
  try {
    // 1. Connect Redis
    // 1. Connect Redis (optional dependency)
    try {
      await connectRedis();
    } catch (error) {
      app.log.warn(
        { err: error },
        "Redis unavailable. Starting in degraded mode."
      );
    }

    // 2. Register API routes
    await app.register(chatRoutes);
    await app.register(embeddingRoutes);
    await app.register(dbRoutes);

    // 3. Graceful resource cleanup
    app.addHook("onClose", async () => {
      await pool.end();

      if (redis.isOpen) {
        await redis.quit();
      }
    });

    // 4. Start Fastify server
    await app.listen({
      port: 3000,
      host: "0.0.0.0"
    });

  } catch (error) {
    app.log.error(error);

    if (redis.isOpen) {
      await redis.quit();
    }

    await pool.end();

    process.exit(1);
  }
};

start();
