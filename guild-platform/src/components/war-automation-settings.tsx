"use client";
import { useEffect, useState } from "react";
import { CalendarClock, Plus, Trash2, KeyRound, Copy, ExternalLink } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { hasPermission } from "../lib/permissions";
import { warScheduleSchema, scheduleDays, type WarSchedule } from "../lib/war-schedule";
import { SITE_ORIGIN } from "../lib/site";

type Config = { schedules: WarSchedule[]; keyConfigured: boolean; lastRun: number | null; token?: string };
export function WarAutomationSettings() {
  const { state, live } = useWorkspace();
  const guild = state.activeGuildId;
  const allowed = hasPermission(state, "war.manage") && state.scope !== "ally";
  const [config, setConfig] = useState<Config>({ schedules: [], keyConfigured: false, lastRun: null });
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  useEffect(() => {
    if (!allowed) { setLoading(false); return; }
    const abort = new AbortController();
    if (!live) {
      try { const saved = localStorage.getItem(`zeta.war-schedules.${guild}`); if (saved) setConfig({ schedules: JSON.parse(saved), keyConfigured: false, lastRun: null }); } catch { /* Empty local preview. */ }
      setLoading(false); return;
    }
    fetch(`/api/war-automation?guild=${encodeURIComponent(guild)}`, { signal: abort.signal })
      .then(async (r) => { const data = await r.json(); if (!r.ok) throw Error(data.error); setConfig(data); })
      .catch((e) => { if (!abort.signal.aborted) setError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [allowed, guild, live]);
  if (!allowed) return null;
  const endpoint = `${SITE_ORIGIN}/api/cron/wars?guild=${encodeURIComponent(guild)}`;
  const update = (id: string, change: Partial<WarSchedule>) => setConfig((c) => ({ ...c, schedules: c.schedules.map((s) => s.id === id ? { ...s, ...change } : s) }));
  async function save(action: "save" | "rotate") {
    setError(""); setNotice("");
    if (action === "save" && config.schedules.some((s) => !warScheduleSchema.safeParse(s).success)) { setError("Başlık, günler ve saat alanlarını kontrol et."); return; }
    setBusy(true);
    try {
      if (!live) {
        localStorage.setItem(`zeta.war-schedules.${guild}`, JSON.stringify(config.schedules));
        setNotice("Planlar bu tarayıcıya kaydedildi. Otomatik tetikleme canlı sitede çalışır."); return;
      }
      const r = await fetch(`/api/war-automation?guild=${encodeURIComponent(guild)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...(action === "save" ? { schedules: config.schedules } : {}) }) });
      const data = await r.json(); if (!r.ok) throw Error(data.error);
      setConfig(data); setNotice(action === "save" ? "Savaş planları kaydedildi." : "Yeni anahtarı şimdi kopyala. Önceki anahtar artık çalışmaz.");
    } catch (e) { setError(e instanceof Error ? e.message : "İşlem tamamlanamadı."); }
    finally { setBusy(false); }
  }
  return <section className="settings-card war-automation" id="automatic-wars">
    <div className="section-heading"><h2><CalendarClock size={19} aria-hidden="true" /> Otomatik savaşlar</h2><span className="badge">Türkiye saati · UTC+3</span></div>
    <p className="muted">Savaş günlerini seç. Planlanan saatten belirlediğin süre önce savaş açılır; aynı savaş yeniden oluşturulmaz.</p>
    {loading ? <p role="status">Planlar yükleniyor…</p> : <>
      <div className="automation-plans">{config.schedules.map((s) => <fieldset className="automation-plan" key={s.id} disabled={busy}>
        <legend>{s.title || "Yeni savaş planı"}</legend>
        <div className="form-grid">
          <label className="field">Savaş adı<input value={s.title} maxLength={100} onChange={(e) => update(s.id, { title: e.target.value })} /></label>
          <label className="field">Savaş saati<input type="time" value={s.time} onChange={(e) => update(s.id, { time: e.target.value })} /></label>
          <label className="field">Tür<select value={s.kind} onChange={(e) => update(s.id, { kind: e.target.value as WarSchedule["kind"] })}><option value="NODE_WAR">Node War</option><option value="SIEGE">Siege</option><option value="EVENT">Etkinlik</option></select></label>
          <label className="field">Tier<select value={s.tier} onChange={(e) => update(s.id, { tier: e.target.value as WarSchedule["tier"] })}>{["T1", "T2", "T3", "T4", "T5"].map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="field">Kapasite<input type="number" min={1} max={100} value={s.capacity} onChange={(e) => update(s.id, { capacity: Number(e.target.value) })} /></label>
          <label className="field">Kaç saat önce açılsın?<input type="number" min={1} max={168} value={s.leadHours} onChange={(e) => update(s.id, { leadHours: Number(e.target.value) })} /></label>
        </div>
        <div className="automation-days" role="group" aria-label="Savaş günleri">{[1, 2, 3, 4, 5, 6, 0].map((day) => <button key={day} type="button" className={`button${s.days.includes(day) ? " primary" : ""}`} aria-pressed={s.days.includes(day)} onClick={() => update(s.id, { days: s.days.includes(day) ? s.days.filter((d) => d !== day) : [...s.days, day] })}>{scheduleDays[day]}</button>)}</div>
        <div className="button-row">
          <label className="automation-check"><input type="checkbox" checked={s.enabled} onChange={(e) => update(s.id, { enabled: e.target.checked })} />Plan aktif</label>
          <label className="automation-check"><input type="checkbox" checked={s.shared} onChange={(e) => update(s.id, { shared: e.target.checked })} />İttifak savaşı</label>
          <button type="button" className="button" onClick={() => setConfig((c) => ({ ...c, schedules: c.schedules.filter((p) => p.id !== s.id) }))}><Trash2 size={15} aria-hidden="true" />Planı kaldır</button>
        </div>
      </fieldset>)}</div>
      {!config.schedules.length && <p className="muted">Henüz otomatik savaş planı yok.</p>}
      <div className="button-row">
        <button className="button" disabled={busy || config.schedules.length >= 12} onClick={() => setConfig((c) => ({ ...c, schedules: [...c.schedules, { id: crypto.randomUUID(), title: "Node War", days: [1, 3, 5], time: "21:00", kind: "NODE_WAR", tier: "T1", capacity: 30, shared: !!state.alliances.find((a) => a.guildIds.includes(guild)), leadHours: 24, enabled: true }] }))}><Plus size={16} aria-hidden="true" />Plan ekle</button>
        <button className="button primary" disabled={busy} onClick={() => void save("save")}>Planları kaydet</button>
      </div>
    </>}
    <div className="automation-cron">
      <h3>cron-job.org bağlantısı</h3>
      <p className="muted">Her 15 dakikada bir tetikle. Yöntem <strong>POST</strong>; gövde boş. Tüm planlar siteden yönetilir.</p>
      <label className="field">Tetikleme adresi<input readOnly value={endpoint} onFocus={(e) => e.target.select()} /></label>
      <div className="button-row"><button className="button" disabled={!live || busy || loading} onClick={() => void save("rotate")}><KeyRound size={16} aria-hidden="true" />{config.keyConfigured ? "Anahtarı yenile" : "Tetikleme anahtarı oluştur"}</button><a className="button" href="https://console.cron-job.org/dashboard" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />cron-job.org aç</a></div>
      {config.token && <div className="automation-secret"><p>Aşağıdaki başlığı cron-job.org gelişmiş istek ayarlarına ekle. Anahtar yalnızca şimdi gösterilir.</p><label className="field">Authorization<input readOnly value={`Bearer ${config.token}`} onFocus={(e) => e.target.select()} /></label><button className="button" onClick={() => void navigator.clipboard.writeText(`Bearer ${config.token}`).then(() => setNotice("Başlık değeri kopyalandı.")).catch(() => setError("Alanı seçerek elle kopyalayabilirsin."))}><Copy size={15} aria-hidden="true" />Başlık değerini kopyala</button></div>}
      <p className="muted">{!live ? "Yerel demo: canlıya geçince anahtar oluşturabilirsin." : config.lastRun ? `Son başarılı kontrol: ${new Date(config.lastRun).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}` : "Henüz başarılı tetikleme yok."}</p>
    </div>
    {error && <p role="alert" className="form-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}
