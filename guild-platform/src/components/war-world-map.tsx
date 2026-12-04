"use client";
import { useEffect, useMemo, useState } from "react";
import DunyaHaritasi from "./dunya-haritasi";
import type { EdaniaMarker } from "./edania-map";
import { type HaritaNode } from "../lib/bdo-harita";
import { normalizedWorld, worldNormalized } from "../lib/world-map";
import nodes from "../data/harita/nodlar.json";
import forts from "../data/harita/oyun-kale.json";
const castles = new Map(forts.nokta.filter((f) => f.nodeKey !== null).map((f) => [f.nodeKey, f]));
const allNodes: HaritaNode[] = (nodes.nodlar as HaritaNode[]).map((n) => {
  const fort = castles.get(n.key);
  return fort ? { ...n, kaleX: fort.x, kaleZ: fort.z, kaleKaynak: "oyun", kaleUzak: Math.round(Math.hypot(fort.x - n.x, fort.z - n.z) / 100) } : n;
});
export default function WarWorldMap({ markers, route, onMarkerClick, onMapClick, selectedId, className }: {
  markers: EdaniaMarker[]; route?: { nx: number; ny: number }[];
  onMarkerClick?: (id: number) => void; onMapClick?: (nx: number, ny: number) => void;
  selectedId?: number | null; className?: string;
}) {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState("all");
  const [selected, setSelected] = useState<HaritaNode | null>(null);
  const [focus, setFocus] = useState<{ x: number; z: number; zoom: number } | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [error, setError] = useState(false);
  const filtered = useMemo(() => allNodes.filter((n) => (!query || `${n.ad} ${n.adEn}`.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))) && (tier === "all" || (tier === "active" ? n.aktif : tier === "castle" ? n.kale : n.acikTier === Number(tier)))), [query, tier]);
  const pins = useMemo(() => markers.map((m) => ({ id: String(m.id), ...normalizedWorld(m.nx, m.ny), renk: m.color, etiket: `${m.order ? m.order + '. ' : ''}${m.label}`, onTik: () => { const p = normalizedWorld(m.nx, m.ny); setFocus({ ...p, zoom: 7 }); setFocusKey((v) => v + 1); onMarkerClick?.(m.id); } })), [markers, onMarkerClick]);
  const path = useMemo(() => route?.map((p) => normalizedWorld(p.nx, p.ny)), [route]);
  useEffect(() => {
    const marker = markers.find((m) => m.id === selectedId);
    if (marker) { setFocus({ ...normalizedWorld(marker.nx, marker.ny), zoom: 7 }); setFocusKey((v) => v + 1); }
  }, [selectedId, markers]);
  function selectNode(n: HaritaNode) { setSelected(n); setFocus({ x: n.kaleX ?? n.x, z: n.kaleZ ?? n.z, zoom: 7 }); setFocusKey((v) => v + 1); }
  return <>
    <DunyaHaritasi className={className} nodlar={filtered} seciliKey={selected?.key} onNode={selectNode}
      isaretler={pins} rota={path} odak={focus} odakKey={`${focusKey}:${selectedId ?? ''}`} onKaroHata={() => setError(true)}
      onNokta={onMapClick ? (x, z) => { const p = worldNormalized(x, z); if (p.nx >= 0 && p.nx <= 1 && p.ny >= 0 && p.ny <= 1) onMapClick(p.nx, p.ny); } : undefined} />
    <div className="world-map-controls">
      <label className="sr-only" htmlFor="world-node-search">Mevzi veya şehir ara</label>
      <input id="world-node-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Mevzi veya şehir ara…" />
      <select aria-label="Harita katmanı" value={tier} onChange={(e) => setTier(e.target.value)}>
        <option value="all">Tüm mevziler</option><option value="active">Savaş açık</option><option value="1">T1 gecesi</option><option value="2">T2 gecesi</option><option value="castle">Kuşatma kaleleri</option>
      </select>
      {query && <div className="world-node-results">{filtered.slice(0, 20).map((n) => <button key={n.key} onClick={() => selectNode(n)}>{n.ad}<small>{n.kale ? 'Kale' : n.tur === 'sehir' ? 'Şehir' : `T${n.tier}`}</small></button>)}{!filtered.length && <p>Mevzi bulunamadı.</p>}</div>}
    </div>
    {selected && <div className="world-node-detail"><strong>{selected.ad}</strong><span>{selected.bolge} · {selected.kale ? 'Kuşatma kalesi' : `T${selected.tier}`}</span><button className="button" onClick={() => selectNode(selected)}>Kaleye odaklan</button></div>}
    {error && <p className="world-map-error" role="alert">Harita karolarına ulaşılamıyor. Yeniden yüklemeyi dene.</p>}
  </>;
}
