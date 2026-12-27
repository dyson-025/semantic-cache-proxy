
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const dbUrl = new URL(connectionString);

console.log("Database configuration:", {
  host: dbUrl.hostname,
  port: dbUrl.port,
  database: dbUrl.pathname,
  username: dbUrl.username
});

export const pool = new Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL error:", error);
});

export async function checkDatabaseConnection() {
  const result = await pool.query("SELECT NOW()");
  return result.rows[0];
}
