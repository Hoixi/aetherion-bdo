"use client";

import Link from "next/link";
import { BrandMark } from "./brand-mark";

import { usePathname } from "next/navigation";

import { useEffect, useState, type ReactNode } from "react";

import {
  Swords,
  LayoutDashboard,
  ChartNoAxesCombined,
  Settings2,
  ChevronDown,
  Sun,
  Moon,
  Shield,
  Network,
  Pencil,
  Plus,
  KeyRound,
  Menu,
  X,
  LockKeyhole,
  CalendarDays, MapPin, Flame, UserRound, Users, ShieldCheck, MessageSquare,
  Megaphone, ClipboardList, FileChartColumn, type LucideIcon,
} from "lucide-react";

import { useWorkspace } from "./workspace-provider";

import {
  allianceOf,
  myGuild,
  membership,
  setScope,
  switchGuild,
} from "../lib/model";

import { GuildEmblem } from "./ui";

import { OnboardingPage } from "./access-pages";

import { signOut } from "next-auth/react";

import { PlatformDialogs } from "./platform-dialogs";

const navigation = [
  {
    label: "Sava\u015f",
    icon: Swords,
    links: [
      ["Sava\u015flar", "/wars"],
      ["Takvim", "/calendar"],
      ["Taktik haritas\u0131", "/map"],
    ],
  },
  {
    label: "\u0130statistik",
    icon: ChartNoAxesCombined,
    links: [
      ["Hasar raporlar\u0131", "/reports"],
      ["Performans ve kat\u0131l\u0131m", "/analytics"],
    ],
  },
  {
    label: "Karakterler",
    icon: Shield,
    links: [
      ["Karakterim", "/profile"],
      ["Guild \u00fcyeleri", "/members"],
    ],
  },
  {
    label: "Y\u00f6netim",
    icon: Settings2,
    links: [
      ["Guild ve ittifak", "/settings"],
      ["Roller ve yetkiler", "/roles"],
      ["Discord ba\u011flant\u0131s\u0131", "/integrations"],
      ["Duyurular", "/announcements"],
      ["Ba\u015fvurular", "/applications"],
    ],
  },
];
const navigationIcons: Record<string, LucideIcon> = {
  "/wars": Swords, "/calendar": CalendarDays, "/map": MapPin,
  "/reports": Flame, "/analytics": FileChartColumn, "/profile": UserRound,
  "/members": Users, "/settings": Network, "/roles": ShieldCheck,
  "/integrations": MessageSquare, "/announcements": Megaphone, "/applications": ClipboardList,
};
export function PlatformShell({ children }: { children: ReactNode }) {
  const {
    state,
    ready,
    run,
    setModal,
    notice,
    theme,
    toggleTheme,
    live,
    busy,
    loadError,
    reload,
  } = useWorkspace();

  const pathname = usePathname();

  const [mobile, setMobile] = useState(false);

  const guild = myGuild(state),
    alliance = allianceOf(state);

  const allies = state.guilds.filter(
    (g) => alliance?.guildIds.includes(g.id) && g.id !== guild?.id,
  );

  const mine = state.guilds.filter((g) =>
    state.memberships.some(
      (m) => m.guildId === g.id && m.userId === state.actorId,
    ),
  );

  useEffect(() => {
    setMobile(false);

    document

      .querySelectorAll<HTMLDetailsElement>("details.nav-menu[open]")

      .forEach((el) => (el.open = false));
  }, [pathname]);

  if (["/login", "/privacy"].includes(pathname)) return <>{children}</>;

  if (loadError)
    return (
      <div className="empty-state">
        <h1>Çalışma alanı açılamadı.</h1>
        <p>{loadError}</p>
        <button className="button" onClick={reload}>
          Tekrar dene
        </button>
        <Link className="button" href="/login">
          Girişe dön
        </Link>
      </div>
    );

  if (ready && (!guild || pathname === "/onboarding"))
    return <OnboardingPage />;

  if (!guild)
    return <div className="workspace-loading">Çalışma alanı hazırlanıyor…</div>;

  return (
    <>
      {busy && (
        <div className="saving-indicator" role="status">
          Kaydediliyor…
        </div>
      )}

      <a href="#main-content" className="skip-link">
        İçeriğe geç
      </a>

      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand" aria-label="Zeta ana sayfa">
            <BrandMark />

            <span>
              Zeta<small>GUILD OPERATIONS</small>
            </span>
          </Link>

          <nav
            className={`primary-nav${mobile ? " is-mobile-open" : ""}`}

            aria-label="Ana menü"
          >
            <Link className="nav-panel-link" href="/" aria-current={pathname === "/" ? "page" : undefined}><LayoutDashboard size={15} aria-hidden="true" />Panel</Link>
            {navigation.map(({ label, icon: Icon, links }) => (
              <details
                className="nav-menu"

                key={label}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse" || !matchMedia("(hover: hover)").matches) return;
                  document.querySelectorAll<HTMLDetailsElement>("details.nav-menu[open]").forEach((menu) => { if (menu !== e.currentTarget) menu.open = false; });
                  e.currentTarget.open = true;
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === "mouse" && !e.currentTarget.contains(document.activeElement)) e.currentTarget.open = false;
                }}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(":hover")) e.currentTarget.open = false; }}

                onKeyDown={(e) => {
                  if (e.key === "Escape") e.currentTarget.open = false;
                }}
              >
                <summary>
                  <Icon size={15} aria-hidden="true" />

                  {label}

                  <ChevronDown size={12} aria-hidden="true" />
                </summary>

                <div className="nav-popover">
                  {links.map(([title, href]) => {
                    const LinkIcon = navigationIcons[href] ?? Shield;
                    return (
                    <Link
                      href={href}

                      key={href}

                      aria-current={pathname === href ? "page" : undefined}
                    >
                      <LinkIcon size={16} aria-hidden="true" />{title}
                    </Link>
                  ); })}
                </div>
              </details>
            ))}
          </nav>

          <div className="header-actions">
            <Link className="login-shortcut" href="/login">
              {live ? "Hesap" : "Giriş"}
            </Link>
            {live && (
              <button
                className="icon-button"
                aria-label="Çıkış yap"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <X size={16} />
              </button>
            )}

            <Link className="header-service companion" href="/integrations">
              <Network size={16} aria-hidden="true" />
              <span>Discord</span>
            </Link>
            <button
              className="icon-button theme-toggle"

              onClick={toggleTheme}

              aria-label={
                theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"
              }
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <Link
              className="user-avatar"

              href="/profile"

              aria-label="Karakter profilim"
            >
              {live ? "U" : "F"}
            </Link>

            <button
              className="icon-button mobile-menu-button"

              aria-label={mobile ? "Menüyü kapat" : "Menüyü aç"}

              aria-expanded={mobile}

              onClick={() => setMobile((v) => !v)}
            >
              {mobile ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>

      <div className="workspace-bar">
        <div className="workspace-inner">
          <div className="workspace-switcher">
            <label className="sr-only" htmlFor="my-guild">
              Kendi guild alanım
            </label>

            <GuildEmblem tag={guild.tag} color={guild.color} />

            <div>
              <small>GUILD ALANIM</small>

              <div className="select-with-chevron">
                <select
                  id="my-guild"

                  value={guild.id}

                  onChange={(e) => run((s) => switchGuild(s, e.target.value))}
                >
                  {mine.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} · {g.region}
                    </option>
                  ))}
                </select>

                <ChevronDown size={13} aria-hidden="true" />
              </div>
            </div>
          </div>

          <span className="workspace-divider" />

          <div
            className="scope-controls"

            role="group"

            aria-label="Guild görünümü"
          >
            <button
              aria-pressed={state.scope === "mine"}

              className={state.scope === "mine" ? "active" : ""}

              onClick={() => run((s) => setScope(s, "mine"))}
            >
              <Shield size={15} aria-hidden="true" />
              Guild’im
            </button>

            <button
              disabled={!alliance}

              aria-pressed={state.scope === "ally"}

              className={state.scope === "ally" ? "active" : ""}

              onClick={() => run((s) => setScope(s, "ally"))}
            >
              <Shield size={15} aria-hidden="true" />

              {allies[0]?.name || "Müttefik"}
            </button>

            <button
              disabled={!alliance}

              aria-pressed={state.scope === "alliance"}

              className={state.scope === "alliance" ? "active" : ""}

              onClick={() => run((s) => setScope(s, "alliance"))}
            >
              <Network size={15} aria-hidden="true" />
              İttifak
            </button>
          </div>

          <div className="alliance-name">
            <Network size={15} aria-hidden="true" />

            <span>{alliance?.name || "Henüz ittifak yok"}</span>

            <button
              className="icon-button small"

              onClick={() => setModal({ type: "alliance" })}

              aria-label={alliance ? "İttifak adını düzenle" : "İttifak kur"}
            >
              {alliance ? <Pencil size={13} /> : <Plus size={15} />}
            </button>
          </div>

          <button
            className="button subtle create-guild"

            onClick={() => setModal({ type: "guild" })}
          >
            <KeyRound size={15} aria-hidden="true" />

            <span>Guild ekle</span>
          </button>
        </div>
      </div>

      <div className="demo-strip">
        <span className="demo-label">
          {live ? "GUILD ALANI" : "YEREL DEMO"}
        </span>

        <span>
          Örnek veriler · değişiklikler yalnızca bu tarayıcıda saklanır.
        </span>

        <Link href="/settings#data">Veri yönetimi</Link>
      </div>

      <main id="main-content" className="main-content">
        {ready ? (
          children
        ) : (
          <div className="workspace-loading" role="status">
            <span className="loading-mark" />
            Çalışma alanı hazırlanıyor…
          </div>
        )}
      </main>

      <footer className="site-footer">
        <span>
          <LockKeyhole size={13} aria-hidden="true" />
          {guild.name} ·{" "}
          {membership(state)?.role === "owner" ? "Guild sahibi" : "Üye"}
          {state.scope === "ally" ? " · Müttefik görünümü salt okunur" : ""}
        </span>

        <span>
          Black Desert görselleri © Pearl Abyss{" "}
          <span className="footer-separator">/</span> Zeta — gelişen
          platform tabanı
        </span>
      </footer>

      <div
        className={`toast${notice?.error ? " toast-error" : ""}`}

        role={notice?.error ? "alert" : "status"}

        aria-live="polite"

        aria-atomic="true"

        hidden={!notice}
      >
        {notice?.message}
      </div>

      <PlatformDialogs />
    </>
  );
}
