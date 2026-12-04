"use client";
import Image from "next/image";
import { useState } from "react";
import { Save, Plus, Trash2, Shield } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { updateProfile } from "../lib/operations";
import { selfPlayerId } from "../lib/model";
import {
  BDO_CLASSES,
  getPortraitUrl,
  getClassByID,
  hasClassVariants,
} from "../lib/classes";
export function ProfileEditor() {
  const { state, run } = useWorkspace();
  const old = state.players.find(
    (p) => p.id === selfPlayerId(state) && p.guildId === state.activeGuildId,
  );
  const [form, setForm] = useState(
    old
      ? {
          name: old.name,
          classId: old.classId,
          spec: old.spec,
          ap: old.ap,
          dp: old.dp,
          alternatives: old.alternatives,
        }
      : {
          name: "",
          classId: "savasci",
          spec: "awakening",
          ap: 0,
          dp: 0,
          alternatives: [] as { classId: string; spec: string }[],
        },
  );
  const [error, setError] = useState("");
  const portrait = getPortraitUrl(form.classId, form.spec);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">KARAKTERİM</div>
          <h1>Sahadaki kimliğin.</h1>
          <p>Ana karakterin, alternatiflerin ve ekipman değerlerin.</p>
        </div>
      </div>
      <div className="profile-layout">
        <section className="profile-art-card">
          {portrait ? (
            <Image
              src={portrait}
              alt={`${getClassByID(form.classId)?.name} karakteri`}
              fill
              sizes="(max-width: 700px) 100vw, 380px"
            />
          ) : (
            <Shield size={70} />
          )}
          <div className="profile-art-caption">
            <h2>{form.name || "Yeni karakter"}</h2>
            <p>
              {getClassByID(form.classId)?.name} ·{" "}
              {form.spec === "succession" ? "Succession" : "Awakening"}
            </p>
            <strong>GS {form.ap + form.dp}</strong>
          </div>
        </section>
        <form
          className="settings-card"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await run(
              (s) => updateProfile(s, form),
              "Karakterin kaydedildi.",
            );
            setError(r.ok ? "" : r.error);
          }}
        >
          <h2>Karakter bilgileri</h2>
          <label className="field">
            Aile / oyuncu adı
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              minLength={2}
              maxLength={40}
              required
            />
          </label>
          <div className="form-grid">
            <label className="field">
              Sınıf
              <select
                value={form.classId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    classId: e.target.value,
                    spec: "awakening",
                  })
                }
              >
                {BDO_CLASSES.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Spec
              <select
                value={form.spec}
                onChange={(e) => setForm({ ...form, spec: e.target.value })}
              >
                <option value="awakening">Awakening</option>
                {hasClassVariants(form.classId) && (
                  <option value="succession">Succession</option>
                )}
              </select>
            </label>
          </div>
          <div className="form-grid">
            <label className="field">
              AP
              <input
                type="number"
                min={0}
                max={999}
                value={form.ap}
                onChange={(e) =>
                  setForm({ ...form, ap: Number(e.target.value) })
                }
              />
            </label>
            <label className="field">
              DP
              <input
                type="number"
                min={0}
                max={999}
                value={form.dp}
                onChange={(e) =>
                  setForm({ ...form, dp: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <div className="section-heading section-block">
            <h3>Alternatif karakterler</h3>
            <button
              type="button"
              className="button"
              disabled={form.alternatives.length >= 5}
              onClick={() =>
                setForm({
                  ...form,
                  alternatives: [
                    ...form.alternatives,
                    { classId: "shai", spec: "awakening" },
                  ],
                })
              }
            >
              <Plus size={15} />
              Ekle
            </button>
          </div>
          {form.alternatives.map((alt, i) => (
            <div className="alternative-row" key={i}>
              <label className="field">
                <span className="sr-only">{i + 1}. alternatif sınıf</span>
                <select
                  value={alt.classId}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      alternatives: form.alternatives.map((a, n) =>
                        n === i
                          ? { classId: e.target.value, spec: "awakening" }
                          : a,
                      ),
                    })
                  }
                >
                  {BDO_CLASSES.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span className="sr-only">{i + 1}. alternatif spec</span>
                <select
                  value={alt.spec}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      alternatives: form.alternatives.map((a, n) =>
                        n === i ? { ...a, spec: e.target.value } : a,
                      ),
                    })
                  }
                >
                  <option value="awakening">Awakening</option>
                  {hasClassVariants(alt.classId) && (
                    <option value="succession">Succession</option>
                  )}
                </select>
              </label>
              <button
                type="button"
                className="icon-button"
                aria-label={`${i + 1}. alternatifi sil`}
                onClick={() =>
                  setForm({
                    ...form,
                    alternatives: form.alternatives.filter((_, n) => n !== i),
                  })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <p className="field-hint">
            Yalnızca kayıtlı karakterler savaş kadrosunda seçilebilir. AP/DP
            kullanıcı beyanıdır; hasar ve katılım rapordan hesaplanır.
          </p>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button
              className="button primary"
              disabled={state.scope === "ally"}
            >
              <Save size={16} />
              Karakteri kaydet
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
