import { expect, test } from "vitest";
import { createReport, type Environment } from "../src/app/report";

const environment: Environment = {
  build: "abc1234",
  browser: "Synthetic Browser 1.0",
  refreshHz: 59.94,
  timerStepMs: 0.005,
  isolated: true,
  window: { width: 1920, height: 1080, pixelRatio: 1.25 },
};

test("states the environment, and that nothing went wrong", () => {
  expect(createReport().text(environment, { Input: ["Reader: none"] })).toBe(`Strumfall diagnostic report

Environment
  Build: abc1234
  Browser: Synthetic Browser 1.0
  Display: 59.9 Hz
  Window: 1920 x 1080, 1.25 pixels per unit
  Timer step: 0.005 ms
  Isolated: yes

Input
  Reader: none

Errors
  None
`);
});

test("says what could not be measured", () => {
  const text = createReport().text({ ...environment, refreshHz: null, timerStepMs: null }, {});
  expect(text).toContain("Display: not measured");
  expect(text).toContain("Timer step: not measured");
});

test("counts a repeating error instead of growing", () => {
  const report = createReport();
  report.problem("page", "unexpected error");
  const once = report.text(environment, { Input: ["Reader: none"] });
  for (let i = 1; i < 1000; i += 1) report.problem("page", "unexpected error");
  report.problem("policy", "blocked by the security policy");
  const text = report.text(environment, { Input: ["Reader: none"] });
  expect(text).toContain("  page: unexpected error: 1000\n  policy: blocked by the security policy: 1\n");
  expect(text.split("\n").length).toBe(once.split("\n").length + 1);
});
