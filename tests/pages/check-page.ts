// The buttons of a check page, and what they find. Smoke tests, scripts, and a person press the same ones.
export type Result = { passed: boolean; lines: string[] };
export type Check = [name: string, run: () => Promise<Result[]>];

/** Each check begins directly in the click, or Safari keeps its sound silent. */
export function offerChecks(checks: readonly Check[], onEnd: () => void = () => {}) {
  const status = document.querySelector("[role=status]");
  const report = document.querySelector("pre");
  const buttons = document.getElementById("buttons");
  if (!status || !report || !buttons) throw new Error("The page is incomplete");
  report.textContent = `${navigator.userAgent}\n`;
  for (const [name, run] of checks) {
    const button = document.createElement("button");
    button.textContent = name;
    button.addEventListener("click", async () => {
      const running = run();
      status.textContent = `Running: ${name}`;
      for (const each of buttons.querySelectorAll("button")) each.disabled = true;
      try {
        for (const { passed, lines } of await running) {
          report.append(`${passed ? "pass" : "FAIL"} ${lines.join("\n")}\n`);
        }
      } catch (error) {
        report.append(`FAIL ${name}: ${error}\n`);
      }
      onEnd();
      for (const each of buttons.querySelectorAll("button")) each.disabled = false;
      status.textContent = `Finished: ${name}`;
    });
    buttons.append(button);
  }
}
