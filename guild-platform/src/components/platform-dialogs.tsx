"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Network, Shield, Users } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { Dialog, PartyIcon } from "./ui";
import {
  allianceOf,
  createAlliance,
  createGuild,
  createWar,
  renameAlliance,
  saveParty,
  selectCharacter,
  getWar,
  membership,
} from "../lib/model";
import {
  ICON_CATEGORIES,
  PARTY_PRESETS,
  PARTY_ROLES,
  roleLabel,
  validColor,
  type PartyCustomization,
} from "../lib/party-options";
import { getClassByID } from "../lib/classes";
export function PlatformDialogs() {
  const { modal, setModal } = useWorkspace();
  if (!modal) return null;
  if (modal.type === "guild") return <GuildDialog />;
  if (modal.type === "alliance") return <AllianceDialog />;
  if (modal.type === "war") return <WarDialog />;
  if (modal.type === "party")
    return (
      <PartyDialog
        key={`${modal.warId}:${modal.partyId ?? "new"}`}
        warId={modal.warId}
        partyId={modal.partyId}
      />
    );
  if (modal.type === "character")
    return <CharacterDialog warId={modal.warId} playerId={modal.playerId} />;
  return (
    <Dialog title={modal.title} onClose={() => setModal(null)}>
      <p className="dialog-description">{modal.description}</p>
      <div className="form-actions">
        <button className="button" onClick={() => setModal(null)}>
          Vazgeç
        </button>
        <button
          className="button danger"
          onClick={() => {
            modal.confirm();
            setModal(null);
          }}
        >
          Evet, devam et
        </button>
      </div>
    </Dialog>
  );
}
function GuildDialog() {
  const { run, setModal, live, busy } = useWorkspace();
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <Dialog title="Guild’in için bir alan aç" onClose={() => setModal(null)}>
      <p className="dialog-description">
        Üyelerin, savaşların ve ittifakın için ayrı bir çalışma alanı.
      </p>
      <div className="form-note">
        <KeyRound size={18} aria-hidden="true" />
        <span>
          Platform erişim kodu yeni guild açar. Guild üye daveti ve ittifak
          daveti ayrı yetkilerdir.
        </span>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const result = await run(
            (s) =>
              createGuild(s, {
                name: String(d.get("name")),
                tag: String(d.get("tag")),
                region: String(d.get("region")),
                code: String(d.get("code")),
              }),
            "Guild alanı oluşturuldu.",
          );
          if (result.ok) {
            setModal(null);
            router.push("/");
          } else setError(result.error);
        }}
      >
        <label className="field">
          Platform erişim kodu
          <input
            name="code"
            autoComplete="off"
            required
            placeholder={live ? "Platform erişim kodun" : "NODEBASE-DEMO"}
            aria-describedby="code-hint"
          />
        </label>
        <p className="field-hint" id="code-hint">
          {live
            ? "Platform yöneticinden aldığın tek kullanımlık kodu gir."
            : "Yerel demo kodu: NODEBASE-DEMO. Gerçek erişim doğrulaması değildir."}
        </p>
        <label className="field">
          Guild adı
          <input
            name="name"
            required
            minLength={3}
            maxLength={40}
            placeholder="Örn. Eclipse"
          />
        </label>
        <div className="form-grid">
          <label className="field">
            Guild etiketi
            <input
              name="tag"
              required
              minLength={2}
              maxLength={5}
              pattern="[a-zA-Z0-9]{2,5}"
              placeholder="ECL"
            />
          </label>
          <label className="field">
            Bölge
            <select name="region">
              <option>EU</option>
              <option>MENA</option>
              <option>NA</option>
            </select>
          </label>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => setModal(null)}
          >
            Vazgeç
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            Guild alanını oluştur
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function AllianceDialog() {
  const { state, run, setModal, live } = useWorkspace();
  const alliance = allianceOf(state);
  const [name, setName] = useState(alliance?.name ?? "");
  const [error, setError] = useState("");
  const editable =
    membership(state)?.role==='owner'&&state.scope!=='ally' &&
    (!alliance || alliance.ownerGuildId === state.activeGuildId);
  return (
    <Dialog
      title={alliance ? "İttifakını adlandır" : "Birlikte daha güçlüsünüz"}
      onClose={() => setModal(null)}
    >
      <p className="dialog-description">
        Kendi guild alanın korunur. Yalnızca ortak savaşlar ve paylaşılan
        kadrolar ittifakta görünür.
      </p>
      {alliance && (
        <div className="alliance-dialog-guilds">
          {state.guilds
            .filter((g) => alliance.guildIds.includes(g.id))
            .map((g) => (
              <span className="badge" key={g.id}>
                <Shield size={14} aria-hidden="true" />
                {g.name}
              </span>
            ))}
          <Network size={20} aria-hidden="true" />
        </div>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const result = await run(
            (s) =>
              alliance
                ? renameAlliance(s, name)
                : createAlliance(s, name, String(data.get("code"))),
            alliance ? "İttifak adı güncellendi." : "İttifak kuruldu.",
          );
          if (result.ok) setModal(null);
          else setError(result.error);
        }}
      >
        <label className="field">
          İttifak adı
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={3}
            maxLength={40}
            disabled={!editable}
            placeholder="Örn. Northern Oath"
          />
        </label>
        {!alliance && (
          <>
            <label className="field">
              Karşılıklı ittifak davet kodu
              <input
                name="code"
                required
                placeholder={
                  live ? "Karşı guild’in davet kodu" : "VANGUARD-ALLY"
                }
              />
            </label>
            <p className="field-hint">
              {live
                ? "Karşı guild sahibinin ürettiği tek kullanımlık ittifak kodunu gir."
                : "Demo daveti: VANGUARD-ALLY. Davet veren guild başka bir ittifakta olmamalı."}
            </p>
          </>
        )}
        {!editable && (
          <p className="field-hint">
            İttifak adını kurucu guild sahibi, kendi guild görünümünde
            düzenleyebilir.
          </p>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => setModal(null)}
          >
            Vazgeç
          </button>
          <button className="button primary" disabled={!editable} type="submit">
            {alliance ? "İsmi kaydet" : "İttifak kur"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function WarDialog() {
  const { state, run, setModal } = useWorkspace();
  const [error, setError] = useState("");
  return (
    <Dialog title="Yeni savaş planla" onClose={() => setModal(null)}>
      <p className="dialog-description">
        Guild’ine özel veya ittifakınla ortak bir hazırlık başlat.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const result = await run(
            (s) =>
              createWar(s, {
                title: String(d.get("title")),
                date: String(d.get("date")),
                capacity: Number(d.get("capacity")),
                tier: String(d.get("tier")),
                shared: d.get("shared") === "on",
              }),
            "Savaş oluşturuldu.",
          );
          if (result.ok) setModal(null);
          else setError(result.error);
        }}
      >
        <label className="field">
          Savaş adı
          <input
            name="title"
            required
            minLength={3}
            maxLength={80}
            placeholder="Cuma Node War"
          />
        </label>
        <label className="field">
          Tarih ve saat
          <input type="datetime-local" name="date" required />
        </label>
        <div className="form-grid">
          <label className="field">
            Kademe
            <select name="tier">
              <option>T1</option>
              <option>T2</option>
              <option>T3</option>
            </select>
          </label>
          <label className="field">
            Kadro sınırı
            <input
              name="capacity"
              type="number"
              required
              defaultValue={20}
              min={1}
              max={100}
            />
          </label>
        </div>
        <label className="check-field">
          <input
            type="checkbox"
            name="shared"
            defaultChecked={!!allianceOf(state)}
            disabled={!allianceOf(state)}
          />
          <span>
            İttifakla ortak savaş
            <small>Guild’lerin özel etkinlikleri paylaşılmaz.</small>
          </span>
        </label>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => setModal(null)}
          >
            Vazgeç
          </button>
          <button className="button primary" type="submit">
            Savaşı oluştur
          </button>
        </div>
      </form>
    </Dialog>
  );
}
const colors = {
  Red: "#EF6464",
  Orange: "#F59E42",
  Yellow: "#EAB94D",
  Green: "#4BB98B",
  Blue: "#579CE4",
  Purple: "#A78BFA",
  Pink: "#EC78AF",
  Gray: "#9CA3AF",
  Cyan: "#22D3EE",
  White: "#FFFFFF",
};
function PartyDialog({ warId, partyId }: { warId: string; partyId?: string }) {
  const { state, run, setModal } = useWorkspace();
  const war = getWar(state, warId),
    old = war.parties.find((p) => p.id === partyId);
  const [form, setForm] = useState<PartyCustomization>(
    old
      ? {
          name: old.name,
          icon: old.icon,
          color: old.color,
          role: old.role,
          description: old.description,
          capacity: old.capacity,
        }
      : { ...PARTY_PRESETS[0], name: "Yeni parti" },
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [error, setError] = useState("");
  const count = old?.playerIds.length ?? 0;
  return (
    <Dialog
      title={old ? "Partiyi özelleştir" : "Yeni parti oluştur"}
      wide
      onClose={() => setModal(null)}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await run(
            (s) => saveParty(s, warId, form, partyId),
            "Parti kaydedildi.",
          );
          if (result.ok) setModal(null);
          else setError(result.error);
        }}
      >
        <label className="field">
          Hazır şablon
          <select
            defaultValue=""
            onChange={(e) => {
              if (e.target.value)
                setForm({ ...PARTY_PRESETS[Number(e.target.value)] });
            }}
          >
            <option value="">Bir şablon seç</option>
            {PARTY_PRESETS.map((p, i) => (
              <option key={p.role} value={i}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Parti adı
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            maxLength={80}
          />
        </label>
        <details className="icon-picker">
          <summary>
            <PartyIcon icon={form.icon} color={form.color} />
            <span>
              İkon seç<small>{form.icon}</small>
            </span>
          </summary>
          <div className="icon-picker-controls">
            <label className="field">
              İkon ara
              <input
                placeholder="Swords, Shield…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="field">
              Kategori
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="All">Tümü</option>
                {Object.keys(ICON_CATEGORIES).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="icon-grid" role="group" aria-label="Parti ikonları">
            {Object.entries(ICON_CATEGORIES)
              .filter(([name]) => category === "All" || name === category)
              .flatMap(([, icons]) => icons)
              .filter((icon) =>
                icon.toLowerCase().includes(search.toLowerCase()),
              )
              .map((icon) => (
                <button
                  type="button"
                  key={icon}
                  aria-label={icon}
                  title={icon}
                  aria-pressed={form.icon === icon}
                  className={form.icon === icon ? "selected" : ""}
                  onClick={() => setForm({ ...form, icon })}
                >
                  <PartyIcon icon={icon} color={form.color} />
                </button>
              ))}
          </div>
        </details>
        <fieldset className="color-picker">
          <legend>Parti rengi</legend>
          <div className="color-swatches">
            {Object.entries(colors).map(([name, color]) => (
              <button
                type="button"
                key={name}
                title={name}
                aria-label={name}
                aria-pressed={form.color.toUpperCase() === color}
                style={{ backgroundColor: color }}
                onClick={() => setForm({ ...form, color })}
              >
                {form.color.toUpperCase() === color && (
                  <Check
                    size={16}
                    color={
                      name === "White" || name === "Yellow"
                        ? "#17191f"
                        : "#ffffff"
                    }
                    aria-hidden="true"
                  />
                )}
              </button>
            ))}
          </div>
          <label className="field hex-input">
            Özel HEX
            <input
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              pattern="#[a-fA-F0-9]{6}"
              required
              maxLength={7}
            />
          </label>
        </fieldset>
        <div className="form-grid">
          <label className="field">
            Görev
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              {PARTY_ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Kapasite
            <input
              type="number"
              required
              min={Math.max(1, count)}
              max={20}
              value={form.capacity}
              onChange={(e) =>
                setForm({ ...form, capacity: Number(e.target.value) })
              }
            />
          </label>
        </div>
        <label className="field">
          Görev açıklaması
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            maxLength={1000}
            rows={2}
          />
        </label>
        <div className="party-preview" aria-label="Canlı parti önizlemesi">
          <PartyIcon
            large
            icon={form.icon}
            color={validColor(form.color) ? form.color : "#d6aa62"}
          />
          <div>
            <h3>{form.name || "Parti adı"}</h3>
            <small>
              {roleLabel(form.role)} · {count}/{form.capacity}
            </small>
            <p>{form.description || "Görev açıklaması burada görünecek."}</p>
          </div>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => setModal(null)}
          >
            Vazgeç
          </button>
          <button type="submit" className="button primary">
            {old ? "Değişiklikleri kaydet" : "Partiyi oluştur"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function CharacterDialog({
  warId,
  playerId,
}: {
  warId: string;
  playerId: string;
}) {
  const { state, run, setModal } = useWorkspace();
  const player = state.players.find((p) => p.id === playerId)!;
  const current = getWar(state, warId).characters[playerId] ?? {
    classId: player.classId,
    spec: player.spec,
  };
  const [selection, setSelection] = useState(
    `${current.classId}:${current.spec}`,
  );
  const [error, setError] = useState("");
  const characters = [
    { classId: player.classId, spec: player.spec },
    ...player.alternatives,
  ];
  return (
    <Dialog
      title={`${player.name} · karakter seçimi`}
      onClose={() => setModal(null)}
    >
      <p className="dialog-description">
        Yalnızca oyuncunun kayıtlı ana ve alternatif karakterleri arasından
        seçim yapabilirsin.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const [classId, spec] = selection.split(":");
          const result = await run(
            (s) => selectCharacter(s, warId, playerId, { classId, spec }),
            "Karakter seçimi güncellendi.",
          );
          if (result.ok) setModal(null);
          else setError(result.error);
        }}
      >
        <fieldset className="character-options">
          <legend className="sr-only">Kayıtlı karakterler</legend>
          {characters.map((c, i) => (
            <label className="character-option" key={`${c.classId}:${c.spec}`}>
              <input
                type="radio"
                name="character"
                value={`${c.classId}:${c.spec}`}
                checked={selection === `${c.classId}:${c.spec}`}
                onChange={(e) => setSelection(e.target.value)}
              />
              <span>
                {getClassByID(c.classId)?.name ?? c.classId}
                <small>
                  {c.spec === "succession" ? "Succession" : "Awakening"} ·{" "}
                  {i === 0 ? "Ana karakter" : "Alternatif"}
                </small>
              </span>
              {i === 0 ? (
                <Shield size={18} aria-hidden="true" />
              ) : (
                <Users size={18} aria-hidden="true" />
              )}
            </label>
          ))}
        </fieldset>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button"
            onClick={() => setModal(null)}
          >
            Vazgeç
          </button>
          <button className="button primary" type="submit">
            Karakteri seç
          </button>
        </div>
      </form>
    </Dialog>
  );
}
