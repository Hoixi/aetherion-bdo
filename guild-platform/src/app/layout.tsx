import type { Metadata, Viewport } from "next";
import { WorkspaceProvider } from "../components/workspace-provider";
import { PlatformShell } from "../components/platform-shell";
import "./globals.css";
import { SITE_ORIGIN } from "../lib/site";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  icons: { icon: "/brand/zeta.png", apple: "/brand/zeta.png" },
  title: { default: "Zeta — Guild Operations", template: "%s · Zeta" },
  description:
    "Guild ve ittifak operasyonları için bağımsız, erişilebilir platform tabanı.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#101216",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" data-theme="dark" suppressHydrationWarning>
      <body>
        <WorkspaceProvider initialLive={process.env.NODEBASE_MODE === "live"}>
          <PlatformShell>{children}</PlatformShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
