// Packs spikes with the server into one archive for the MacBook. Usage: node shared/pack.mjs <archive.tar.gz> <spike folder>...
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [archive, ...spikes] = process.argv.slice(2);
if (!archive || !spikes.length) throw new Error("Give the archive and at least one spike folder");
execFileSync("tar", ["-czhf", archive, "--exclude=results", "--exclude=node_modules", "--exclude=run*.mjs", "--exclude=make-audio.mjs", "--transform", "s,^,strumfall-tests/,", "-C", fileURLToPath(new URL("..", import.meta.url)), "shared/serve.mjs", "shared/check.css", ...spikes], { stdio: "inherit" });
