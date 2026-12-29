// Takes the protections of ADR-0015 away one at a time, and expects the build or the smoke test to fail (AC-20). Also
// bundles a package under a license that is not accepted (AC-3).
// Usage: node scripts/protections.mjs
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withCopy } from "./copy.mjs";

const run = (cwd, command, ...args) => {
  return new Promise((done) => {
    let text = "";
    const child = spawn(command, args, { cwd });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (part) => {
        text += part;
      });
    }
    child.on("close", (code) => done({ failed: code !== 0, text }));
  });
};

const attempt = (what, name, change, expected, reason) => {
  return withCopy(async (copy) => {
    const file = join(copy, name);
    const before = readFileSync(file, "utf8");
    const after = change(before);
    if (what !== "nothing taken away" && after === before) throw new Error(`${what}: nothing changed`);
    writeFileSync(file, after);

    const bin = (name) => join(copy, "node_modules/.bin", name);
    const built = await run(copy, bin("vite"), "build");
    if (built.failed) throw new Error(`${what}: the build itself failed`);
    let got = "build refused";
    let text = "";
    const refusals = [
      await run(copy, process.execPath, "scripts/write-licenses.mjs"),
      await run(copy, process.execPath, "scripts/check-build.mjs"),
    ].filter(({ failed }) => failed);
    if (refusals.length) {
      text = refusals.map((refusal) => refusal.text).join("");
    } else {
      const test = await run(copy, bin("playwright"), "test", "-g", "with the whole game, nothing");
      got = test.failed ? "test fails" : "passes";
      text = test.text;
    }
    const good = got === expected && text.includes(reason);
    console.log(`${good ? "ok  " : "FAIL"} ${what}: ${got}${good ? "" : `\n${text}`}`);
    return good;
  });
};

const results = await Promise.all([
  attempt("nothing taken away", "src/app/main.ts", (text) => text, "passes", "2 passed"),
  attempt(
    "the feature is not removed",
    "src/app/main.ts",
    (text) => text.replace(/import "\.\/no-direct-connections".*\n/, ""),
    "test fails",
    "webrtc",
  ),
  attempt(
    "the game uses the feature",
    "src/app/main.ts",
    (text) => `${text}\nObject.assign(window, { connect: () => new RTCPeerConnection() });\n`,
    "build refused",
    "WebRTC is not allowed",
  ),
  attempt(
    "a package has another license",
    "scripts/accepted-licenses.mjs",
    (text) => text.replace('forPlayers = ["MIT", ', "forPlayers = ["),
    "build refused",
    'preact: license "MIT" is not accepted',
  ),
  attempt(
    "the headers allow other servers",
    "headers.json",
    (text) => text.replace("connect-src 'self'", "connect-src *"),
    "test fails",
    "beacon",
  ),
]);
process.exitCode = results.every(Boolean) ? 0 : 1;
