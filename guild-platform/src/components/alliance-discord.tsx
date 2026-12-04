"use client";
import Link from "next/link";
import { useState } from "react";
import { useWorkspace } from "./workspace-provider";
import { allianceOf, membership } from "../lib/model";
import { saveAllianceIntegration } from "../lib/operations";
export function AllianceDiscord() {
  const { state, run, live, reload, setModal } = useWorkspace();
  const alliance = allianceOf(state);
  const [serverId, setServerId] = useState(alliance?.discord?.serverId ?? "");
  const [channelId, setChannelId] = useState(alliance?.discord?.channelId ?? "");
  const [scheduledEvents, setScheduledEvents] = useState(alliance?.discord?.scheduledEvents ?? false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const owner = membership(state)?.role === "owner" && state.scope !== "ally";
  const editable = owner && alliance?.ownerGuildId === state.activeGuildId;
  return <section className="settings-card section-block" id="alliance-discord">
    <h2>İki guild, tek ittifak kanalı</h2>
    <p>Her guild kendi alanı ve Discord sunucusuyla kayıt olur. İttifak daveti iki alanı birbirine bağlar; sunucuların aynı olması gerekmez.</p>
    <ol className="setup-steps"><li>İlk guild sahibi yukarıdaki “İttifak daveti oluştur” düğmesinden kod alır.</li><li>İkinci guild sahibi Guild ve ittifak ayarlarından davet kodunu girer ve ittifakı adlandırır.</li><li>İttifakı kuran guild sahibi aşağıya ortak Discord sunucusu ve kanalını kaydeder.</li></ol>
    <div className="button-row"><Link className="button" href="/settings#alliance">Guild ve ittifak ayarları</Link>{!alliance && <button className="button primary" disabled={!owner} onClick={() => setModal({ type: "alliance" })}>Davet koduyla ittifak kur</button>}</div>
    {alliance && <form onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError("");
      const config = { serverId, channelId, memberRoleId: "", officerRoleId: "", roster: true, announcements: true, scheduledEvents };
      try {
        if (live) { const r = await fetch("/api/discord", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guild: state.activeGuildId, target: "alliance", action: "save", config }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); await reload(); }
        else { const result = await run((s) => saveAllianceIntegration(s, config), "İttifak kanalı kaydedildi."); if (!result.ok) throw new Error(result.error); }
      } catch (e) { setError(e instanceof Error ? e.message : "Kaydedilemedi."); } finally { setBusy(false); }
    }}>
      <p className="field-hint"><strong>{alliance.name}</strong> · Ortak savaş duyuruları ve ittifak görselleri bu kanal ayarlıysa yalnızca buraya gider. Özel guild savaşları kendi kanalında kalır.</p>
      <div className="form-grid"><label className="field">İttifak Discord sunucu ID<input value={serverId} onChange={(e) => setServerId(e.target.value)} pattern="[0-9]{17,20}" required disabled={!editable} /></label><label className="field">İttifak bildirim kanalı ID<input value={channelId} onChange={(e) => setChannelId(e.target.value)} pattern="[0-9]{17,20}" required disabled={!editable} /></label></div>
      <p className="field-hint">Bot ittifak sunucusunda da bulunmalı. Bu ayarı yalnızca ittifakı kuran guild’in sahibi değiştirebilir.</p>
      <label className="check-field"><input type="checkbox" checked={scheduledEvents} disabled={!editable} onChange={(e) => setScheduledEvents(e.target.checked)} />İttifak sunucusunda zamanlanmış etkinlik oluştur</label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="button primary section-block" disabled={!editable || busy}>{busy ? "Doğrulanıyor…" : "İttifak kanalını kaydet"}</button>
    </form>}
  </section>;
}
