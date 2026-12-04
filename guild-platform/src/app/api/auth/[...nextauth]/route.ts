import NextAuth from "next-auth";
import { authOptions, authReady, liveMode } from "../../../../lib/server/auth";
const handler = NextAuth(authOptions);
async function route(request: Request, context: unknown) {
  if (!liveMode() || !authReady())
    return Response.json(
      { error: "Discord girişi henüz yapılandırılmadı." },
      { status: 503 },
    );
  return handler(request, context);
}
export { route as GET, route as POST };
