"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Network,
  Shield,
  CheckCircle2,
  KeyRound,
  Copy,
  ExternalLink,
  Save,
  RefreshCw,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { modules, saveIntegration, type Integration } from "../lib/operations";
import { membership } from "../lib/model";
import { AllianceDiscord } from "./alliance-discord";
import { DISCORD_APPLICATION_ID, DISCORD_CALLBACK_URL, DISCORD_INTERACTIONS_URL } from "../lib/site";
export function IntegrationsPage() {
  const { state, live, run, reload } = useWorkspace();
  const [status, setStatus] = useState<{
    botReady: boolean;
    authReady: boolean;
    clientId: string | null;
  } | null>(null);
  const saved = modules(state).integrations[state.activeGuildId];
  const [form, setForm] = useState<Integration>(
    saved ?? {
      serverId: "",
      channelId: "",
      memberRoleId: "",
      officerRoleId: "",
      announcements: true,
      roster: true,
      scheduledEvents: false,
    },
  );
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [code, setCode] = useState("");
  const owner = membership(state)?.role === "owner" && state.scope !== "ally";
  useEffect(() => {
    fetch("/api/platform/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setError("Bağlantı durumu okunamadı."));
  }, []);
  async function perform(action: "inspect" | "save") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!live) {
        if (action === "inspect")
          throw new Error(
            "Yerel demo Discord’a bağlanmaz. Yeni bot canlı modda test edilecek.",
          );
        const r = await run(
          (s) => saveIntegration(s, form),
          "Discord ayarları demo için kaydedildi.",
        );
        if (!r.ok) throw new Error(r.error);
        setNotice(
          "Örnek ayarlar kaydedildi. Henüz bir Discord sunucusuna bağlanılmadı.",
        );
        return;
      }
      const r = await fetch("/api/discord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild: state.activeGuildId,
          action,
          config: form,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setNotice(`${d.server} / #${d.channel} doğrulandı.`);
      if (action === "save") reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bağlantı tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">BAĞLANTILAR</div>
          <h1>Guild’in Discord’la aynı düzende.</h1>
          <p>
            Bir bot, ayrı guild sunucuları. Her alanın kanalları ve yetkileri
            kendine ait.
          </p>
        </div>
        <span className="badge">
          <span className="status-dot" />
          {status?.botReady
            ? "Bot sunucuda yapılandırılmış"
            : "Yeni bot bekleniyor"}
        </span>
      </div>
      <section className="settings-card section-block">
        <h2>zetabot.com · Discord uygulaması</h2>
        <p>Uygulama ID: {DISCORD_APPLICATION_ID}. Aşağıdaki adresleri Developer Portal’a kaydet. Kanal ve roller aşağıdan, guild’e özel olarak ayarlanır.</p>
        <div className="form-grid"><label className="field">OAuth2 → Redirects<input readOnly value={DISCORD_CALLBACK_URL} onFocus={(e) => e.target.select()} /></label><label className="field">Interactions Endpoint URL<input readOnly value={DISCORD_INTERACTIONS_URL} onFocus={(e) => e.target.select()} /></label></div>
        <p className="field-hint">Yerel OAuth testi: http://localhost:3100/api/auth/callback/discord. Interactions adresi, site HTTPS ile yayına alınınca doğrulanabilir. Token ve Client Secret bu ekrana girilmez.</p>
        <a className="button" href={`https://discord.com/developers/applications/${DISCORD_APPLICATION_ID}/oauth2`} target="_blank" rel="noreferrer">Developer Portal’ı aç</a>
      </section>
      <div className="connection-cards section-block">
        <article>
          <Shield size={22} />
          <strong>Discord ile giriş</strong>
          <span>
            {status?.authReady
              ? "Yapılandırıldı"
              : "Application ID ve Client Secret bekleniyor"}
          </span>
        </article>
        <article>
          <Network size={22} />
          <strong>Guild bağlantısı</strong>
          <span>
            {saved
              ? "Ayarlar kayıtlı; bağlantıyı kontrol et"
              : "Henüz sunucu seçilmedi"}
          </span>
        </article>
        <article>
          <CheckCircle2 size={22} />
          <strong>Güvenli paylaşım</strong>
          <span>Bot yalnızca doğrulanmış sunucu/kanala gönderir.</span>
        </article>
      </div>
      <div className="settings-grid">
        <section className="settings-card">
          <h2>Sunucu ve kanal</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              perform("save");
            }}
          >
            {(
              [
                { key: "serverId", label: "Discord sunucu ID", required: true },
                {
                  key: "channelId",
                  label: "Savaş duyuru kanalı ID",
                  required: true,
                },
                { key: "memberRoleId", label: "Üye rolü ID (isteğe bağlı)" },
                { key: "officerRoleId", label: "Subay rolü ID (isteğe bağlı)" },
              ] as const
            ).map((f) => (
              <label className="field" key={f.key}>
                {f.label}
                <input
                  value={form[f.key]}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                  pattern="[0-9]{17,20}"
                  required={"required" in f && f.required}
                  disabled={!owner}
                  inputMode="numeric"
                  autoComplete="off"
                />
              </label>
            ))}
            <p className="field-hint">
              Rol ID’leri bağlantı kaydıdır; otomatik rol dağıtımı yapmaz.
              Sunucuyu Yönet yetkin ve botun bu sunucuda olması gerekir.
            </p>
            <label className="check-field">
              <input
                type="checkbox"
                checked={form.roster}
                onChange={(e) => setForm({ ...form, roster: e.target.checked })}
                disabled={!owner}
              />
              Parti ve sıralama görseli paylaşımına izin ver
            </label>
            <label className="check-field">
              <input
                type="checkbox"
                checked={form.announcements}
                onChange={(e) =>
                  setForm({ ...form, announcements: e.target.checked })
                }
                disabled={!owner}
              />
              Otomatik savaş duyuruları
            </label>
            <label className="check-field"><input type="checkbox" checked={form.scheduledEvents ?? false} disabled={!owner} onChange={(e) => setForm({ ...form, scheduledEvents: e.target.checked })} />Discord zamanlanmış etkinliği de oluştur</label>
            <p className="field-hint">Etkinlik seçeneği için botun Etkinlikleri Yönet izni olmalı. Savaş değişince etkinlik güncellenir; silinince kaldırılır.</p>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="import-success" role="status">
                {notice}
              </p>
            )}
            <div className="form-actions">
              <button
                className="button"
                type="button"
                disabled={!owner || busy || !saved}
                onClick={() => perform("inspect")}
              >
                <RefreshCw size={15} />
                Bağlantıyı kontrol et
              </button>
              <button className="button primary" disabled={!owner || busy}>
                <Save size={15} />
                {busy ? "Doğrulanıyor…" : "Ayarları kaydet"}
              </button>
            </div>
          </form>
        </section>
        <div>
          <section className="settings-card">
            <h2>Yeni botun kurulumu</h2>
            <ol className="setup-steps">
              <li>
                Discord uygulamasını oluştur. OAuth2 dönüş adresini sunucuda
                ayarla.
              </li>
              <li>
                Application ID, Client Secret ve Bot Token yalnızca sunucu ortam
                ayarlarına eklenir.
              </li>
              <li>
                Botu Sunucuyu Görüntüle, Mesaj Gönder ve Dosya Ekle izinleriyle
                davet et.
              </li>
              <li>
                Bu ekranın sunucu/kanal alanlarını doldur ve bağlantıyı doğrula.
              </li>
            </ol>
            {status?.clientId && (
              <a
                className="button full"
                href={`https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(status.clientId)}&scope=bot%20applications.commands&permissions=52224`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} />
                Botu Discord’a ekle
              </a>
            )}
            <p className="field-hint">
              Bot token’ı bu ekrana veya sohbete girilmez. Önizleme otomatik
              mesaj göndermez; gönderim ayrıca onaylanır.
            </p>
            <Link
              className="text-link section-block"
              href="/share?kind=ranking"
            >
              Discord görsellerini önizle →
            </Link>
          </section>
          <section className="settings-card section-block">
            <h2>
              <KeyRound size={18} /> Davet kodları
            </h2>
            <p>
              Üye daveti guild’e katılım sağlar; ittifak daveti yalnızca
              ortaklık kurar. Kodlar 7 gün geçerli ve tek kullanımlı.
            </p>
            <div className="button-row section-block">
              {(["member", "alliance"] as const).map((kind) => (
                <button
                  key={kind}
                  className="button"
                  disabled={!owner || !live || busy}
                  onClick={async () => {
                    setError("");
                    setBusy(true);
                    try {
                      const r = await fetch("/api/invites", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          guild: state.activeGuildId,
                          kind,
                        }),
                      });
                      const d = await r.json();
                      if (!r.ok) throw new Error(d.error);
                      setCode(d.code);
                    } catch (e) {
                      setError(
                        e instanceof Error ? e.message : "Kod oluşturulamadı.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {kind === "member"
                    ? "Üye daveti oluştur"
                    : "İttifak daveti oluştur"}
                </button>
              ))}
            </div>
            {code && (
              <div className="invite-code">
                <code>{code}</code>
                <button
                  className="icon-button"
                  aria-label="Davet kodunu kopyala"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(code)
                      .then(() => setNotice("Kod kopyalandı."))
                      .catch(() =>
                        setError("Kopyalama açılamadı; kodu seçip kopyala."),
                      )
                  }
                >
                  <Copy size={16} />
                </button>
              </div>
            )}
            {!live && (
              <p className="field-hint">
                Gerçek davet kodları Discord girişi ve canlı çalışma alanında
                oluşturulur.
              </p>
            )}
          </section>
        </div>
      </div>
      <AllianceDiscord key={state.activeGuildId} />
      <section className="settings-card section-block">
        <h2>Zeta bot komutları</h2>
        <p>/profile · /profil · /gs · /gs-güncelle · /sıralama · /hasar · /dps · /savaş · /savaşlar · /katılım · /katılım-liste · /klan · /partiboss · /etkinlikler · /etkinlik-olustur · /savaş-aç · /gear-eksik · /topla · /login · /yardım</p>
        <p className="field-hint">Developer Portal’daki Interactions Endpoint URL: sitenin adresi + /api/discord/interactions. Sunucuda Public Key de ayarlanmalı. Komutların yetkisi site rolünden kontrol edilir.</p>
        <div className="button-row section-block">{(["guild", "alliance"] as const).map((target) => <button key={target} className="button" disabled={!owner || !live || busy} onClick={async () => {
          setBusy(true); setError("");
          try { const r = await fetch("/api/discord/register-commands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guild: state.activeGuildId, target }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setNotice(`${d.registered} komut sunucuya kaydedildi.`); }
          catch (e) { setError(e instanceof Error ? e.message : "Komutlar kaydedilemedi."); } finally { setBusy(false); }
        }}>{target === "guild" ? "Guild sunucusuna komutları kur" : "İttifak sunucusuna komutları kur"}</button>)}</div>
      </section>
    </>
  );
}
