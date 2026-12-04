export const runtime = "nodejs";
export async function GET(request: Request, { params }: { params: { z: string; x: string; y: string } }) {
  const { z, x, y } = params;
  if (!/^[0-8]$/.test(z) || !/^-?\d{1,3}$/.test(x) || !/^-?\d{1,3}\.webp$/.test(y) || Math.abs(Number(x)) > 256 || Math.abs(Number(y.replace('.webp', ''))) > 256)
    return new Response(null, { status: 400 });
  try {
    const origin = new URL(process.env.NODEBASE_MAP_TILE_ORIGIN || "https://aetheri.online");
    if (!["https:", "http:"].includes(origin.protocol) || origin.origin === new URL(request.url).origin) return new Response(null, { status: 502 });
    const response = await fetch(`${origin.origin}/karo/world/${z}/${x}/${y}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) return new Response(null, { status: response.status === 404 ? 404 : 502 });
    if (!response.headers.get("content-type")?.includes("image/webp")) return new Response(null, { status: 502 });
    return new Response(await response.arrayBuffer(), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" } });
  } catch { return new Response(null, { status: 502 }); }
}
