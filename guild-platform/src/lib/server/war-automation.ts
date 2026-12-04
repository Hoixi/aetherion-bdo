import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { context, transaction, write } from "./store";
import { db } from "./database";
import { createWar, DomainError, type Workspace } from "../model";
import { hasPermission } from "../permissions";
import { notificationTarget } from "../discord-target";
import { dueOccurrences, warScheduleSchema, type WarSchedule } from "../war-schedule";

type AutomationRow = { guild_id: string; actor_id: string; schedules: string; token_hash: string | null; last_run: number | null };
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
function authorize(s: Workspace, actor: string, guild: string) {
  context(s, actor, guild, "mine");
  if (!hasPermission(s, "war.manage")) throw new DomainError("FORBIDDEN", "Savaş yönetimi yetkisi gerekli.");
}
async function row(guild: string) { return await db().prepare("SELECT * FROM war_automation WHERE guild_id=?").get(guild) as AutomationRow | undefined; }
function view(config: AutomationRow | undefined) {
  return { schedules: config ? JSON.parse(config.schedules) as WarSchedule[] : [], keyConfigured: !!config?.token_hash, lastRun: config?.last_run ?? null };
}
export async function readAutomation(actor: string, guild: string) {
  return transaction(async (s) => { authorize(s, actor, guild); return view(await row(guild)); });
}
export async function saveAutomation(actor: string, guild: string, input: unknown) {
  const command = z.discriminatedUnion("action", [
    z.object({ action: z.literal("save"), schedules: z.array(warScheduleSchema).max(12) }),
    z.object({ action: z.literal("rotate") }),
  ]).parse(input);
  return transaction(async (s) => {
    authorize(s, actor, guild);
    const previous = await row(guild);
    const schedules = command.action === "save" ? command.schedules : previous ? JSON.parse(previous.schedules) as WarSchedule[] : [];
    if (new Set(schedules.map((r) => r.id)).size !== schedules.length) throw new DomainError("INVALID_INPUT", "Tekrarlanan plan kimliği.");
    const token = command.action === "rotate" ? randomBytes(32).toString("hex") : undefined;
    await db().prepare("INSERT INTO war_automation(guild_id,actor_id,schedules,token_hash) VALUES(?,?,?,?) ON CONFLICT(guild_id) DO UPDATE SET actor_id=excluded.actor_id,schedules=excluded.schedules,token_hash=excluded.token_hash")
      .run(guild, actor, JSON.stringify(schedules), token ? hash(token) : previous?.token_hash ?? null);
    return { ...view(await row(guild)), ...(token ? { token } : {}) };
  });
}
export async function triggerAutomation(guild: string, token: string, now = Date.now()) {
  if (!guild || !/^[a-f0-9]{64}$/.test(token)) throw new DomainError("UNAUTHENTICATED", "Geçersiz tetikleme anahtarı.");
  return transaction(async (raw) => {
    const config = await row(guild);
    if (!config?.token_hash || config.token_hash !== hash(token)) throw new DomainError("UNAUTHENTICATED", "Geçersiz tetikleme anahtarı.");
    // Current permissions are checked on every invocation, including after role revocation.
    authorize(raw, config.actor_id, guild);
    const schedules = z.array(warScheduleSchema).parse(JSON.parse(config.schedules));
    let next = raw;
    const created: string[] = [];
    for (const schedule of schedules) for (const date of dueOccurrences(schedule, now)) {
      const key = `${guild}:${schedule.id}:${date}`;
      if (await db().prepare("SELECT id FROM war_schedule_runs WHERE id=?").get(key)) continue;
      // Also avoid duplicating an equivalent manually created or overlapping scheduled war.
      let war = next.wars.find((w) => w.ownerGuildId === guild && w.date === date && w.kind === schedule.kind && w.title === schedule.title);
      if (!war) {
        next = createWar(next, { title: schedule.title, date, capacity: schedule.capacity, tier: schedule.tier, shared: schedule.shared });
        war = next.wars[0];
        war.kind = schedule.kind;
        created.push(war.id);
        if (process.env.NODEBASE_MODE === "live" && process.env.DISCORD_BOT_TOKEN && notificationTarget(next, war)?.announcements) {
          const id = `schedule:${key}`;
          const job = { id, type: -1, token: "", application_id: "internal", member: { user: { id: config.actor_id } }, internal: { guildId: guild, warId: war.id, action: "create" } };
          await db().prepare("INSERT INTO discord_jobs(id,payload,created) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING").run(id, JSON.stringify(job), now);
        }
      }
      await db().prepare("INSERT INTO war_schedule_runs(id,guild_id,war_id,created) VALUES(?,?,?,?)").run(key, guild, war.id, now);
    }
    await write(next);
    await db().prepare("UPDATE war_automation SET last_run=? WHERE guild_id=?").run(now, guild);
    return { ok: true, created: created.length, checkedAt: new Date(now).toISOString() };
  });
}
