// The audio of the game in the real build, by its check page (tests/pages/audio/; SPEC-003).
import { expect, type Page } from "@playwright/test";
import { test } from "./server";

// Firefox on Linux needs a sound server. The virtual one of WSL2 really jumps by 12 ms or more, and Firefox can lock up
// in its own audio code when several outputs open. Chromium runs without one
test.skip(
  ({ browserName }) => browserName === "firefox",
  "Judged in the installed Firefox, by windows-audio-check.mjs",
);

const SECRET = "secret-marker"; // As in tests/pages/audio/problems.ts

async function press(page: Page, address: string, button: string) {
  await page.goto(address);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("status")).toContainText("Finished", { timeout: 60_000 });
  return page.locator("pre").innerText();
}

for (const { what, options, isGood } of [
  { what: "every sound is within 1 ms of its place (AC-1)", options: "", isGood: true },
  { what: "the same with Safari's decoding imitated (AC-2)", options: "imitate", isGood: true },
  { what: "assumed delays are noticed with Safari's decoding (AC-2)", options: "imitate&assume", isGood: false },
]) {
  test(what, async ({ page, server }) => {
    test.setTimeout(70_000);
    const text = await press(page, `${server.url}/checks/audio/?${options}`, "Positions");
    if (isGood) expect(text).not.toContain("FAIL");
    else expect(text).toMatch(/FAIL Positions at 44100[\s\S]*FAIL Positions at 48000[\s\S]*FAIL Positions at 44100/);
  });
}

test("an interrupted output pauses the song at its place (AC-7)", async ({ page, server }) => {
  expect(await press(page, `${server.url}/checks/audio/`, "Interruptions")).not.toContain("FAIL");
});

test("busy frames do not pause the song (AC-7)", async ({ page, server }) => {
  test.setTimeout(70_000);
  expect(await press(page, `${server.url}/checks/audio/`, "Busy page")).not.toContain("FAIL");
});

test("song time follows the sound, no sample is missing, and nothing leaves the page (AC-6, AC-14)", async ({
  page,
  server,
}) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", () => {
      document.body.append("a violation of the policy");
    });
  });
  expect(await press(page, `${server.url}/checks/audio/?seconds=12`, "Long song")).not.toContain("FAIL");
  await expect(page.locator("body")).not.toContainText("a violation of the policy");
  expect([...server.arrived]).toEqual([]);
});

test("every problem reaches the log, and nothing of the files does (AC-13)", async ({ page, server }) => {
  const printed: string[] = [];
  page.on("console", (message) => printed.push(message.text()));
  page.on("pageerror", (error) => printed.push(String(error)));
  const text = await press(page, `${server.url}/checks/audio/`, "Problems");
  expect(text).toContain("pass Problems: each happened");
  expect(text).toMatch(/audio: sound-had-gaps late=\d+ missing=\d+/);
  expect(text).toMatch(/audio: clock-jumped jumpMs=-\d+/);
  expect(text + printed.join("\n")).not.toContain(SECRET);
});
