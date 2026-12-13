import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

/**
 * Lazily create the Postgres pool on first use.
 *
 * The site itself (static manuscript/review pages) does not need a database,
 * so importing this module must never throw. Only callers that actually query
 * the database (e.g. `/api/health`) require `DATABASE_URL` to be set.
 */
export function getPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const pool =
    globalForDb.__arenaNextJsPostgresqlPool ?? new Pool({ connectionString: databaseUrl });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = pool;
  }

  return pool;
}

export function getDb() {
  return drizzle(getPool());
}
