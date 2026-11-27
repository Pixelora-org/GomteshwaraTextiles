import "server-only";

import { parseEnv } from "@neon/env";
import { attachDatabasePool } from "@vercel/functions";
import { Pool, type QueryResultRow } from "pg";

import config from "../../neon";

let pool: Pool | undefined;

function getPool() {
  if (pool) {
    return pool;
  }

  const { postgres } = parseEnv(config, ["DATABASE_URL"]);
  pool = new Pool({
    connectionString: postgres.databaseUrl,
    max: 10,
  });
  attachDatabasePool(pool);
  return pool;
}

export type Sql = <T extends QueryResultRow>(
  text: string,
  params?: readonly unknown[],
) => Promise<T[]>;

export async function query<T extends QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
) {
  const result = await getPool().query<T>(text, params as unknown[]);
  return result.rows;
}

/** One transaction on a checked-out client. Rolls back if the callback throws. */
export async function transaction<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  const client = await getPool().connect();

  try {
    await client.query("begin");
    const sql: Sql = async (text, params = []) => {
      const result = await client.query(text, params as unknown[]);
      return result.rows;
    };
    const value = await fn(sql);
    await client.query("commit");
    return value;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
