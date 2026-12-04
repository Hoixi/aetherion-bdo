import { BDO_CLASSES } from "../src/lib/classes";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
async function main() {
  const directory = resolve("guild-platform/public/class-banners");
  mkdirSync(directory, { recursive: true });
  mkdirSync(resolve(directory,'original'),{recursive:true});
  const ids: number[] = [];
  const failures: number[] = [];
  let index = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (index < BDO_CLASSES.length) {
        const c = BDO_CLASSES[index++];
        try {
          const url = `https://static.pearlcdn.com/asset/brand/bdo/contents_bdo/img/classes/class_${c.classType}/class_detail_top.jpg`;
          const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
          if (!r.ok || !r.headers.get("content-type")?.startsWith("image/"))
            throw new Error("Missing image");
          const original=Buffer.from(await r.arrayBuffer());
          await sharp(original).metadata();
          writeFileSync(resolve(directory,'original',`${c.classType}.jpg`),original);
          const image = await sharp(original)
            .resize({ width: 1400, withoutEnlargement: true })
            .webp({ quality: 83 })
            .toBuffer();
          writeFileSync(resolve(directory, `${c.classType}.webp`), image);
          ids.push(c.classType);
        } catch {
          failures.push(c.classType);
        }
      }
    }),
  );
  ids.sort((a, b) => a - b);
  writeFileSync(
    resolve("guild-platform/src/lib/class-banners.ts"),
    `// Original and card-size class banners used by the old app. Black Desert © Pearl Abyss.\nimport {getClassByID,getPortraitUrl} from './classes';\nconst available=new Set(${JSON.stringify(ids)});\nexport function characterBanner(classId:string,spec:string,wide=false){const c=getClassByID(classId);return c&&available.has(c.classType)?'/class-banners/'+(wide?'original/':'')+c.classType+(wide?'.jpg':'.webp'):getPortraitUrl(classId,spec);}\n`,
  );
  console.log(JSON.stringify({ downloaded: ids.length, failures }));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
