// Refuses packages whose license the owner has not accepted (docs/licensing/policy.md, "Dependencies").
// It reads what each package states about itself, for the packages installed on this computer. It is not legal advice.
// Usage: node scripts/check-licenses.mjs, after pnpm install
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { forPlayers, forTools, isAccepted } from "./accepted-licenses.mjs";

const root = resolve(import.meta.dirname, "..");
function check(what, accepted, ...args) {
  const output = execFileSync("pnpm", [...args, "--json"], { cwd: root, encoding: "utf8", maxBuffer: 1e8 });
  const packages = Object.values(JSON.parse(output)).flat();
  if (!packages.length) throw new Error(`${what}: pnpm listed no packages. Run pnpm install first`);

  const refused = packages.filter(({ license }) => !isAccepted(license, accepted));
  for (const { name, versions, license } of refused) {
    console.error(`${what}: ${name} ${versions.join(", ")} is under "${license}", which is not accepted`);
  }
  if (refused.length) process.exitCode = 1;
  console.log(`${what}: ${packages.length} packages, ${refused.length} refused`);
}

check("All installed packages", forTools, "--recursive", "licenses", "list");
for (const name of ["strumfall", "strumfall-feasibility"]) {
  check(`Shipped to players by ${name}`, forPlayers, "--filter", name, "licenses", "list", "--prod");
}
