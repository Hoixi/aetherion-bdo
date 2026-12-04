"use client";
import { useState } from "react";
import { useWorkspace } from "./workspace-provider";
import { hasPermission } from "../lib/permissions";
import type { War } from "../lib/model";
export function WarDiscordButton({ war }: { war: War }) {
  const { state, live } = useWorkspace();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  if (!hasPermission(state, "war.manage") || war.ownerGuildId !== state.activeGuildId) return null;
  return <div className="section-block"><button className="button" disabled={!live || busy} onClick={async () => {
    setBusy(true); setMessage("");
    try { const r = await fetch("/api/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guild: state.activeGuildId, scope: state.scope, action: "announce", warId: war.id }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setMessage("Duyuru yayınlandı; tekrar basıldığında aynı mesaj güncellenir."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Duyuru gönderilemedi."); } finally { setBusy(false); }
  }}>{busy ? "Gönderiliyor…" : "Discord savaş duyurusu"}</button>{message && <p className="field-hint" role="status">{message}</p>}</div>;
}
