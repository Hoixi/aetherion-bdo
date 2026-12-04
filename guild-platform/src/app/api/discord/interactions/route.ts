import { verifyDiscordSignature } from "../../../../lib/server/discord-signature";
import { enqueueInteraction, startDiscordWorker } from "../../../../lib/server/discord-worker";
import type { Interaction } from "../../../../lib/server/bot-handler";
import { discordWorkspace } from "../../../../lib/server/bot-context";
import { getWar } from "../../../../lib/model";
import { limit } from "../../../../lib/server/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
    const body = await request.text();
    if (body.length > 65536)
        return new Response(null, { status: 413 });
    if (!verifyDiscordSignature(body, request.headers.get("x-signature-ed25519") ?? "", request.headers.get("x-signature-timestamp") ?? "", process.env.DISCORD_PUBLIC_KEY ?? ""))
        return new Response("Invalid signature", { status: 401 });
    let i: Interaction;
    try {
        i = JSON.parse(body);
    }
    catch {
        return new Response(null, { status: 400 });
    }
    if (i.type === 1)
        return Response.json({ type: 1 });
    if (process.env.NODEBASE_MODE !== "live" || !process.env.DISCORD_BOT_TOKEN)
        return Response.json({ type: 4, data: { content: "Zeta bot bağlantısı henüz açılmadı.", flags: 64 } });
    if (![2, 3, 5].includes(i.type) || !/^\d{17,20}$/.test(i.id ?? "") || !i.token || i.token.length > 500 || i.application_id !== process.env.DISCORD_CLIENT_ID)
        return new Response(null, { status: 400 });
    try {
        await limit("interaction:" + (i.member?.user?.id ?? i.user?.id ?? i.id), 30);
    }
    catch {
        return Response.json({ type: 4, data: { content: "Çok fazla işlem. Bir dakika sonra tekrar dene.", flags: 64 } });
    }
    if (i.type === 3 && i.data?.custom_id?.startsWith("zeta:war:") && i.data.custom_id.endsWith(":note")) {
        try {
            const actor = i.member?.user?.id ?? "";
            const s = await discordWorkspace(actor, i.guild_id ?? "");
            const id = i.data.custom_id.split(":")[2];
            getWar(s, id);
            return Response.json({ type: 9, data: { custom_id: i.data.custom_id, title: "Savaş katılım notu", components: [{ type: 1, components: [{ type: 4, custom_id: "note", label: "Katılım notun", style: 2, required: false, max_length: 300 }] }] } });
        }
        catch (e) {
            return Response.json({ type: 4, data: { content: e instanceof Error ? e.message : "Yetkin yok.", flags: 64 } });
        }
    }
    delete i.internal;
    await enqueueInteraction(i);
    startDiscordWorker();
    return Response.json({ type: 5, data: { flags: 64 } });
}
