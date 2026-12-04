import type { NextAuthOptions } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";
export const liveMode = () => process.env.NODEBASE_MODE === "live";
export const authReady = () =>
  !!(
    process.env.DISCORD_CLIENT_ID &&
    process.env.DISCORD_CLIENT_SECRET &&
    process.env.NEXTAUTH_SECRET &&
    process.env.NEXTAUTH_SECRET.length >= 32
  );
export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  providers: authReady()
    ? [
        DiscordProvider({
          clientId: process.env.DISCORD_CLIENT_ID!,
          clientSecret: process.env.DISCORD_CLIENT_SECRET!,
          issuer: "https://discord.com",
          checks: ["pkce", "state"],
          authorization: { params: { scope: "identify" } },
        }),
      ]
    : [],
  cookies: {
    sessionToken: {
      name: process.env.NEXTAUTH_URL?.startsWith("https:")
        ? "__Secure-nodebase.session"
        : "nodebase.session",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NEXTAUTH_URL?.startsWith("https:") ?? false,
      },
    },
  },
  callbacks: {
    async jwt({ token, account }) {
      if (account?.provider === "discord")
        token.sub = account.providerAccountId;
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = token.sub ?? "";
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/") && !url.startsWith("//")) return baseUrl + url;
      try {
        return new URL(url).origin === new URL(baseUrl).origin ? url : baseUrl;
      } catch {
        return baseUrl;
      }
    },
  },
};
