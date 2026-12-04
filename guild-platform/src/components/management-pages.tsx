"use client";
import { hasPermission } from "../lib/permissions";
import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Save, Plus, Trash2, Check, X } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { visibleWars, membership } from "../lib/model";
import {
  modules,
  saveEntry,
  deleteEntry,
  reviewApplication,
  updateGuild,
} from "../lib/operations";
import { formatTime, EmptyState } from "./ui";
import { AnnouncementDiscord } from "./announcement-discord";
export function CalendarPage() {
  const { state, setModal } = useWorkspace();
  const [month, setMonth] = useState("2026-12");
  const wars = visibleWars(state)
    .filter((w) => w.date.startsWith(month))
    .toSorted((a, b) => Date.parse(a.date) - Date.parse(b.date));
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">SAVAŞ TAKVİMİ</div>
          <h1>Ekibinle aynı zamanda.</h1>
          <p>Guild ve ittifakının planlanan savaşları.</p>
        </div>
        {hasPermission(state, "war.manage") && (
          <button
            className="button primary"
            onClick={() => setModal({ type: "war" })}
          >
            <Plus size={16} />
            Savaş planla
          </button>
        )}
      </div>
      <label className="field month-picker">
        Ay seç
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </label>
      <div className="calendar-events">
        {wars.map((w) => (
          <Link href={`/wars/${w.id}`} className="calendar-event" key={w.id}>
            <span className="calendar-date">
              <strong>{new Date(w.date).getDate()}</strong>
              <small>
                {new Date(w.date).toLocaleDateString("tr-TR", {
                  weekday: "long",
                  timeZone: "Europe/Istanbul",
                })}
              </small>
            </span>
            <div>
              <span className="badge">
                {w.allianceId ? "İttifak" : "Guild"} · {w.tier}
              </span>
              <h2>{w.title}</h2>
              <p>
                {formatTime(w.date)} · {w.participantIds.length} katılımcı
              </p>
            </div>
            <CalendarDays size={22} />
          </Link>
        ))}
      </div>
      {!wars.length && (
        <EmptyState
          title="Bu ay henüz bir savaş yok"
          description="Yeni savaş planladığında takvime otomatik eklenir."
        />
      )}
    </>
  );
}
export function AnnouncementsPage() {
  const { state, run } = useWorkspace();
  const [error, setError] = useState("");
  const entries = modules(state).entries.filter(
    (e) => e.guildId === state.activeGuildId && e.kind === "announcement",
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">GUILD DUYURULARI</div>
          <h1>Aynı bilgide buluşun.</h1>
          <p>Savaş hazırlıkları, kurallar ve guild içi duyurular.</p>
        </div>
      </div>
      <div className="settings-grid">
        <div>
          {entries.length ? (
            entries.map((e) => (
              <article className="settings-card announcement-card" key={e.id}>
                <div className="section-heading">
                  <h2>{e.title}</h2>
                  {hasPermission(state, "announcements.manage") && (
                    <button
                      className="icon-button"
                      aria-label={`${e.title} duyurusunu sil`}
                      onClick={() => run((s) => deleteEntry(s, e.id))}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <p className="preserve-lines">{e.body}</p>
                <AnnouncementDiscord entryId={e.id} />
                <small>
                  {new Date(e.createdAt).toLocaleDateString("tr-TR")}
                </small>
              </article>
            ))
          ) : (
            <EmptyState
              title="Henüz duyuru yok"
              description="Yöneticinin paylaştığı duyurular burada görünür."
            />
          )}
        </div>
        {hasPermission(state, "announcements.manage") && (
          <section className="settings-card">
            <h2>Yeni duyuru</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  d = new FormData(form);
                const r = await run(
                  (s) =>
                    saveEntry(s, {
                      kind: "announcement",
                      title: String(d.get("title")),
                      body: String(d.get("body")),
                    }),
                  "Duyuru yayınlandı.",
                );
                if (r.ok) form.reset();
                setError(r.ok ? "" : r.error);
              }}
            >
              <label className="field">
                Başlık
                <input name="title" minLength={3} maxLength={100} required />
              </label>
              <label className="field">
                Duyuru
                <textarea name="body" maxLength={4000} rows={7} required />
              </label>
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              <button className="button primary section-block">
                <Plus size={16} />
                Duyuruyu kaydet
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
export function ApplicationsPage() {
  const { state, run } = useWorkspace();
  const [error, setError] = useState("");
  const entries = modules(state).entries.filter(
    (e) => e.guildId === state.activeGuildId && e.kind === "application",
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OYUNCU BAŞVURULARI</div>
          <h1>Ekibine katılmak isteyenler.</h1>
          <p>
            Başvuru durumu üyelik vermez; kabul sonrasında bir üye daveti
            oluştur.
          </p>
        </div>
      </div>
      {!entries.length && (
        <EmptyState
          title="Henüz başvuru yok"
          description="Yeni oyuncu başvuruları burada listelenecek."
        />
      )}
      {entries.map((e) => (
        <article className="settings-card announcement-card" key={e.id}>
          <div className="section-heading">
            <h2>{e.title}</h2>
            <span className="badge">
              {e.status === "open"
                ? "Bekliyor"
                : e.status === "accepted"
                  ? "Kabul edildi"
                  : "Reddedildi"}
            </span>
          </div>
          <p className="preserve-lines">{e.body}</p>
          {hasPermission(state, "applications.manage") &&
            e.status === "open" && (
              <div className="button-row section-block">
                <button
                  className="button"
                  onClick={() =>
                    run((s) => reviewApplication(s, e.id, "accepted"))
                  }
                >
                  <Check size={16} />
                  Kabul et
                </button>
                <button
                  className="button danger-outline"
                  onClick={() =>
                    run((s) => reviewApplication(s, e.id, "rejected"))
                  }
                >
                  <X size={16} />
                  Reddet
                </button>
              </div>
            )}
        </article>
      ))}
      {!hasPermission(state, "applications.manage") && (
        <form
          className="settings-card section-block"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            const r = await run((s) =>
              saveEntry(s, {
                kind: "application",
                title: String(d.get("title")),
                body: String(d.get("body")),
              }),
            );
            setError(r.ok ? "" : r.error);
          }}
        >
          <h2>Başvuru notu gönder</h2>
          <label className="field">
            Oyuncu adı
            <input name="title" required minLength={3} />
          </label>
          <label className="field">
            Başvuru notun
            <textarea name="body" required />
          </label>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary section-block">Gönder</button>
        </form>
      )}
    </>
  );
}
export function GuildDetailsForm() {
  const { state, run } = useWorkspace();
  const guild = state.guilds.find((g) => g.id === state.activeGuildId)!;
  const [error, setError] = useState("");
  return (
    <form
      className="settings-card section-block"
      onSubmit={async (e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const r = await run(
          (s) =>
            updateGuild(s, {
              name: String(d.get("name")),
              tag: String(d.get("tag")).toUpperCase(),
              description: String(d.get("description")),
              color: String(d.get("color")),
            }),
          "Guild bilgileri kaydedildi.",
        );
        setError(r.ok ? "" : r.error);
      }}
    >
      <h2>Guild kimliği</h2>
      <div className="form-grid">
        <label className="field">
          Guild adı
          <input
            name="name"
            defaultValue={guild.name}
            minLength={3}
            maxLength={40}
            required
          />
        </label>
        <label className="field">
          Etiket
          <input
            name="tag"
            defaultValue={guild.tag}
            minLength={2}
            maxLength={5}
            required
          />
        </label>
      </div>
      <label className="field">
        Açıklama
        <textarea
          name="description"
          defaultValue={guild.description}
          maxLength={500}
        />
      </label>
      <label className="field hex-input">
        Guild rengi
        <input
          name="color"
          defaultValue={guild.color}
          pattern="#[0-9a-fA-F]{6}"
          required
        />
      </label>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button primary section-block"
        disabled={membership(state)?.role !== "owner" || state.scope === "ally"}
      >
        <Save size={16} />
        Bilgileri kaydet
      </button>
    </form>
  );
}
