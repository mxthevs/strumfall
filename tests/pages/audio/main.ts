// Judges the audio of the game in a real browser and shows the result as text (SPEC-003). Smoke tests and
// scripts/windows-audio-check.mjs press the same buttons as a person. Options in the address:
//   seconds=30     a shorter long song
//   rate=96000     another rate of the sound device, only for the long song
//   imitate        decodes as Safari does
//   assume         measures the decoders as if they were not Safari's. With imitate, the positions must then be wrong
import "./options"; // Before the code of the game measures anything
import { checkBusyPage, checkLosses, checkRealDevice } from "./interruptions";
import { checkLongSongs, longSeconds } from "./long-songs";
import { checkPositions } from "./positions";
import { checkProblems } from "./problems";
import { devices, type Result } from "./song";

const status = document.querySelector("[role=status]");
const report = document.querySelector("pre");
const buttons = document.getElementById("buttons");
if (!status || !report || !buttons) throw new Error("The page is incomplete");
report.textContent = `${navigator.userAgent}\n`;

// Each prepares its outputs directly in the click, or Safari stays silent
const checks: [name: string, run: () => Promise<Result[]>][] = [
  ["1. Positions", checkPositions],
  ["2. Interruptions", checkLosses],
  ["3. Busy page", checkBusyPage],
  [`4. Long song (${Math.ceil(longSeconds / 60)} min)`, checkLongSongs],
  ["5. Problems", checkProblems],
  ["6. Change the device", checkRealDevice],
];
for (const [name, run] of checks) {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", async () => {
    const running = run();
    status.textContent = `Running: ${name}`;
    for (const each of buttons.querySelectorAll("button")) each.disabled = true;
    try {
      for (const { passed, lines } of await running) report.append(`${passed ? "pass" : "FAIL"} ${lines.join("\n")}\n`);
    } catch (error) {
      report.append(`FAIL ${name}: ${error}\n`);
    }
    devices.closeSpare();
    for (const each of buttons.querySelectorAll("button")) each.disabled = false;
    status.textContent = `Finished: ${name}`;
  });
  buttons.append(button);
}
