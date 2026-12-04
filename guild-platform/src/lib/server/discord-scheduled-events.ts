import type { Workspace, War } from "../model";
import { notificationTarget } from "../discord-target";
import { discord } from "./discord";
import { db } from "./store";
export async function syncScheduledEvent(s: Workspace, war: War) {
    const target = notificationTarget(s, war);
    if (!target?.scheduledEvents || Date.parse(war.date) <= Date.now())
        return;
    await db().exec("CREATE TABLE IF NOT EXISTS bot_events(id TEXT PRIMARY KEY,server TEXT NOT NULL,event TEXT NOT NULL)");
    const key = `${target.key}:war:${war.id}`;
    const old = await db().prepare("SELECT server,event FROM bot_events WHERE id=?").get(key) as {
        server: string;
        event: string;
    } | undefined;
    const url = `${process.env.NEXTAUTH_URL}/wars/${war.id}`;
    const body = { name: war.title.slice(0, 100), description: `${war.notes || ""}\nKademe: ${war.tier}\nKatılım: ${url}`.slice(0, 1000), scheduled_start_time: new Date(war.date).toISOString(), scheduled_end_time: new Date(Date.parse(war.date) + 3 * 3600000).toISOString(), privacy_level: 2, entity_type: 3, entity_metadata: { location: url } };
    if (old) {
        await discord(`/guilds/${old.server}/scheduled-events/${old.event}`, { method: "PATCH", body: JSON.stringify(body) });
        return;
    }
    const event = await discord<{
        id: string;
    }>(`/guilds/${target.serverId}/scheduled-events`, { method: "POST", body: JSON.stringify(body) });
    await db().prepare("INSERT INTO bot_events(id,server,event) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET server=excluded.server,event=excluded.event").run(key, target.serverId, event.id);
}
