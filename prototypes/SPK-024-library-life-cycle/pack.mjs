// Packs the sitting for the MacBook: the library check and the built skeleton. Usage: node pack.mjs   (after make-library.mjs and the SPK-025 build)
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = join(import.meta.dirname, ".."), base = mkdtempSync(join(tmpdir(), "strumfall-pack-")), to = join(base, "strumfall-tools-test");
for (const path of ["shared/serve.mjs", "shared/check.css", "SPK-023-format-coverage/read.mjs", ...["start.mjs", "owner.html", "owner.mjs", "store.mjs", "library.mjs", "import.worker.mjs", "results/library"].map((f) => `SPK-024-library-life-cycle/${f}`), ...["dist", "serve.mjs", "attempts.mjs", "headers.json"].map((f) => `SPK-025-tool-skeleton/${f}`)]) cpSync(join(root, path), join(to, path), { recursive: true, preserveTimestamps: true });
execFileSync("tar", ["-czf", join(import.meta.dirname, "results/strumfall-tools-test.tar.gz"), "-C", base, "strumfall-tools-test"]);
rmSync(base, { recursive: true });
console.log("results/strumfall-tools-test.tar.gz");
