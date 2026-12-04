"use client";
import { hasPermission } from "../lib/permissions";
import { GuildDetailsForm } from "./management-pages";
import { WarAutomationSettings } from "./war-automation-settings";
import { useState } from "react";
import {
  KeyRound,
  Network,
  Pencil,
  Plus,
  Shield,
  Upload,
  Download,
  RotateCcw,
  Check,
  Users,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import {
  allianceOf,
  myGuild,
  importMembers,
  exportGuild,
  leaveAlliance,
  membership,
} from "../lib/model";
import { GuildEmblem, downloadJson } from "./ui";
const template =
  "name,classId,spec,ap,dp\nYeniOyuncu,savasci,succession,310,410\nDestekOyuncu,shai,awakening,285,430";
export function SettingsPage() {
  const { state, run, setModal, reset, live } = useWorkspace();
  const guild = myGuild(state),
    alliance = allianceOf(state);
  const [csv, setCsv] = useState(template);
  const [preview, setPreview] = useState<number | null>(null);
  const [error, setError] = useState("");
  const ownPlayers = state.players.filter((p) => p.guildId === guild.id);
  const allowed = hasPermission(state, "members.manage");
  const allianceAllowed = membership(state)?.role === "owner" && state.scope !== "ally";
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">GUILD & İTTİFAK</div>
          <h1>Kendi alanın. Kendi düzenin.</h1>
          <p>
            Guild’ini taşı, ittifakını adlandır ve kimlerin neyi görebildiğini
            kontrol et.
          </p>
        </div>
        <button
          className="button primary"
          onClick={() => setModal({ type: "guild" })}
        >
          <Plus size={17} aria-hidden="true" />
          Guild alanı aç
        </button>
      </div>
      <GuildDetailsForm />
      <WarAutomationSettings key={state.activeGuildId} />
      <div className="settings-grid">
        <section className="settings-card">
          <div className="section-heading">
            <h2>Guild alanın</h2>
            <Shield size={20} aria-hidden="true" />
          </div>
          <div className="settings-guild">
            <GuildEmblem tag={guild.tag} color={guild.color} />
            <div>
              <h3>{guild.name}</h3>
              <p>
                {guild.tag} · {guild.region} · {ownPlayers.length} üye
              </p>
            </div>
            <span className="badge">Guild sahibi</span>
          </div>
          <p className="muted">{guild.description}</p>
          <div className="settings-info-row">
            <KeyRound size={17} aria-hidden="true" />
            <span>
              Platform erişimi
              <small>Yeni guild açma kodu; üyelik davetinden bağımsız.</small>
            </span>
            <span className="badge subtle">
              {live ? "Kod ile erişim" : "Yerel demo"}
            </span>
          </div>
          <div className="settings-info-row">
            <Users size={17} aria-hidden="true" />
            <span>
              Üye yönetimi
              <small>Bu çalışma alanının kadrosu ve karakterleri.</small>
            </span>
            <strong>{ownPlayers.length}</strong>
          </div>
        </section>
        <section className="settings-card">
          <div className="section-heading">
            <h2 id="alliance">İttifakın</h2>
            <Network size={20} aria-hidden="true" />
          </div>
          {alliance ? (
            <>
              <div className="alliance-settings-name">
                <h3>{alliance.name}</h3>
                <button
                  className="icon-button"
                  aria-label="İttifak adını düzenle"
                  disabled={!allianceAllowed}
                  onClick={() => setModal({ type: "alliance" })}
                >
                  <Pencil size={16} />
                </button>
              </div>
              <div className="alliance-guild-pills">
                {state.guilds
                  .filter((g) => alliance.guildIds.includes(g.id))
                  .map((g) => (
                    <span className="badge" key={g.id}>
                      <Shield size={13} aria-hidden="true" />
                      {g.name}
                    </span>
                  ))}
              </div>
              <p className="muted">
                Ortak savaşlar paylaşılır. Guild’lerin özel etkinlikleri ve
                yönetim yetkileri ayrı kalır.
              </p>
              <button
                className="button danger-outline"
                disabled={!allianceAllowed}
                onClick={() =>
                  setModal({
                    type: "confirm",
                    title: "İttifaktan ayrıl?",
                    description:
                      "Müttefik görünümü kapanacak. Kendi guild’in, üyelerin ve sana ait savaşlar korunacak.",
                    confirm: () => {
                      run((s) => leaveAlliance(s), "İttifaktan ayrıldın.");
                    },
                  })
                }
              >
                İttifaktan ayrıl
              </button>
            </>
          ) : (
            <>
              <p className="muted">
                Henüz ittifakın yok. İttifak davetiyle başka bir guild ile ortak
                savaş düzeni oluştur.
              </p>
              <button
                className="button"
                disabled={!allianceAllowed}
                onClick={() => setModal({ type: "alliance" })}
              >
                <Network size={16} aria-hidden="true" />
                İttifak kur / davete katıl
              </button>
            </>
          )}
        </section>
      </div>
      <section className="settings-card section-block" id="import">
        <div className="section-heading">
          <div>
            <h2>Guild’ini içe aktar</h2>
            <p>
              CSV’den oyuncuları getir; önce kontrol et, sonra tek işlemde
              aktar.
            </p>
          </div>
          <span className="badge subtle">CSV</span>
        </div>
        <div className="import-layout">
          <div>
            <label className="field">
              Üye listesi
              <textarea
                rows={8}
                value={csv}
                onChange={(e) => {
                  setCsv(e.target.value);
                  setPreview(null);
                  setError("");
                }}
                disabled={!allowed}
                spellCheck={false}
                aria-describedby="csv-help"
              />
            </label>
            <p id="csv-help" className="field-hint">
              Başlık: name,classId,spec,ap,dp. Class kimlikleri önceki sistemle
              aynıdır. En fazla 100 oyuncu; isimler benzersiz olmalı.
            </p>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            {preview !== null && (
              <p className="import-success" role="status">
                <Check size={17} aria-hidden="true" />
                {preview} yeni oyuncu hazır. Henüz kaydedilmedi.
              </p>
            )}
            <div className="button-row">
              <button
                className="button"
                disabled={!allowed}
                onClick={() => {
                  try {
                    const next = importMembers(state, csv);
                    setPreview(next.players.length - state.players.length);
                    setError("");
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Dosya kontrol edilemedi.",
                    );
                    setPreview(null);
                  }
                }}
              >
                Önizle ve doğrula
              </button>
              <button
                className="button primary"
                disabled={!allowed || preview === null}
                onClick={async () => {
                  const result = await run(
                    (s) => importMembers(s, csv),
                    "Üyeler guild alanına aktarıldı.",
                  );
                  if (result.ok) {
                    setPreview(null);
                    setError("");
                  } else setError(result.error);
                }}
              >
                <Upload size={17} aria-hidden="true" />
                Üyeleri aktar
              </button>
            </div>
          </div>
          <aside className="import-explanation">
            <span className="section-symbol">
              <Shield size={23} aria-hidden="true" />
            </span>
            <h3>Kontrol sende.</h3>
            <p>
              Aktarım yalnızca kendi guild alanına yapılır. Aynı oyuncu iki kez
              eklenmez; hatalı satır varsa hiçbir üye aktarılmaz.
            </p>
            <p>
              Yeni oyuncuların istatistikleri rapor gelene kadar boş tutulur.
            </p>
            <strong>Discord taşıma</strong>
            <p>
              Sunucu ve kanal ayarlarını Discord bağlantısı ekranında
              yönetebilirsin. Rol eşleştirmeleri kaydedilir; otomatik rol
              dağıtımı yapılmaz.
            </p>
          </aside>
        </div>
      </section>
      <section className="settings-card section-block" id="data">
        <div className="section-heading">
          <div>
            <h2>Veri yönetimi</h2>
            <p>
              {live
                ? "Guild alanının verilerini dışa aktar."
                : "Yerel demo verilerini al veya başlangıç örneğine dön."}
            </p>
          </div>
        </div>
        <div className="button-row">
          <button
            className="button"
            onClick={() =>
              downloadJson(
                exportGuild(state),
                `nodebase-${guild.tag.toLowerCase()}.json`,
              )
            }
          >
            <Download size={16} aria-hidden="true" />
            Guild verisini indir
          </button>
          {!live && (
            <button
              className="button danger-outline"
              onClick={() =>
                setModal({
                  type: "confirm",
                  title: "Demo sıfırlansın mı?",
                  description:
                    "Bu tarayıcıdaki guild, ittifak ve kadro değişiklikleri silinecek; başlangıç örneği açılacak. Canlı site etkilenmez.",
                  confirm: reset,
                })
              }
            >
              <RotateCcw size={16} aria-hidden="true" />
              Demoyu sıfırla
            </button>
          )}
        </div>
        <p className="field-hint">
          {live
            ? "Veriler oturum ve guild üyeliği doğrulanarak sunucuda saklanır. Dışa aktarma dosyası oyuncu bilgileri içerir."
            : "Demo verileri bu tarayıcıda saklanır. Canlı modda Discord oturumu ve sunucu kayıtları kullanılır."}
        </p>
      </section>
      <section className="section-block">
        <div className="section-heading">
          <h2>Son işlemler</h2>
          <span className="muted text-small">
            {live
              ? "Bu guild alanındaki son işlemler"
              : "Yalnızca bu tarayıcıdaki örnek hareketler"}
          </span>
        </div>
        {state.audit.filter((a) => a.guildId === guild.id).length ? (
          <ol className="audit-list">
            {state.audit
              .filter((a) => a.guildId === guild.id)
              .slice(0, 8)
              .map((a) => (
                <li key={a.id}>
                  <Check size={16} aria-hidden="true" />
                  <span>{a.action}</span>
                  <time dateTime={a.at}>
                    {new Date(a.at).toLocaleTimeString("tr-TR", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Europe/Istanbul",
                    })}
                  </time>
                </li>
              ))}
          </ol>
        ) : (
          <p className="muted">Henüz bir değişiklik yapmadın.</p>
        )}
      </section>
    </>
  );
}
