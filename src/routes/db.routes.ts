
import { FastifyInstance } from "fastify";
import { checkDatabaseConnection } from "../plugins/postgres.js";

export async function dbRoutes(app: FastifyInstance) {
  app.get("/db-health", async () => {
    const result = await checkDatabaseConnection();

    return {
      status: "connected",
      databaseTime: result.now
    };
  });
}
