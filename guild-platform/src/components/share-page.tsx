"use client";
import Image from "next/image";
import { canViewParties } from "../lib/permissions";
import { EmptyState } from "./ui";
import { notificationTarget } from "../lib/discord-target";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Send, Image as ImageIcon, RefreshCw } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { visibleWars, membership } from "../lib/model";
export function SharePage() {
  const { state, live, setModal } = useWorkspace();
  const params = useSearchParams();
  const [kind, setKind] = useState<"ranking" | "party">(
      params.get("kind") === "party" ? "party" : "ranking",
    ),
    [warId, setWarId] = useState(
      params.get("warId") ?? visibleWars(state)[0]?.id ?? "",
    );
  const [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const latest = useRef("");
  const [sendDm, setSendDm] = useState(false);
  useEffect(
    () => () => {
      if (latest.current) URL.revokeObjectURL(latest.current);
    },
    [],
  );
  async function preview() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          warId,
          guild: state.activeGuildId,
          scope: state.scope,
          ...(!live ? { snapshot: state } : {}),
        }),
      });
      if (!r.ok) {
        const d = await r.json();
        throw new Error(d.error);
      }
      const next = URL.createObjectURL(await r.blob());
      if (latest.current) URL.revokeObjectURL(latest.current);
      latest.current = next;
      setUrl(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Görsel oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/discord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild: state.activeGuildId,
          action: kind === "party" ? "roster" : "ranking",
          dm: kind === "party" && sendDm,
          warId,
          scope: state.scope,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setNotice("Görsel Discord kanalına gönderildi.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gönderim tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }
  const configured = !!notificationTarget(state, kind === "party" ? visibleWars(state).find((w) => w.id === warId) : null)?.roster;
  if (kind === "party" && !canViewParties(state)) return <EmptyState title="Parti görselleri yalnızca yetkililere açık" description="Paylaşılan parti listesini Discord kanalından görebilirsin." />;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">DISCORD GÖRSELLERİ</div>
          <h1>Hazırladığın düzeni paylaş.</h1>
          <p>
            Bulanık BDO wallpaper, karakter görselleri ve parti renkleriyle PNG
            çıktı.
          </p>
        </div>
      </div>
      <section className="share-toolbar settings-card">
        <label className="field">
          Görsel türü
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as "ranking" | "party");
              setUrl("");
            }}
          >
            <option value="ranking">Son 5 savaş hasar sıralaması</option>
            <option disabled={!canViewParties(state)} value="party">Parti listesi</option>
          </select>
        </label>
        {kind === "party" && (
          <label className="field">
            Savaş
            <select
              value={warId}
              onChange={(e) => {
                setWarId(e.target.value);
                setUrl("");
              }}
            >
              {visibleWars(state).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          className="button primary"
          disabled={busy || (kind === "party" && !warId)}
          onClick={preview}
        >
          {busy ? (
            <RefreshCw className="spin" size={16} />
          ) : (
            <ImageIcon size={16} />
          )}
          PNG önizle
        </button>
        {url && (
          <a className="button" href={url} download={`nodebase-${kind}.png`}>
            <Download size={16} />
            PNG indir
          </a>
        )}
        <button
          className="button"
          disabled={
            !url ||
            !live ||
            !configured ||
            busy ||
            membership(state)?.role !== "owner" ||
            state.scope === "ally"
          }
          onClick={() =>
            setModal({
              type: "confirm",
              title: "Discord’a gönderilsin mi?",
              description:
                "Seçili görsel guild’inin doğrulanmış Discord kanalında paylaşılacak.",
              confirm: () => {
                void send();
              },
            })
          }
        >
          <Send size={16} />
          Discord’a gönder
        </button>
      </section>
      {kind === "party" && canViewParties(state) && <label className="check-field"><input type="checkbox" checked={sendDm} onChange={(e) => setSendDm(e.target.checked)} />Paylaşırken atanmış üyelere parti bilgisini DM olarak da gönder</label>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="import-success">
          {notice}
        </p>
      )}
      {!live && (
        <p className="field-hint">
          Demo görsel indirilebilir. Discord’a gönderim yeni bot ve canlı giriş
          yapılandırıldıktan sonra açılır.
        </p>
      )}
      <div className="share-preview" aria-live="polite">
        {url ? (
          <Image
            src={url}
            width={1440}
            height={1000}
            unoptimized
            alt={
              kind === "ranking"
                ? "Son 5 savaş hasar sıralaması PNG önizlemesi"
                : "İkon ve renklerle parti listesi PNG önizlemesi"
            }
          />
        ) : (
          <div className="empty-state">
            <ImageIcon size={35} />
            <h2>Paylaşmadan önce kontrol et.</h2>
            <p>
              PNG önizle düğmesi Discord’a mesaj göndermeden görseli oluşturur.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
