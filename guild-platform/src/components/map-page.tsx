"use client";
import { hasPermission } from "../lib/permissions";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { MapPin, Plus, Trash2, LocateFixed, Route, Shield } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { addMapPoint, removeMapPoint, selectedGuildIds } from "../lib/model";
const EdaniaMap = dynamic(() => import("./edania-map"), {
  ssr: false,
  loading: () => (
    <div className="map-loading" role="status">
      Edania haritası yükleniyor…
    </div>
  ),
});
const WorldMap = dynamic(() => import("./war-world-map"), { ssr: false, loading: () => <div className="map-loading" role="status">Savaş haritası yükleniyor…</div> });
export function TacticalMap() {
  const { state, run } = useWorkspace();
  const [selected, setSelected] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [route, setRoute] = useState(false);
  const [label, setLabel] = useState("Toplanma noktası");
  const [coordinates, setCoordinates] = useState({ nx: 0.805, ny: 0.36 });
  const [error, setError] = useState("");
  const [mapKey, setMapKey] = useState(0);
  const [mapMode, setMapMode] = useState<"world" | "edania">("world");
  const ids = selectedGuildIds(state);
  const points = state.mapPoints.filter((p) => ids.includes(p.guildId) && (p.space ?? "edania") === mapMode);
  const legacyPoints = state.mapPoints.some((p) => ids.includes(p.guildId) && p.space !== "world");
  const ActiveMap = mapMode === "world" ? WorldMap : EdaniaMap;
  const markers = useMemo(
    () =>
      points.map((p, i) => ({
        id: p.id,
        nx: p.nx,
        ny: p.ny,
        color: state.guilds.find((g) => g.id === p.guildId)?.color ?? "#d6aa62",
        label: p.label,
        order: route ? i + 1 : undefined,
      })),
    [points, state.guilds, route],
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SAHA & TAKTİK</div>
          <h1>Planını haritaya taşı.</h1>
          <p>
            Dünya haritasında mevziler, kuşatma kaleleri ve guild noktaları.
          </p>
        </div>
        <div className="button-row">
          {legacyPoints && <button className="button" onClick={() => { setMapMode((v) => v === "world" ? "edania" : "world"); setSelected(null); setAdding(false); }}>{mapMode === "world" ? "Eski Edania noktaları" : "Savaş haritasına dön"}</button>}
          <button className="button" onClick={() => setMapKey((v) => v + 1)}>
            <LocateFixed size={17} aria-hidden="true" />
            Bölgeye dön
          </button>
          {hasPermission(state, "map.manage") && (
            <button
              className={`button${adding ? " active" : " primary"}`}
              aria-pressed={adding}
              onClick={() => setAdding((v) => !v)}
            >
              <Plus size={17} aria-hidden="true" />
              {adding ? "Nokta eklemeyi kapat" : "Nokta ekle"}
            </button>
          )}
        </div>
      </div>
      <div className="map-layout">
        <section className="map-stage" aria-label="Etkileşimli savaş haritası">
          <ActiveMap
            key={mapKey}
            className="live-map"
            markers={markers}
            selectedId={selected}
            onMarkerClick={setSelected}
            route={route ? points : undefined}
            onMapClick={
              adding ? (nx, ny) => setCoordinates({ nx, ny }) : undefined
            }
          />
          <span className="map-stage-label">
            <MapPin size={14} aria-hidden="true" />
            {mapMode === "world" ? "SAVAŞ HARİTASI" : "EDANIA · ESKİ NOKTALAR"}
          </span>
        </section>
        <aside className="map-side">
          <div className="section-heading">
            <h2>Guild noktaları</h2>
            <span className="badge">{points.length}</span>
          </div>
          {!points.length && (
            <p className="muted">
              Henüz kaydedilmiş nokta yok. Haritaya tıklayarak veya koordinat
              girerek bir nokta ekleyebilirsin.
            </p>
          )}
          {points.map((p) => (
            <div
              className={`map-point${selected === p.id ? " selected" : ""}`}
              key={p.id}
            >
              <button onClick={() => setSelected(p.id)}>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {p.label}
                  <small>
                    {state.guilds.find((g) => g.id === p.guildId)?.tag} ·{" "}
                    {p.nx.toFixed(4)}, {p.ny.toFixed(4)}
                  </small>
                </span>
              </button>
              {hasPermission(state, "map.manage") &&
                p.guildId === state.activeGuildId && (
                  <button
                    className="icon-button small danger-text"
                    aria-label={`${p.label} noktasını sil`}
                    onClick={() =>
                      run(
                        (s) => removeMapPoint(s, p.id),
                        "Harita noktası silindi.",
                      )
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                )}
            </div>
          ))}
          <label className="check-field">
            <input
              type="checkbox"
              checked={route}
              onChange={(e) => setRoute(e.target.checked)}
              disabled={points.length < 2}
            />
            <span>
              <Route size={15} aria-hidden="true" />
              Noktalar arası rota göster
            </span>
          </label>
          {adding && (
            <form
              className="point-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const result = await run(
                  (s) => addMapPoint(s, { label, ...coordinates, space: mapMode }),
                  "Harita noktası kaydedildi.",
                );
                if (result.ok) {
                  setAdding(false);
                  setError("");
                } else setError(result.error);
              }}
            >
              <h3>Yeni harita noktası</h3>
              <label className="field">
                Nokta adı
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  minLength={2}
                  maxLength={60}
                />
              </label>
              <div className="form-grid">
                <label className="field">
                  X (0–1)
                  <input
                    aria-label="Nokta X koordinatı"
                    type="number"
                    min={0}
                    max={1}
                    step="0.00001"
                    value={coordinates.nx}
                    onChange={(e) =>
                      setCoordinates((v) => ({
                        ...v,
                        nx: Number(e.target.value),
                      }))
                    }
                  />
                </label>
                <label className="field">
                  Y (0–1)
                  <input
                    aria-label="Nokta Y koordinatı"
                    type="number"
                    min={0}
                    max={1}
                    step="0.00001"
                    value={coordinates.ny}
                    onChange={(e) =>
                      setCoordinates((v) => ({
                        ...v,
                        ny: Number(e.target.value),
                      }))
                    }
                  />
                </label>
              </div>
              <p className="field-hint">
                Haritaya tıklamak koordinatları doldurur. Klavyeyle de değer
                girebilirsin.
              </p>
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              <button className="button primary full" type="submit">
                Noktayı kaydet
              </button>
            </form>
          )}
          {!hasPermission(state, "map.manage") && (
            <p className="field-hint">
              <Shield size={14} aria-hidden="true" />
              Müttefik noktaları salt okunur görünür.
            </p>
          )}
        </aside>
      </div>
      <p className="field-hint map-credit">
        {mapMode === "world" ? "Önceki savaş haritasının oyun karoları ve mevzi/kale konumları." : "Önceki Edania haritasında kayıtlı noktalar."} Black Desert © Pearl Abyss.
      </p>
    </>
  );
}
