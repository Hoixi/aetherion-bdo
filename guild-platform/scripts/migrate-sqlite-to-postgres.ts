import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { db, isPostgres, sqlTransaction, closeDatabase } from "../src/lib/server/database";
import { isWorkspace } from "../src/lib/model";
const tables = ["access_codes", "delivery_log", "rate_limits", "discord_jobs", "bot_mutations", "bot_messages", "bot_events", "war_automation", "war_schedule_runs"];
async function main() {
  const sourceIndex = process.argv.indexOf("--source");
  if (sourceIndex < 0 || !process.argv[sourceIndex + 1]) throw new Error("Usage: migrate-sqlite-to-postgres --source ABSOLUTE_SQLITE_PATH [--apply]");
  if (!isPostgres()) throw new Error("Set ZETA_DATABASE_URL to the new PostgreSQL database first.");
  const path = resolve(process.argv[sourceIndex + 1]);
  if (!existsSync(path)) throw new Error("Source database does not exist.");
  const sourceHash = createHash("sha256").update(readFileSync(path)).digest("hex");
  const source = new DatabaseSync(path, { readOnly: true });
  const rows = new Map<string, Record<string, unknown>[]>();
  let data: string;
  try {
    source.exec("BEGIN");
    const row = source.prepare("SELECT data FROM workspace WHERE id=1").get() as { data: string } | undefined;
    if (!row || !isWorkspace(JSON.parse(row.data))) throw new Error("Source is not a valid Zeta workspace database.");
    data = row.data;
    for (const table of tables) {
      const exists = source.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
      rows.set(table, exists ? source.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[] : []);
    }
    source.exec("COMMIT");
  } finally { source.close(); }
  const apply = process.argv.includes("--apply");
  await sqlTransaction(async () => {
    await db().exec(`LOCK TABLE workspace,${tables.join(",")} IN ACCESS EXCLUSIVE MODE`);
    const target = await db().prepare("SELECT data FROM workspace WHERE id=1 FOR UPDATE").get() as { data: string };
    const workspace = JSON.parse(target.data);
    if (workspace.revision || workspace.guilds.length || workspace.players.length || workspace.wars.length || workspace.memberships.length || workspace.alliances.length || workspace.mapPoints.length || workspace.audit.length || workspace.roles?.length || workspace.reports?.length || workspace.modules?.entries?.length || Object.keys(workspace.modules?.integrations ?? {}).length)
      throw new Error("Target workspace is not empty. Migration refused; no target data was changed.");
    for (const table of tables) {
      const count = await db().prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
      if (Number(count.count)) throw new Error(`Target table ${table} is not empty. Migration refused.`);
    }
    console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", workspace: true, rows: Object.fromEntries([...rows].map(([table, list]) => [table, list.length])) }));
    if (!apply) return;
    await db().prepare("UPDATE workspace SET data=? WHERE id=1").run(data!);
    for (const [table, list] of rows) for (const row of list) {
      const fields = Object.keys(row);
      if (fields.some((name) => !/^[a-z_]+$/.test(name))) throw new Error("Unexpected source columns.");
      await db().prepare(`INSERT INTO ${table}(${fields.join(",")}) VALUES(${fields.map(() => "?").join(",")})`).run(...fields.map((field) => row[field]));
    }
    const verification = await db().prepare("SELECT data FROM workspace WHERE id=1").get() as { data: string };
    if (JSON.stringify(JSON.parse(verification.data)) !== JSON.stringify(JSON.parse(data!))) {
      // JSONB changes object key order, so compare the parsed structures recursively.
      const { isDeepStrictEqual } = await import("node:util");
      if (!isDeepStrictEqual(JSON.parse(verification.data), JSON.parse(data!))) throw new Error("Workspace verification failed; migration rolled back.");
    }
  });
  if (createHash("sha256").update(readFileSync(path)).digest("hex") !== sourceHash) throw new Error("Source changed during migration; verify the source backup.");
  console.log(apply ? "Migration complete. Original SQLite source preserved." : "Dry-run passed. Add --apply to copy into the empty target.");
}
main().catch((e) => { console.error(e instanceof Error ? e.message : "Migration failed"); process.exitCode = 1; }).finally(closeDatabase);
