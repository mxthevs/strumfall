// Refuses a build that mentions WebRTC, because the security headers do not stop it (ADR-0015).
// Usage: node scripts/check-build.mjs, after vite build, in the folder that holds dist/
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const out = "dist";
const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
if (!files.some((file) => file.endsWith(".js"))) throw new Error("The build has no scripts");

const found = files.filter((file) => /RTC[A-Z][a-z]/.test(readFileSync(file, "latin1")));
if (found.length) {
  console.error(`WebRTC is not allowed in the build: ${found.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(`${files.length} built files, none mentions WebRTC`);
}
