import { db, readWorkspace } from "./store";
import { publishWar, type Interaction } from "./bot-handler";
import { discord } from "./discord";
import { getWar, DomainError } from "../model";
import { syncScheduledEvent } from "./discord-scheduled-events";
import { deliverPartyDms, deliverAnnouncement } from "./discord-delivery";
export async function processWarNotification(job: NonNullable<Interaction["internal"]>, actor: string, operationId = job.warId) {
    if (job.action === "delete") {
        await db().exec("CREATE TABLE IF NOT EXISTS bot_messages (id TEXT PRIMARY KEY, channel TEXT NOT NULL, message TEXT NOT NULL)");
        const messages = await db().prepare("SELECT id,channel,message FROM bot_messages").all() as {
            id: string;
            channel: string;
            message: string;
        }[];
        for (const message of messages.filter((m) => m.id.endsWith(`:war:${job.warId}`))) {
            try {
                await discord(`/channels/${message.channel}/messages/${message.message}`, { method: "DELETE" });
            }
            catch (e) {
                if (!(e instanceof DomainError && e.code === "NOT_FOUND"))
                    throw e;
            }
            await db().prepare("DELETE FROM bot_messages WHERE id=?").run(message.id);
        }
        await db().exec("CREATE TABLE IF NOT EXISTS bot_events(id TEXT PRIMARY KEY,server TEXT NOT NULL,event TEXT NOT NULL)");
        const events = await db().prepare("SELECT id,server,event FROM bot_events").all() as {
            id: string;
            server: string;
            event: string;
        }[];
        for (const event of events.filter((e) => e.id.endsWith(`:war:${job.warId}`))) {
            try {
                await discord(`/guilds/${event.server}/scheduled-events/${event.event}`, { method: "DELETE" });
            }
            catch (e) {
                if (!(e instanceof DomainError && e.code === "NOT_FOUND"))
                    throw e;
            }
            await db().prepare("DELETE FROM bot_events WHERE id=?").run(event.id);
        }
        return;
    }
    const state = await readWorkspace(actor, job.guildId, job.scope);
    if (job.action === "party-dm") {
        await deliverPartyDms(state, job.warId, operationId);
        return;
    }
    if (job.action === "announcement") {
        await deliverAnnouncement(state, job.warId, operationId, job.dm);
        return;
    }
    const war = getWar(state, job.warId);
    await publishWar(state, war, job.action === "update");
    if (job.syncEvent)
        await syncScheduledEvent(state, war);
}
