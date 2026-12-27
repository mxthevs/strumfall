import { execFileSync } from "node:child_process";
import { test } from "@playwright/test";
import { installOutput } from "./scripted-player";

/** Firefox on Linux plays sound only through this library, and Playwright does not bring it along. */
const hasPulse = () => {
  const known = execFileSync("ldconfig", ["-p"], { encoding: "utf8" }).includes("libpulse.so.0");
  return known || Boolean(process.env.LD_LIBRARY_PATH?.includes("pulseaudio"));
};

const isSilent = (browserName: string) => browserName === "firefox" && process.platform === "linux" && !hasPulse();

/** Call this in every file whose tests need a real sound output. */
export function skipWithoutSound() {
  test.skip(({ browserName }) => isSilent(browserName), "Firefox needs the package libpulse0 for sound");
}

/** The same inside of a single test. */
export function skipThisWithoutSound(browserName: string) {
  test.skip(isSilent(browserName), "Firefox needs the package libpulse0 for sound");
}

/** For tests of everything but the sound itself: without a real output, they get an imitated one. */
export function imitateMissingSound() {
  test.beforeEach(async ({ page, browserName }) => {
    if (isSilent(browserName)) await page.addInitScript(installOutput, 1);
  });
}
