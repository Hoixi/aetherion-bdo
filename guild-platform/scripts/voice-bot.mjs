// Optional, authenticated voice-state bridge for /topla. Node 24+, no extra packages.
import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import { fileURLToPath } from "node:url";
import path from "node:path";
loadEnvConfig(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const token = process.env.DISCORD_BOT_TOKEN;
const secret = process.env.ZETA_VOICE_BOT_SECRET;
if (!token || !secret || secret.length < 32) throw new Error("DISCORD_BOT_TOKEN and a 32+ character ZETA_VOICE_BOT_SECRET are required.");
const voices = new Map();
const operations = new Map();
let ws, heartbeat, reconnect, sequence = null, acknowledged = true, ready = false;
function scheduleReconnect() {
  ready = false; voices.clear(); clearInterval(heartbeat);
  if (!reconnect) reconnect = setTimeout(() => { reconnect = null; connect(); }, 5000);
}
function send(op, d) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op, d })); }
function connect() {
  sequence = null; acknowledged = true;
  ws = new WebSocket("wss://gateway.discord.gg/?v=10&encoding=json");
  ws.onmessage = (event) => {
    const packet = JSON.parse(event.data);
    if (typeof packet.s === "number") sequence = packet.s;
    if (packet.op === 10) {
      clearInterval(heartbeat);
      heartbeat = setInterval(() => { if (!acknowledged) { ws.close(); return; } acknowledged = false; send(1, sequence); }, packet.d.heartbeat_interval);
      send(2, { token, intents: 129, properties: { os: process.platform, browser: "Zeta", device: "Zeta voice bridge" } });
    } else if (packet.op === 11) acknowledged = true;
    else if (packet.op === 1) send(1, sequence);
    else if (packet.op === 7 || packet.op === 9) ws.close();
    else if (packet.op === 0) {
      if (packet.t === "READY") ready = true;
      if (packet.t === "GUILD_CREATE") {
        const members = new Map();
        for (const state of packet.d.voice_states ?? []) if (state.channel_id) members.set(state.user_id, state.channel_id);
        voices.set(packet.d.id, members);
      } else if (packet.t === "VOICE_STATE_UPDATE") {
        if (!voices.has(packet.d.guild_id)) voices.set(packet.d.guild_id, new Map());
        const members = voices.get(packet.d.guild_id);
        if (packet.d.channel_id) members.set(packet.d.user_id, packet.d.channel_id); else members.delete(packet.d.user_id);
      } else if (packet.t === "GUILD_DELETE") voices.delete(packet.d.id);
    }
  };
  ws.onclose = (event) => {
    if ([4004, 4013, 4014].includes(event.code)) { ready = false; clearInterval(heartbeat); console.error("Zeta voice gateway credentials or intents must be corrected."); return; }
    scheduleReconnect();
  };
  ws.onerror = () => ws.close();
}
const server = http.createServer(async (req, res) => {
  const json = (status, data) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
  const received = Buffer.from(req.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return json(401, { error: "Unauthorized" });
  if (req.method !== "POST" || req.url !== "/move") return json(404, { error: "Not found" });
  if (!ready) return json(503, { error: "Gateway reconnecting" });
  try {
    let body = "";
    for await (const chunk of req) { body += chunk; if (body.length > 4096) return json(413, { error: "Too large" }); }
    const { serverId, sourceChannelId, targetChannelId, operationId } = JSON.parse(body);
    if (![serverId, sourceChannelId, targetChannelId, operationId].every((v) => /^\d{17,20}$/.test(v)) || sourceChannelId === targetChannelId) return json(400, { error: "Invalid channel" });
    if (operations.has(operationId)) return json(200, await operations.get(operationId));
    const operation = (async () => {
      // The web worker also validates channel ownership. Recheck in the bridge.
      for (const channelId of [sourceChannelId, targetChannelId]) {
        const r = await fetch(`https://discord.com/api/v10/channels/${channelId}`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error("Channel unavailable");
        const c = await r.json(); if (c.guild_id !== serverId || ![2, 13].includes(c.type)) throw new Error("Foreign voice channel");
      }
      let moved = 0, failed = 0;
      const ids = [...(voices.get(serverId) ?? [])].filter(([, channel]) => channel === sourceChannelId).map(([id]) => id);
      for (const id of ids) {
        let r = await fetch(`https://discord.com/api/v10/guilds/${serverId}/members/${id}`, { method: "PATCH", headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ channel_id: targetChannelId }), signal: AbortSignal.timeout(10000) });
        if (r.status === 429) { const limit = await r.json(); await new Promise((resolve) => setTimeout(resolve, Math.min(10000, Number(limit.retry_after ?? 1) * 1000))); r = await fetch(`https://discord.com/api/v10/guilds/${serverId}/members/${id}`, { method: "PATCH", headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ channel_id: targetChannelId }), signal: AbortSignal.timeout(10000) }); }
        if (r.ok) moved++; else failed++;
      }
      return { moved, failed };
    })();
    operations.set(operationId, operation);
    operation.catch(() => operations.delete(operationId));
    setTimeout(() => operations.delete(operationId), 15 * 60000).unref();
    return json(200, await operation);
  } catch { return json(502, { error: "Voice move failed" }); }
});
connect();
server.listen(Number(process.env.ZETA_VOICE_BOT_PORT || 7331), "127.0.0.1", () => console.log("Zeta voice bridge listening on loopback."));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { clearInterval(heartbeat); clearTimeout(reconnect); ws?.close(); server.close(); process.exit(0); });
