"use client";
import { useState } from "react";
import { ICON_CATEGORIES } from "@/lib/party-customization";
import { PartyIcon } from "./party-icon";
export function IconPicker({value, color, onChange}: {value: string; color: string; onChange: (value: string) => void}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  return <details className="rounded-lg border border-bdo-border p-2">
    <summary className="cursor-pointer flex items-center gap-2"><PartyIcon icon={value} color={color} /> İkon: {value}</summary>
    <div className="mt-2 space-y-2">
      <input aria-label="İkon ara" placeholder="İkon ara…" value={search} onChange={e => setSearch(e.target.value)} className="w-full rounded bg-bdo-bg border border-bdo-border p-2" />
      <select aria-label="İkon kategorisi" value={category} onChange={e => setCategory(e.target.value)} className="w-full bg-bdo-bg border border-bdo-border rounded p-2"><option value="All">Tüm kategoriler</option>{Object.keys(ICON_CATEGORIES).map(c => <option key={c}>{c}</option>)}</select>
      <div onKeyDown={e => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
        const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (index < 0) return;
        e.preventDefault();
        const columns = getComputedStyle(e.currentTarget).gridTemplateColumns.split(" ").length;
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : Math.max(0, Math.min(buttons.length - 1, index + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" ? -columns : columns)));
        buttons[next]?.focus();
      }} className="grid grid-cols-4 sm:grid-cols-6 gap-1 max-h-48 overflow-y-auto" role="group" aria-label="İkonlar">
        {Object.entries(ICON_CATEGORIES).filter(([c]) => category === "All" || c === category).flatMap(([,icons]) => icons).filter(i => i.toLowerCase().includes(search.toLowerCase())).map(i => <button type="button" key={i} title={i} aria-label={i} aria-pressed={value === i} onClick={() => onChange(i)} className={`rounded-lg p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-bdo-gold transition-colors hover:bg-white/10 ${value === i ? "ring-2 ring-bdo-gold" : ""}`}><PartyIcon icon={i} color={color} /></button>)}
      </div>
    </div>
  </details>;
}
