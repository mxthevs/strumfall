import { expect, test } from "vitest";
import { CODES, createLog } from "../../src/app/log";
import { MESSAGES } from "../../src/app/messages";
import { createProblems } from "../../src/app/problems";
import type { Message } from "../../src/ui/messages";

function watchedProblems() {
  let shown: readonly Message[] = [];
  const log = createLog({ now: () => 0, build: "test", browser: "test" });
  const problems = createProblems(log, (messages) => {
    shown = messages;
  });
  return { log, problems, seen: () => shown.map(({ id, count }) => `${id} x${count}`) };
}

test("every code has a message with all three parts (AC-4)", () => {
  for (const [part, codes] of Object.entries(CODES)) {
    for (const code of codes) {
      const texts = MESSAGES[part as keyof typeof CODES] as Record<
        string,
        { what: string; works: string; action: string }
      >;
      const message = texts[code];
      expect(message?.what, `${part}: ${code}`).toMatch(/\.$/);
      expect(message?.works, `${part}: ${code}`).toMatch(/\.$/);
      expect(message?.action, `${part}: ${code}`).toMatch(/\.$/);
    }
  }
});

test("a problem that repeats is one message with a count", () => {
  const { log, problems, seen } = watchedProblems();
  problems.report("page", "unexpected-error");
  problems.report("log", "copy-refused");
  problems.report("page", "unexpected-error");
  expect(seen()).toEqual(["page: unexpected-error x2", "log: copy-refused x1"]);
  expect(log.text()).toContain("page: unexpected-error: 2");
});

test("a message stays until it is closed or solved, and the log keeps it", () => {
  const { log, problems, seen } = watchedProblems();
  problems.report("page", "unexpected-error");
  problems.report("log", "copy-refused");
  problems.close("page: unexpected-error");
  expect(seen()).toEqual(["log: copy-refused x1"]);
  problems.solve("log", "copy-refused");
  expect(seen()).toEqual([]);
  problems.report("page", "unexpected-error");
  expect(seen()).toEqual(["page: unexpected-error x1"]);
  expect(log.text()).toContain("page: unexpected-error: 2");
});
