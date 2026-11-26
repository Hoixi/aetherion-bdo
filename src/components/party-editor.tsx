"use client";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { PartyCustomization, PARTY_PRESETS, PARTY_ROLES, roleLabel, validateParty } from "@/lib/party-customization";
import { PartyIcon } from "./party-icon";
import { IconPicker } from "./icon-picker";
import { PartyColorPicker } from "./party-color-picker";
export function PartyEditor({initial, count = 0, onSave, onClose}: {initial: PartyCustomization; count?: number; onSave: (value: PartyCustomization) => Promise<void>; onClose: () => void}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; ref.current?.showModal(); return () => { previous?.focus(); }; }, []);
  const change = <K extends keyof PartyCustomization>(key: K, v: PartyCustomization[K]) => setValue(old => ({...old, [key]: v}));
  return createPortal(<dialog ref={ref} onCancel={e => {e.preventDefault(); if (!busy) onClose();}} aria-labelledby="party-editor-title" className="w-[min(94vw,600px)] max-h-[90vh] overflow-y-auto rounded-xl border border-bdo-border bg-bdo-surface text-bdo-text-primary p-5 backdrop:bg-black/70">
    <form className="space-y-4 text-sm" onSubmit={async e => {e.preventDefault(); const err = validateParty({...value}) || (value.capacity < count ? "Kapasite mevcut üye sayısından az olamaz." : null); if (err) {setError(err); return;} setBusy(true); try {await onSave(value); onClose();} catch(e) {setError(e instanceof Error ? e.message : "Kaydedilemedi.");} finally {setBusy(false);} }}>
      <h2 id="party-editor-title" className="font-semibold text-lg">Parti özelleştirme</h2>
      <label className="block">Hazır şablon<select defaultValue="" onChange={e => {if(e.target.value) setValue({...PARTY_PRESETS[Number(e.target.value)]});}} className="mt-1 w-full bg-bdo-bg border border-bdo-border rounded p-2"><option value="">Şablon seçin</option>{PARTY_PRESETS.map((p,i) => <option value={i} key={p.role}>{p.name}</option>)}</select></label>
      <label className="block">Parti adı<input value={value.name} required maxLength={80} onChange={e => change("name",e.target.value)} className="mt-1 w-full bg-bdo-bg border border-bdo-border rounded p-2" /></label>
      <IconPicker value={value.icon} color={value.color} onChange={v => change("icon", v)} />
      <PartyColorPicker value={value.color} onChange={v => change("color",v)} />
      <div className="grid grid-cols-2 gap-3"><label>Rol<select value={value.role} onChange={e => change("role",e.target.value)} className="mt-1 w-full bg-bdo-bg border border-bdo-border rounded p-2">{PARTY_ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></label><label>Kapasite<input type="number" min={Math.max(1,count)} max={20} value={value.capacity} onChange={e => change("capacity",Number(e.target.value))} className="mt-1 w-full bg-bdo-bg border border-bdo-border rounded p-2" /></label></div>
      <label className="block">Görev açıklaması<textarea value={value.description} maxLength={1000} onChange={e => change("description",e.target.value)} className="mt-1 w-full bg-bdo-bg border border-bdo-border rounded p-2" /></label>
      <div aria-label="Canlı önizleme" className="rounded-xl border border-bdo-border p-3 flex gap-3"><PartyIcon {...value} /><div className="min-w-0"><div className="font-semibold break-words">{value.name || "Parti adı"}</div><div className="text-bdo-text-secondary">{roleLabel(value.role)} · {count}/{value.capacity}</div><p className="text-bdo-text-secondary break-words whitespace-pre-wrap">{value.description}</p></div></div>
      {error && <p role="alert" className="text-red-400">{error}</p>}
      <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={onClose}>Vazgeç</button><button disabled={busy} className="rounded bg-bdo-gold/20 text-bdo-gold px-4 py-2">{busy ? "Kaydediliyor…" : "Kaydet"}</button></div>
    </form>
  </dialog>, document.body);
}
