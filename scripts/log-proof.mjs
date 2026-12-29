// Proves that the log's own test and types notice mistakes: a log that takes text (AC-7), and a code without a message
// for the player (AC-4).
// Usage: node scripts/log-proof.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withCopy } from "./copy.mjs";
import { runTool } from "./run.mjs";

const testLog = (copy) => runTool(copy, "vitest", "run", "--project", "node", "tests/app/log.test.ts");
const checkTypes = (copy) => runTool(copy, "tsc", "-p", "tsconfig.json", "--pretty", "false");

const attempt = (what, [before, after], work, reason) => {
  return withCopy(async (copy) => {
    const file = join(copy, "src/app/log.ts");
    const text = readFileSync(file, "utf8");
    if (!text.includes(before)) throw new Error(`${what}: log.ts no longer contains ${before}`);
    writeFileSync(
      file,
      text.replace(before, () => after),
    );
    const result = await work(copy);
    const good = reason ? result.failed && result.text.includes(reason) : !result.failed;
    console.log(`${good ? "ok  " : "FAIL"} ${what}${good ? "" : `\n${result.text}`}`);
    return good;
  });
};

const nothing = ["UNKNOWN", "UNKNOWN"];
const results = await Promise.all([
  attempt("the log as it is passes its test", nothing, testLog),
  attempt(
    "a log that takes text fails it",
    ["item === value) ?? UNKNOWN", "item === value) ?? value"],
    testLog,
    "Private",
  ),
  attempt("every code has a message", nothing, checkTypes),
  attempt(
    "a code without a message is a type error",
    ['log: ["copy-', 'log: ["new-code", "copy-'],
    checkTypes,
    "'\"new-code\"'",
  ),
]);
process.exitCode = results.every(Boolean) ? 0 : 1;
