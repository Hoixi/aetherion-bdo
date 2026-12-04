"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DomainError,
  isWorkspace,
  allianceOf,
  type Workspace,
} from "../lib/model";

import { commandOf, captureCommand } from "../lib/command";

import { usePathname } from "next/navigation";

import { seedWorkspace } from "../lib/seed";

export type ModalState =
  | { type: "guild" }
  | { type: "alliance" }
  | { type: "war" }
  | { type: "party"; warId: string; partyId?: string }
  | { type: "character"; warId: string; playerId: string }
  | { type: "confirm"; title: string; description: string; confirm: () => void }
  | null;

type Result = { ok: true } | { ok: false; error: string };

type Context = {
  state: Workspace;

  ready: boolean;

  run: (
    command: (s: Workspace) => Workspace,
    message?: string,
  ) => Promise<Result>;

  modal: ModalState;

  setModal: (modal: ModalState) => void;

  notice: { message: string; error: boolean } | null;

  theme: "dark" | "light";

  toggleTheme: () => void;

  reset: () => void;

  live: boolean;

  busy: boolean;

  loadError: string;

  reload: () => void;
};

const WorkspaceContext = createContext<Context | null>(null);

const STORAGE_KEY = "nodebase.workspace.v1";

export function WorkspaceProvider({
  children,
  initialLive = false,
}: {
  children: ReactNode;
  initialLive?: boolean;
}) {
  const pathname = usePathname();

  const [live, setLive] = useState(initialLive);
  const modeRef = useRef(initialLive);

  const [busy, setBusy] = useState(false);

  const busyRef = useRef(false);

  const [loadError, setLoadError] = useState("");

  const [loadVersion, setLoadVersion] = useState(0);

  const [state, setState] = useState<Workspace>(() =>
    initialLive
      ? {
          schemaVersion: 1,
          revision: 0,
          actorId: "",
          activeGuildId: "",
          scope: "mine",
          guilds: [],
          memberships: [],
          alliances: [],
          players: [],
          wars: [],
          reports: [],
          platformCodeUses: 0,
          audit: [],
          mapPoints: [],
        }
      : seedWorkspace(),
  );

  const stateRef = useRef(state);
  const defaultApplied = useRef(false);

  const [ready, setReady] = useState(false);

  const [modal, setModal] = useState<ModalState>(null);

  const [notice, setNotice] = useState<Context["notice"]>(null);

  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    let stopped = false;

    async function load() {
      try {
        const status = await fetch("/api/platform/status").then((r) =>
          r.json(),
        );
        if (stopped) return;
        setLive(status.mode === "live");
        modeRef.current = status.mode === "live";

        if (status.mode === "live") {
          if (pathname === "/login") {
            setReady(true);
            return;
          }

          const guild = sessionStorage.getItem("nodebase.activeGuild") || "";

          const query = new URLSearchParams();
          if (guild) query.set("guild", guild);
          if (
            stateRef.current.activeGuildId &&
            (!guild || guild === stateRef.current.activeGuildId)
          )
            query.set("scope", stateRef.current.scope);
          const response = await fetch(
            "/api/workspace" + (query.size ? "?" + query.toString() : ""),
          );

          const data = await response.json();
          if (!response.ok)
            throw new Error(data.error || "Çalışma alanı yüklenemedi.");

          if (stopped) return;
          stateRef.current = data;
          setState(data);
          setReady(true);
          return;
        }

        const raw = localStorage.getItem(STORAGE_KEY);

        if (raw) {
          const parsed = JSON.parse(raw);

          if (isWorkspace(parsed)) {
            if (parsed.actorId === "demo-furkan") {
              const demoGuild = parsed.guilds.find((g) => g.id === "nova" && g.name === "Nova" && g.tag === "NVA");
              if (demoGuild) { demoGuild.name = "Zeta"; demoGuild.tag = "ZETA"; }
            }
            if (!defaultApplied.current) {
              parsed.scope = allianceOf(parsed) ? "alliance" : "mine";
              defaultApplied.current = true;
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
              } catch {
                /* The initial view still works for this session. */
              }
            }
            if (
              parsed.actorId === "demo-furkan" &&
              !Array.isArray(parsed.reports)
            ) {
              const fixture = seedWorkspace();
              parsed.reports = fixture.reports;
              parsed.wars.push(
                ...fixture.wars.filter(
                  (w) =>
                    w.id.startsWith("example-war-") &&
                    !parsed.wars.some((old) => old.id === w.id),
                ),
              );
            }

            setState(parsed);

            stateRef.current = parsed;
          } else
            setNotice({
              message:
                "Kayıtlı demo verisi uyumsuz. Örnek çalışma alanı açıldı.",

              error: true,
            });
        }

        const t = localStorage.getItem("nodebase.theme");

        if (t === "light") setTheme(t);
      } catch (error) {
        if (!stopped) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Çalışma alanı yüklenemedi.",
          );
          setReady(true);
        }
        return;
      }

      if (!stopped) {
        defaultApplied.current = true;
        setReady(true);
      }
    }

    setLoadError("");
    load();

    const sync = (event: StorageEvent) => {
      if (modeRef.current) return;
      if (event.key !== STORAGE_KEY || !event.newValue) return;

      try {
        const next = JSON.parse(event.newValue);

        if (isWorkspace(next) && next.revision > stateRef.current.revision) {
          stateRef.current = next;

          setState(next);
        }
      } catch {
        /* Ignore incomplete writes from another tab. */
      }
    };

    window.addEventListener("storage", sync);

    return () => {
      stopped = true;
      window.removeEventListener("storage", sync);
    };
  }, [loadVersion, pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => setNotice(null), 5500);

    return () => clearTimeout(timer);
  }, [notice]);

  async function run(
    command: (s: Workspace) => Workspace,
    message?: string,
  ): Promise<Result> {
    if (busyRef.current)
      return { ok: false, error: "Önceki işlem tamamlanıyor." };

    try {
      let next = live
        ? captureCommand(() => command(stateRef.current))
        : command(stateRef.current);

      if (live) {
        const cmd = commandOf(next);
        if (!cmd)
          throw new DomainError(
            "UNSUPPORTED",
            "Bu işlem canlı modda desteklenmiyor.",
          );
        busyRef.current = true;
        setBusy(true);

        const response = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guild: stateRef.current.activeGuildId || undefined,
            scope: stateRef.current.scope,
            ...cmd,
          }),
        });
        const data = await response.json();
        if (!response.ok)
          throw new DomainError("SERVER", data.error || "İşlem tamamlanamadı.");
        next = data;
        sessionStorage.setItem("nodebase.activeGuild", next.activeGuildId);
      }

      stateRef.current = next;

      setState(next);

      try {
        if (!live) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));

        if (message) setNotice({ message, error: false });
      } catch {
        setNotice({
          message:
            "Tarayıcı depolaması dolu veya kapalı; değişiklik bu oturumda geçerli.",

          error: true,
        });
      }

      return { ok: true };
    } catch (e) {
      const message =
        e instanceof DomainError ? e.message : "İşlem tamamlanamadı.";

      setNotice({ message, error: true });

      return { ok: false, error: message };
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function reset() {
    const next = seedWorkspace();

    next.revision = stateRef.current.revision + 1;

    run(() => next, "Demo çalışma alanı sıfırlandı.");
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";

    setTheme(next);

    try {
      localStorage.setItem("nodebase.theme", next);
    } catch {
      /* Theme still works for this session. */
    }
  }

  return (
    <WorkspaceContext.Provider
      value={{
        state,

        ready,

        run,

        modal,

        setModal,

        notice,

        theme,

        toggleTheme,

        reset,
        live,
        busy,
        loadError,
        reload: () => setLoadVersion((v) => v + 1),
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);

  if (!value) throw new Error("WorkspaceProvider required");

  return value;
}
