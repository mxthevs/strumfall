// Refuses packages whose license the owner has not accepted (docs/licensing/policy.md, "Dependencies").
// It reads what each package states about itself, for the packages installed on this computer. It is not legal advice.
// Usage: node scripts/check-licenses.mjs, after pnpm install
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
// A change of these lists needs the owner's approval (G9)
const forPlayers = ["MIT", "Apache-2.0"];
const forTools = [...forPlayers, "ISC", "BSD-3-Clause", "MPL-2.0"];

// "MIT OR Apache-2.0" leaves us the choice. Any other combination is refused until somebody has looked at it
const isAccepted = (license, accepted) => license.split(" OR ").some((choice) => accepted.includes(choice));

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
// Spikes ship nothing, so only the application counts here
check("Shipped to players", forPlayers, "--filter", "strumfall-feasibility", "licenses", "list", "--prod");
