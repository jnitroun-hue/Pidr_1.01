import { mkdirSync, readFileSync } from "node:fs";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import type { DatabaseSync } from "node:sqlite";
const url = process.env.DATABASE_URL;
const pg = url ? drizzle(new Pool({ connectionString: url })) : null;
let db: DatabaseSync;
let ready: Promise<void> | undefined;
export const dir = process.env.DATA_DIR || ".data";
async function init() {
  mkdirSync(dir, { recursive: true });
  const ddl = readFileSync("migration.sql", "utf8");
  if (pg) {
    await pg.execute(sql.raw(ddl));
    if (process.env.PGVECTOR === "1")
      await pg.execute(sql.raw("CREATE EXTENSION IF NOT EXISTS vector"));
    return;
  }
  const { DatabaseSync } = await import("node:sqlite");
  db = new DatabaseSync(dir + "/local.db");
  db.exec("PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;" + ddl);
}
export async function q(
  s: string,
  ...args: string[]
): Promise<Record<string, string>[]> {
  await (ready ??= init());
  if (pg) {
    const parts = s.split("?");
    const stmt = sql.raw(parts[0]);
    args.forEach((v, i) =>
      stmt.append(sql`${v}`).append(sql.raw(parts[i + 1])),
    );
    return (await pg.execute(stmt)).rows as Record<string, string>[];
  }
  return db.prepare(s).all(...args) as Record<string, string>[];
}
export async function one(s: string, ...args: string[]) {
  return (await q(s, ...args))[0];
}
