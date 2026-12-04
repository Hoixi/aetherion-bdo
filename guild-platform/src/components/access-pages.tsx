"use client";
import { LoginWallpapers } from "./login-wallpapers";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { useEffect, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import {
  Shield,
  ArrowRight,
  KeyRound,
  Network,
  Users,
  LoaderCircle,
  LogOut,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { PlatformDialogs } from "./platform-dialogs";
export function LoginPage() {
  const [status, setStatus] = useState<{
      mode: string;
      authReady: boolean;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/platform/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setError("Bağlantı durumu okunamadı."));
    if (new URLSearchParams(location.search).has("error"))
      setError("Discord girişi tamamlanamadı. Yeniden deneyebilirsin.");
  }, []);
  return (
    <div className="access-page">
      <section className="access-story">
        <LoginWallpapers />
        <div className="access-shade" />
        <Link className="brand" href="/">
          <BrandMark />
          <span>
            Zeta<small>GUILD OPERATIONS</small>
          </span>
        </Link>
        <div className="access-story-copy">
          <div className="eyebrow">AYNI CEPHE. YENİ BİR BAŞLANGIÇ.</div>
          <h1>
            Guild’in değişebilir.
            <br />
            Birlikte kurduğun düzen kalır.
          </h1>
          <p>
            Kadronu hazırla, ittifakını birleştir ve savaş alanında aynı hedefe
            ilerle.
          </p>
          <div className="access-features">
            <span>
              <Shield size={17} /> Sana ait guild alanı
            </span>
            <span>
              <Network size={17} /> Birlikte yönetilen ittifak
            </span>
            <span>
              <Users size={17} /> Tek yerde tüm kadro
            </span>
          </div>
        </div>
        <small className="access-credit">Black Desert © Pearl Abyss</small>
      </section>
      <section className="access-form">
        <div>
          <span className="badge">GUILD OPERATIONS PLATFORM</span>
          <h2>Yeniden hoş geldin.</h2>
          <p>
            Discord hesabınla giriş yap.
            <br />
            Guild’in ve ittifakın seni bekliyor.
          </p>
          <button
            className="button discord-button"
            disabled={busy || !status?.authReady || status.mode !== "live"}
            onClick={async () => {
              setBusy(true);
              try {
                await signIn("discord", { callbackUrl: "/" });
              } catch {
                setBusy(false);
                setError("Discord bağlantısı açılamadı.");
              }
            }}
          >
            {busy ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <Users size={19} />
            )}
            Discord ile devam et
            <ArrowRight size={18} />
          </button>
          {status && !status.authReady && (
            <p className="access-note">
              Yeni Discord uygulaması henüz bağlanmadı. Bot ayarlandığında bu
              giriş aktif olacak.
            </p>
          )}
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <div className="access-divider">
            <span>Guild’in için yeni bir alan mı?</span>
          </div>
          <div className="access-code-note">
            <KeyRound size={20} />
            <div>
              <strong>Erişim kodun yanında olsun.</strong>
              <p>
                Giriş yaptıktan sonra yeni guild açabilir veya üye davetiyle
                mevcut guild’ine katılabilirsin.
              </p>
            </div>
          </div>
          {status?.mode === "demo" && (
            <Link href="/" className="button full subtle">
              Örnek çalışma alanını keşfet
              <ArrowRight size={16} />
            </Link>
          )}
          <p className="access-legal">
            Şifre saklamayız. Discord kimliğin, guild üyeliğinin yerine geçmez;
            her çalışma alanının erişimi ayrı doğrulanır.
          </p>
        </div>
        <footer>
          <span>Zeta · Birlikte daha güçlü.</span>
          <Link href="/privacy">Gizlilik & veri</Link>
        </footer>
      </section>
    </div>
  );
}
export function OnboardingPage() {
  const { live, setModal } = useWorkspace();
  const [tab, setTab] = useState<"create" | "join">("create"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="onboarding-page">
      <Link href="/login" className="brand">
        <BrandMark /> Zeta
      </Link>
      <div className="onboarding-intro">
        <span className="eyebrow">YENİ BİR BAŞLANGIÇ</span>
        <h1>Guild’in için bir yer aç.</h1>
        <p>Mevcut üyelerini taşı veya ekibinin davetine katıl.</p>
      </div>
      <div className="onboarding-card">
        <div className="filter-tabs">
          <button
            className={tab === "create" ? "active" : ""}
            onClick={() => setTab("create")}
          >
            <Shield size={16} />
            Guild oluştur
          </button>
          <button
            className={tab === "join" ? "active" : ""}
            onClick={() => setTab("join")}
          >
            <Users size={16} />
            Guild’e katıl
          </button>
        </div>
        {tab === "create" ? (
          <>
            <span className="onboarding-symbol">
              <KeyRound size={30} />
            </span>
            <h2>Kendi komuta merkezin.</h2>
            <p>
              Platform erişim kodunla guild alanını aç. Üyelerini davet et,
              ittifakını adlandır ve ilk savaşını planla.
            </p>
            <button
              className="button primary full"
              onClick={() => setModal({ type: "guild" })}
            >
              Erişim koduyla alan aç
              <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              if (!live) {
                setError(
                  "Üye davetleri canlı Discord girişinden sonra kullanılabilir.",
                );
                setBusy(false);
                return;
              }
              try {
                const code = String(new FormData(e.currentTarget).get("code"));
                const r = await fetch("/api/workspace", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name: "joinGuild", args: [code] }),
                });
                const d = await r.json();
                if (!r.ok) throw new Error(d.error);
                sessionStorage.setItem("nodebase.activeGuild", d.activeGuildId);
                location.assign("/");
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Katılım tamamlanamadı.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2>Ekibine yeniden katıl.</h2>
            <p>
              Guild yöneticinden aldığın üye davet kodunu gir. Platform açma ve
              ittifak kodları burada kullanılamaz.
            </p>
            <label className="field">
              Üye davet kodu
              <input name="code" required autoComplete="off" />
            </label>
            <button className="button primary full" disabled={busy}>
              {busy ? "Doğrulanıyor…" : "Guild’e katıl"}
            </button>
          </form>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button
        className="button subtle"
        onClick={() =>
          live ? signOut({ callbackUrl: "/login" }) : location.assign("/")
        }
      >
        <LogOut size={16} />
        {live ? "Çıkış yap" : "Demoya dön"}
      </button>
      <PlatformDialogs />
    </div>
  );
}
