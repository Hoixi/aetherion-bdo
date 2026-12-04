import { existsSync } from "node:fs";
import { join } from "node:path";
export function projectRoot() {
  const nested = join(process.cwd(), "guild-platform");
  return existsSync(join(nested, "package.json")) ? nested : process.cwd();
}
