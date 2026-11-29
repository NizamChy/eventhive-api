import type { Pool, PoolClient } from "pg";
import { pool } from "../config/db";

/** Anything that can run a query: the shared pool or a transaction client. */
export type Queryable = Pool | PoolClient;

/**
 * Runs `work` inside a BEGIN / COMMIT block on a single pooled client.
 * Any thrown error rolls the whole transaction back.
 */
export const withTransaction = async <T>(work: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
};
