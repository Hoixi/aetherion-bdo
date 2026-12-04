// Original and card-size class banners used by the old app. Black Desert © Pearl Abyss.
import { getClassByID, getPortraitUrl } from "./classes";
const available = new Set([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 19, 20, 21, 23, 24, 25,
  26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
]);
export function characterBanner(classId: string, spec: string, wide = false) {
  const c = getClassByID(classId);
  return c && available.has(c.classType)
    ? "/class-banners/" +
        (wide ? "original/" : "") +
        c.classType +
        (wide ? ".jpg" : ".webp")
    : getPortraitUrl(classId, spec);
}
