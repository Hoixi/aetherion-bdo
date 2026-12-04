"use client";
import { hasPermission } from "../lib/permissions";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2, WandSparkles } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { type War } from "../lib/model";
import { updateWar, deleteWar, autoAssign } from "../lib/war-actions";
export function WarSettings({ war }: { war: War }) {
  const { state, run, setModal } = useWorkspace();
  const router = useRouter();
  const [error, setError] = useState("");
  const canEdit=hasPermission(state,'war.manage')&&war.ownerGuildId===state.activeGuildId;
  const canAssign=hasPermission(state,'party.manage')&&war.ownerGuildId===state.activeGuildId;
  if(!canEdit&&!canAssign)return null;
  const date = new Date(war.date);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  return (
    <details className="war-settings">
      <summary>Savaş ayarları ve otomatik yerleştirme</summary>
      <div className="button-row section-block">
        <button
          className="button"
          disabled={!canAssign||!war.parties.length}
          onClick={() =>
            run(
              (s) => autoAssign(s, war.id),
              "Boş parti kontenjanları dolduruldu.",
            )
          }
        >
          <WandSparkles size={16} />
          Atanmayanları dengeli yerleştir
        </button>
        <p className="field-hint">
          Mevcut atamalar korunur; parti ve savaş kapasitesi aşılmaz.
        </p>
      </div>
      {canEdit&&<form
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const result = String(d.get("result"));
          const r = await run(
            (s) =>
              updateWar(s, war.id, {
                title: String(d.get("title")),
                date: String(d.get("date")),
                capacity: Number(d.get("capacity")),
                notes: String(d.get("notes")),
                result: ["win", "loss", "draw"].includes(result)
                  ? (result as "win" | "loss" | "draw")
                  : undefined,
              }),
            "Savaş güncellendi.",
          );
          setError(r.ok ? "" : r.error);
        }}
      >
        <div className="form-grid">
          <label className="field">
            Başlık
            <input
              name="title"
              defaultValue={war.title}
              required
              minLength={3}
              maxLength={80}
            />
          </label>
          <label className="field">
            Tarih ve saat
            <input
              name="date"
              type="datetime-local"
              defaultValue={local}
              required
            />
          </label>
          <label className="field">
            Kadro sınırı
            <input
              name="capacity"
              type="number"
              min={1}
              max={100}
              defaultValue={war.capacity}
              required
            />
          </label>
          <label className="field">
            Savaş sonucu
            <select name="result" defaultValue={war.result ?? ""}>
              <option value="">Henüz sonuç yok</option>
              <option value="win">Galibiyet</option>
              <option value="loss">Mağlubiyet</option>
              <option value="draw">Beraberlik</option>
            </select>
          </label>
        </div>
        <label className="field">
          Hazırlık notu
          <textarea name="notes" defaultValue={war.notes} maxLength={1000} />
        </label>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button danger-outline"
            onClick={() =>
              setModal({
                type: "confirm",
                title: "Savaş silinsin mi?",
                description:
                  "Savaş, parti atamaları ve bu savaşa ait raporlar silinecek.",
                confirm: () => {
                  void run((s) => deleteWar(s, war.id), "Savaş silindi.").then(
                    (r) => {
                      if (r.ok) router.push("/wars");
                    },
                  );
                },
              })
            }
          >
            <Trash2 size={16} />
            Savaşı sil
          </button>
          <button className="button primary">
            <Save size={16} />
            Kaydet
          </button>
        </div>
      </form>}
    </details>
  );
}
