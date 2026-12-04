import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
export async function middleware(req: NextRequest) {
  if (process.env.NODEBASE_MODE !== "live") return NextResponse.next();
  const p = req.nextUrl.pathname;
  if (
    p === "/login" ||
    p === "/privacy" ||
    p.startsWith("/api/auth/") ||
    p === "/api/platform/status" || p === "/api/health"
    || p === "/api/wallpapers" || p === "/api/discord/interactions" || p === "/api/cron/wars"
  )
    return NextResponse.next();
  const secure = process.env.NEXTAUTH_URL?.startsWith("https:") ?? false;
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: secure ? "__Secure-nodebase.session" : "nodebase.session",
  });
  if (token?.sub) return NextResponse.next();
  if (p.startsWith("/api/"))
    return NextResponse.json(
      { error: "Discord ile giriş gerekli." },
      { status: 401 },
    );
  return NextResponse.redirect(new URL("/login", req.url));
}
export const config = { matcher: ["/((?!_next|.*\\..*).*)"] };
