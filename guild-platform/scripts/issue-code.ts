import { issueCode, closeDatabase } from "../src/lib/server/store";
import { projectRoot } from "../src/lib/server/paths";
import { existsSync } from "node:fs";
import { join } from "node:path";
async function main() {
for (const name of [".env.local", ".env"]) {
    const file = join(projectRoot(), name);
    if (existsSync(file))
        process.loadEnvFile(file);
}
console.log("Platform access code (valid 7 days, single use):", await issueCode("platform", null));

await closeDatabase();
}
main().catch(() => { console.error("Access code could not be created. Check the database configuration."); process.exitCode=1; });
