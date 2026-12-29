// A temporary copy of the game, for scripts that break something on purpose. It is outside of the repository, because
// Biome refuses to work above a second root, also when an interrupted script left one behind.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const notNeeded = /^(\.|docs\/|prototypes\/|feasibility\/)/;

/** Every file that Git knows or would add, so that no list has to be kept by hand. */
function filesOfTheGame() {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root })
    .toString()
    .split("\0")
    .filter((name) => name && !notNeeded.test(name) && existsSync(join(root, name)));
}

export async function withCopy(work) {
  const copy = mkdtempSync(join(tmpdir(), "strumfall-copy-"));
  try {
    for (const name of filesOfTheGame()) cpSync(join(root, name), join(copy, name));
    symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
    return await work(copy);
  } finally {
    rmSync(copy, { recursive: true });
  }
}
