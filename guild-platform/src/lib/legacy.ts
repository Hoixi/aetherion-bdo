const requested = process.env.NEXT_PUBLIC_LEGACY_URL || "http://localhost:3000";
function resolveOrigin() {
  try {
    const url = new URL(requested);
    return ["http:", "https:"].includes(url.protocol)
      ? url.origin
      : "http://localhost:3000";
  } catch {
    return "http://localhost:3000";
  }
}
export const LEGACY_URL = resolveOrigin();
export const legacyHref = (path: string) => new URL(path, LEGACY_URL).href;
