import { describe, expect, test } from "vitest";
import { createLog, type Log } from "../../src/app/log";

const MARKER = "Private-Marker";

const makeLog = (now = () => 0) => createLog({ now, build: "test-build", browser: "Test Browser 1" });

test("holds the time, the part, the code, and the numbers of an entry", () => {
  let time = 1234.5;
  const log = makeLog(() => time);
  log.add("page", "unexpected-error", { fromVersion: 1, toVersion: 2 });
  time = 60_000;
  const text = log.text();
  expect(text).toContain("Build: test-build");
  expect(text).toContain("Browser: Test Browser 1");
  expect(text).toContain("Page open for: 60.000 s");
  expect(text).toContain("  page: unexpected-error: 1\n");
  expect(text).toMatch(/ {2}1\.23[45] s {2}page: unexpected-error fromVersion=1 toVersion=2\n/);
});

test("rounds measured numbers, so that an entry stays readable", () => {
  const log = makeLog();
  log.add("audio", "clock-jumped", { jumpMs: -30.0499 });
  log.add("audio", "sound-had-gaps", { late: 1, missing: 48000 });
  log.add("rendering", "resolution-lowered", { fromLines: 1080, toLines: 900 });
  expect(log.text()).toContain("audio: clock-jumped jumpMs=-30\n");
  expect(log.text()).toContain("rendering: resolution-lowered fromLines=1080 toLines=900\n");
  expect(log.text()).toContain("audio: sound-had-gaps late=1 missing=48000\n");
});

test("says so when nothing happened", () => {
  expect(makeLog().text().match(/None/g)).toHaveLength(2);
});

describe("never holds text of the player, also past the type checks (AC-7)", () => {
  // Each line is a way into the log
  const ways: [string, (add: (...values: unknown[]) => void) => void][] = [
    ["as the part", (add) => add(MARKER, "unexpected-error")],
    ["as the code", (add) => add("page", MARKER)],
    ["as the code of an error", (add) => add("page", new Error(MARKER))],
    ["as the name of a number", (add) => add("page", "unexpected-error", { [MARKER]: 1 })],
    ["as a number", (add) => add("page", "unexpected-error", { fromVersion: MARKER })],
    ["instead of the numbers", (add) => add("page", "unexpected-error", MARKER)],
    ["as an inherited name", (add) => add("constructor", "name", { toString: MARKER })],
  ];
  test.each(ways)("%s", (_, use) => {
    const log = makeLog();
    use(log.add as (...values: unknown[]) => void);
    expect(log.text()).toContain("unknown");
    expect(log.text()).not.toMatch(/Private|Marker|constructor|toString/);
  });
});

test("keeps the newest 200 entries and every count (AC-8)", () => {
  let time = 0;
  const log: Log = makeLog(() => time);
  for (let i = 0; i < 1000; i++) {
    time = i * 1000;
    log.add("page", i % 4 ? "unexpected-error" : "forgotten-failure");
  }
  const text = log.text();
  expect(text).toContain("page: unexpected-error: 750");
  expect(text).toContain("page: forgotten-failure: 250");
  const entries = text.split("\n").filter((line) => /^ {2}\d+\.\d+ s {2}/.test(line));
  expect(entries).toHaveLength(200);
  expect(entries[0]).toContain("800.000 s");
  expect(entries.at(-1)).toContain("999.000 s");
});
