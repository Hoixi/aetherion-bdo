import { getServerSession } from "next-auth";
import { authOptions, authReady, liveMode } from "./auth";
import { DomainError } from "../model";
import { ZodError } from "zod";
export async function actor() {
  if (!liveMode() || !authReady())
    throw new DomainError("UNAVAILABLE", "Canlı bağlantı yapılandırılmadı.");
  const session = await getServerSession(authOptions);
  if (!session?.user?.id)
    throw new DomainError("UNAUTHENTICATED", "Discord ile giriş gerekli.");
  return session.user.id;
}
export function sameOrigin(request: Request) {
  const expected = process.env.NEXTAUTH_URL
    ? new URL(process.env.NEXTAUTH_URL).origin
    : new URL(request.url).origin;
  if (request.headers.get("origin") !== expected)
    throw new DomainError("FORBIDDEN", "İstek kaynağı doğrulanamadı.");
}
export async function body(request: Request) {
  const text = await request.text();
  if (text.length > 50000)
    throw new DomainError("INVALID_INPUT", "İstek çok büyük.");
  return JSON.parse(text);
}
export function failure(error: unknown) {
  if (error instanceof DomainError)
    return Response.json(
      { error: error.message },
      {
        status:
          error.code === "UNAUTHENTICATED"
            ? 401
            : error.code === "UNAVAILABLE"
              ? 503
              : error.code === "FORBIDDEN"
                ? 403
                : error.code === "RATE_LIMIT"
                  ? 429
                  : 400,
      },
    );
  if (error instanceof ZodError || error instanceof SyntaxError)
    return Response.json({ error: "Alanları kontrol edin." }, { status: 400 });
  console.error(
    "Nodebase request failed",
    error instanceof Error ? error.name : "Unknown",
  );
  return Response.json({ error: "İşlem tamamlanamadı." }, { status: 500 });
}
