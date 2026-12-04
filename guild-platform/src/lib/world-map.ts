import { IZGARA, KARO_DUNYA } from "./bdo-harita";
export function normalizedWorld(nx: number, ny: number) {
  return {
    x: (IZGARA.xmin + nx * (IZGARA.xmax + 1 - IZGARA.xmin)) * KARO_DUNYA,
    z: (IZGARA.ymax + 1 - ny * (IZGARA.ymax + 1 - IZGARA.ymin)) * KARO_DUNYA,
  };
}
export function worldNormalized(x: number, z: number) {
  return {
    nx: (x / KARO_DUNYA - IZGARA.xmin) / (IZGARA.xmax + 1 - IZGARA.xmin),
    ny: (IZGARA.ymax + 1 - z / KARO_DUNYA) / (IZGARA.ymax + 1 - IZGARA.ymin),
  };
}
