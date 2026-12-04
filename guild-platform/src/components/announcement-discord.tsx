"use client";
import { useState } from "react";
import { useWorkspace } from "./workspace-provider";
import { hasPermission } from "../lib/permissions";
export function AnnouncementDiscord({ entryId }: { entryId: string }) {
  const { state, live } = useWorkspace();
  const [busy, setBusy] = useState(false), [status, setStatus] = useState("");
  if (!hasPermission(state, "announcements.manage")) return null;
  async function send(dm: boolean) {
    setBusy(true); setStatus("");
    try { const r = await fetch("/api/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guild: state.activeGuildId, scope: state.scope, action: "announcement", entryId, dm }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setStatus("Paylaşım sıraya alındı."); }
    catch (e) { setStatus(e instanceof Error ? e.message : "Paylaşım tamamlanamadı."); } finally { setBusy(false); }
  }
  return <><div className="button-row section-block"><button className="button" disabled={!live || busy} onClick={() => send(false)}>Discord kanalında paylaş</button><button className="button" disabled={!live || busy} onClick={() => send(true)}>Kanalda paylaş ve üyelere DM</button></div>{status && <p className="field-hint" role="status">{status}</p>}</>;
}
