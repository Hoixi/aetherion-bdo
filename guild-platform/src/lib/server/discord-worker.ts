import { db, transaction, write } from "./store";
import { sqlTransaction, isPostgres } from "./database";
import { discord } from "./discord";
import { DomainError } from "../model";
import { processWarNotification } from "./war-notifications";
import { handleBotInteraction, type Interaction } from "./bot-handler";
type Job = {
    id: string;
    payload: string;
    attempts: number;
    created: number;
};
async function jobs() {
    const d = db();
    await d.exec("CREATE TABLE IF NOT EXISTS discord_jobs(id TEXT PRIMARY KEY,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,lease BIGINT NOT NULL DEFAULT 0,created BIGINT NOT NULL,error TEXT)");
    return d;
}
export async function enqueueInteraction(i: Interaction) {
    await (await jobs()).prepare("INSERT INTO discord_jobs(id,payload,created) VALUES(?,?,?) ON CONFLICT(id) DO NOTHING").run(i.id, JSON.stringify(i), Date.now());
}
let busy = false;
export async function drainDiscordJob() {
    if (busy || !process.env.DISCORD_BOT_TOKEN || process.env.NODEBASE_MODE !== "live")
        return;
    busy = true;
    const d = db();
    let job: Job | undefined;
    try {
        await d.prepare("DELETE FROM discord_jobs WHERE created<?").run(Date.now() - 86400000);
        job = await sqlTransaction(async () => {
          const next = await d.prepare("SELECT id,payload,attempts,created FROM discord_jobs WHERE (status='pending' OR status='processing') AND lease<? AND attempts<3 ORDER BY created LIMIT 1" + (isPostgres() ? " FOR UPDATE SKIP LOCKED" : "")).get(Date.now()) as Job | undefined;
          if (next) await d.prepare("UPDATE discord_jobs SET status='processing',attempts=attempts+1,lease=? WHERE id=?").run(Date.now() + 300000, next.id);
          return next;
        });
        if (!job) {
            const expired = await transaction((s) => s.botGroups?.find((g) => g.expires <= Date.now() && g.messageId));
            if (expired) {
                try {
                    await discord(`/channels/${expired.channelId}/messages/${expired.messageId}`, { method: "DELETE" });
                }
                catch (e) {
                    if (!(e instanceof DomainError && e.code === "NOT_FOUND"))
                        return;
                }
                await transaction(async (s) => { s.botGroups = s.botGroups?.filter((g) => g.id !== expired.id); await write(s); });
            }
            return;
        }
        if (job.created < Date.now() - 14 * 60000) {
            await d.prepare("UPDATE discord_jobs SET status='expired',payload='{}' WHERE id=?").run(job.id);
            return;
        }
        const i = JSON.parse(job.payload) as Interaction;
        if (i.internal) {
            await processWarNotification(i.internal, i.member!.user!.id, i.id);
            await d.prepare("UPDATE discord_jobs SET status='done',payload='{}',error=NULL WHERE id=?").run(job.id);
            return;
        }
        let reply;
        try {
            reply = await handleBotInteraction(i);
        }
        catch (e) {
            reply = { content: e instanceof Error ? e.message : "İşlem tamamlanamadı." };
        }
        const { png, filename, ...body } = reply;
        let request: RequestInit;
        if (png) {
            const name = filename ?? "zeta.png";
            const form = new FormData();
            form.set("payload_json", JSON.stringify({ ...body, allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: name }], embeds: body.embeds ?? [{ image: { url: `attachment://${name}` } }] }));
            form.set("files[0]", new Blob([new Uint8Array(png)], { type: "image/png" }), name);
            request = { method: "PATCH", body: form };
        }
        else
            request = { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, allowed_mentions: { parse: [] } }) };
        const response = await fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}/messages/@original`, { ...request, signal: AbortSignal.timeout(15000) });
        if (!response.ok)
            throw new Error(`Discord response ${response.status}`);
        await d.prepare("UPDATE discord_jobs SET status='done',payload='{}',error=NULL WHERE id=?").run(job.id);
        await d.prepare("DELETE FROM discord_jobs WHERE created<?").run(Date.now() - 86400000);
    }
    catch (e) {
        if (job)
            await d.prepare("UPDATE discord_jobs SET status=CASE WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,lease=?,error=? WHERE id=?").run(Date.now() + 10000, e instanceof Error ? e.message.slice(0, 200) : "Failed", job.id);
    }
    finally {
        busy = false;
    }
}
const shared = globalThis as typeof globalThis & {
    zetaDiscordTimer?: ReturnType<typeof setInterval>;
};
export function startDiscordWorker() {
    if (shared.zetaDiscordTimer || process.env.NODEBASE_MODE !== "live" || !process.env.DISCORD_BOT_TOKEN)
        return;
    shared.zetaDiscordTimer = setInterval(() => { void drainDiscordJob(); }, 1000);
    shared.zetaDiscordTimer.unref();
}
