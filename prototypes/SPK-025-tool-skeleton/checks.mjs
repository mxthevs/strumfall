// Every check in one command, side by side. Usage: node checks.mjs [folder]
import { spawn } from "node:child_process";
const cwd = process.argv[2] ?? import.meta.dirname;
const run = (command, args) => new Promise((done) => { const child = spawn(command, args, { cwd }); let text = ""; for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => { text += part; }); child.on("close", (code) => done({ name: [command.split("/").pop(), ...args].join(" "), code, text })); });
const bin = (name) => `${cwd}/node_modules/.bin/${name}`;
const results = await Promise.all([run(bin("biome"), ["check", "--colors=off", "--max-diagnostics=50"]), ...["tsconfig.json", "tsconfig.pure.json", "tsconfig.worker.json"].map((file) => run(bin("tsc"), ["-p", file, "--pretty", "false"]))]);
for (const { name, code, text } of results) console.log(`${code ? "FAIL" : "ok  "} ${name}${code ? `\n${text}` : ""}`);
process.exitCode = results.some(({ code }) => code) ? 1 : 0;
