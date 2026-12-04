"use client";
import { Crown, Pencil, Trash2, Users } from "lucide-react";
import Image from "next/image";
import { characterBanner } from "../lib/class-banners";
import { useWorkspace } from "./workspace-provider";
import {
  editableWar,
  assignPlayer,
  removeParty,
  setLeader,
  type Party,
  type War,
} from "../lib/model";
import { roleLabel } from "../lib/party-options";
import { PartyIcon, PlayerName } from "./ui";
export function PartyCard({
  party,
  war,
  compact = false,
  onInspect,
}: {
  party: Party;
  war: War;
  compact?: boolean;
  onInspect?: (playerId: string) => void;
}) {
  const { state, run, setModal } = useWorkspace();
  const guild = state.guilds.find((g) => g.id === party.guildId);
  const editable = editableWar(state, war);
  const lead = state.players.find(
    (p) => p.id === (party.leaderId ?? party.playerIds[0]),
  );
  const character = lead ? (war.characters[lead.id] ?? lead) : null;
  const backdrop = character
    ? characterBanner(character.classId, character.spec)
    : "/wallpapers/aetherion-04.webp";
  return (
    <article
      className="party-card"
      onDragOver={(e) => {
        if (editable) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!editable) return;
        e.preventDefault();
        const playerId = e.dataTransfer.getData("application/nodebase-player");
        if (playerId)
          void run(
            (s) => assignPlayer(s, war.id, playerId, party.id),
            "Oyuncu ataması güncellendi.",
          );
      }}
    >
      <header className="party-card-heading">
        <Image
          src={backdrop || "/wallpapers/aetherion-04.webp"}
          alt=""
          fill
          className="party-header-art"
          sizes="(max-width:700px) 100vw, 600px"
        />
        <span className="party-header-shade" />
        <PartyIcon icon={party.icon} color={party.color} />
        <div>
          <h3>{party.name}</h3>
          <span>
            {roleLabel(party.role)}
            {guild ? ` · ${guild.tag}` : ""}
          </span>
        </div>
        <span className="party-occupancy">
          {party.playerIds.length}
          <span>/{party.capacity}</span>
        </span>
        {editable && !compact && (
          <button
            className="icon-button small"
            onClick={() =>
              setModal({ type: "party", warId: war.id, partyId: party.id })
            }
            aria-label={`${party.name} partisini düzenle`}
          >
            <Pencil size={15} />
          </button>
        )}
      </header>
      <div className="party-card-members">
        {!party.playerIds.length && (
          <p className="party-empty">
            <Users size={16} aria-hidden="true" />
            Oyuncu atamasını bekliyor
          </p>
        )}
        {party.playerIds.slice(0, compact ? 3 : 20).map((id) => {
          const p = state.players.find((p) => p.id === id);
          if (!p) return null;
          return (
            <div className="party-member" key={id} draggable={editable} onDragStart={(e) => { e.dataTransfer.setData("application/nodebase-player", id); e.dataTransfer.effectAllowed = "move"; }}>
              {onInspect ? (
                <button
                  className="party-member-open"
                  onClick={() => onInspect(p.id)}
                  aria-label={`${p.name} bilgilerini göster`}
                >
                  <PlayerName
                    player={{ ...p, ...war.characters[p.id] }}
                    compact
                  />
                </button>
              ) : (
                <PlayerName
                  player={{ ...p, ...war.characters[p.id] }}
                  compact
                />
              )}
              {party.leaderId === id && (
                <span className="leader-mark" title="Parti lideri">
                  <Crown size={15} aria-hidden="true" />
                  <span className="sr-only">Parti lideri</span>
                </span>
              )}
              {!compact && (
                <span className="muted text-small">
                  {p.ap}/{p.dp}
                </span>
              )}
            </div>
          );
        })}
        {compact && party.playerIds.length > 3 && (
          <span className="party-more">
            +{party.playerIds.length - 3} oyuncu daha
          </span>
        )}
      </div>
      {!compact && (
        <>
          <p className="party-description">
            {party.description || "Henüz görev açıklaması eklenmedi."}
          </p>
          {editable && (
            <div className="party-card-footer">
              <label className="leader-select">
                Lider
                <select
                  aria-label={`${party.name} lideri`}
                  value={party.leaderId ?? ""}
                  onChange={(e) => {
                    run(
                      (s) =>
                        setLeader(s, war.id, party.id, e.target.value || null),
                      "Lider güncellendi.",
                    );
                  }}
                >
                  <option value="">Seçilmedi</option>
                  {party.playerIds.map((id) => (
                    <option value={id} key={id}>
                      {state.players.find((p) => p.id === id)?.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="icon-button small danger-text"
                aria-label={`${party.name} partisini sil`}
                onClick={() =>
                  setModal({
                    type: "confirm",
                    title: "Parti silinsin mi?",
                    description: `${party.name} silinecek. Atanan oyuncular havuza dönecek; karakter seçimleri korunacak.`,
                    confirm: () => {
                      run(
                        (s) => removeParty(s, war.id, party.id),
                        "Parti silindi.",
                      );
                    },
                  })
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
}
