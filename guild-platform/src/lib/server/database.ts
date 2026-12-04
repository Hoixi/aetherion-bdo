import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Pool, types, type PoolClient } from "pg";
import { projectRoot } from "./paths";
import { emptyWorkspace } from "./empty-workspace";
type Row = Record<string, unknown>;
type Mode = "get" | "all" | "run";
type Connection = { query(sql: string, values?: unknown[], mode?: Mode): Promise<Row[]>; exec(sql: string): Promise<void> };
const current = new AsyncLocalStorage<Connection>();
types.setTypeParser(20, (value) => Number(value));
export const isPostgres = () => !!process.env.ZETA_DATABASE_URL;
export function postgresParameters(sql: string) {
  let index = 0;
  return sql.replace(/'(?:[^']|'')*'|\?/g, (part) => part === "?" ? `$${++index}` : part);
}
const schema = (postgres: boolean) => `
CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY CHECK(id=1),data ${postgres ? "JSONB" : "TEXT"} NOT NULL);
CREATE TABLE IF NOT EXISTS access_codes(hash TEXT PRIMARY KEY,kind TEXT NOT NULL,guild_id TEXT,uses INTEGER NOT NULL,expires BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS delivery_log(id TEXT PRIMARY KEY,guild_id TEXT NOT NULL,war_id TEXT NOT NULL,message_id TEXT,created BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS discord_jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,lease BIGINT NOT NULL DEFAULT 0,created BIGINT NOT NULL,error TEXT);
CREATE INDEX IF NOT EXISTS discord_jobs_pending ON discord_jobs(status,lease,created);
CREATE TABLE IF NOT EXISTS bot_mutations(id TEXT PRIMARY KEY,result ${postgres ? "JSONB" : "TEXT"} NOT NULL);
CREATE TABLE IF NOT EXISTS bot_messages(id TEXT PRIMARY KEY,channel TEXT NOT NULL,message TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bot_events(id TEXT PRIMARY KEY,server TEXT NOT NULL,event TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS war_automation(guild_id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,schedules TEXT NOT NULL,token_hash TEXT,last_run BIGINT);
CREATE TABLE IF NOT EXISTS war_schedule_runs(id TEXT PRIMARY KEY,guild_id TEXT NOT NULL,war_id TEXT NOT NULL,created BIGINT NOT NULL);
`;
let pool: Pool | undefined;
let sqlite: DatabaseSync | undefined;
let initialized: Promise<void> | undefined;
let queue = Promise.resolve();
async function serial<T>(fn: () => Promise<T>) {
  const previous = queue;
  let release!: () => void;
  queue = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try { return await fn(); } finally { release(); }
}
function normalize(rows: Row[]) {
  return rows.map((row) => {
    for (const key of ["data", "result"]) if (row[key] && typeof row[key] === "object") row[key] = JSON.stringify(row[key]);
    return row;
  });
}
function pgConnection(client: PoolClient | Pool): Connection {
  return {
    async query(sql, values = []) { const result = await client.query(postgresParameters(sql), values); return normalize(result.rows ?? []); },
    async exec(sql) { await client.query(sql); },
  };
}
function sqliteConnection(): Connection {
  return {
    async query(sql, values = [], mode = "all") {
      const statement = sqlite!.prepare(sql);
      if (mode === "run") { statement.run(...values); return []; }
      if (mode === "get") { const value = statement.get(...values); return value ? [value as Row] : []; }
      return statement.all(...values) as Row[];
    },
    async exec(sql) { sqlite!.exec(sql); },
  };
}
async function ready() {
  if (!isPostgres() && process.env.NODEBASE_MODE === "live" && process.env.ZETA_ALLOW_SQLITE !== "true")
    throw new Error("ZETA_DATABASE_URL is required for live deployments.");
  if (!initialized) initialized = (async () => {
    if (isPostgres()) {
      pool ??= new Pool({ connectionString: process.env.ZETA_DATABASE_URL, max: 10, allowExitOnIdle: true, connectionTimeoutMillis: 10000, idleTimeoutMillis: 10000 });
      const client = await pool.connect();
      const connection = pgConnection(client);
      try {
        await connection.exec("BEGIN");
        await connection.exec("SELECT pg_advisory_xact_lock(982341782)");
        await connection.exec(schema(true));
        await connection.query("INSERT INTO workspace(id,data) VALUES(1,?) ON CONFLICT(id) DO NOTHING", [JSON.stringify(emptyWorkspace())], "run");
        await connection.exec("COMMIT");
      } catch (e) { await connection.exec("ROLLBACK").catch(() => {}); throw e; }
      finally { client.release(); }
    } else {
      const filename = resolve(projectRoot(), process.env.NODEBASE_DATABASE_PATH || "data/nodebase.sqlite");
      mkdirSync(dirname(filename), { recursive: true });
      sqlite ??= new DatabaseSync(filename);
      sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
      sqlite.exec(schema(false));
      sqlite.prepare("INSERT INTO workspace(id,data) VALUES(1,?) ON CONFLICT(id) DO NOTHING").run(JSON.stringify(emptyWorkspace()));
    }
  })().catch((e) => { initialized = undefined; throw e; });
  await initialized;
}
async function query(sql: string, values: unknown[], mode: Mode) {
  await ready();
  const connection = current.getStore();
  if (connection) return connection.query(sql, values, mode);
  if (isPostgres()) return pgConnection(pool!).query(sql, values, mode);
  return serial(() => sqliteConnection().query(sql, values, mode));
}
const adapter = {
  async exec(sql: string) {
    await ready();
    const connection = current.getStore();
    if (connection) return connection.exec(sql);
    if (isPostgres()) return pgConnection(pool!).exec(sql);
    return serial(() => sqliteConnection().exec(sql));
  },
  prepare(sql: string) {
    return {
      async get(...values: unknown[]) { return (await query(sql, values, "get"))[0]; },
      async all(...values: unknown[]) { return query(sql, values, "all"); },
      async run(...values: unknown[]) { await query(sql, values, "run"); },
    };
  },
};
export function db() { return adapter; }
export async function sqlTransaction<T>(fn: () => T | Promise<T>) {
  await ready();
  if (current.getStore()) return fn();
  const execute = async (connection: Connection) => current.run(connection, async () => {
    await connection.exec(isPostgres() ? "BEGIN" : "BEGIN IMMEDIATE");
    try { const result = await fn(); await connection.exec("COMMIT"); return result; }
    catch (e) { await connection.exec("ROLLBACK").catch(() => {}); throw e; }
  });
  if (!isPostgres()) return serial(() => execute(sqliteConnection()));
  const client = await pool!.connect();
  try { return await execute(pgConnection(client)); } finally { client.release(); }
}
export async function closeDatabase() {
  await initialized?.catch(() => {});
  await pool?.end(); pool = undefined;
  sqlite?.close(); sqlite = undefined; initialized = undefined;
}
