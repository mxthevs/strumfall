import { execFileSync } from "node:child_process";
import { test } from "@playwright/test";

/** Firefox on Linux plays sound only through this library, and Playwright does not bring it along. */
const hasPulse = () => {
  const known = execFileSync("ldconfig", ["-p"], { encoding: "utf8" }).includes("libpulse.so.0");
  return known || Boolean(process.env.LD_LIBRARY_PATH?.includes("pulseaudio"));
};

/** Call this in every file whose tests need a real sound output. */
export function skipWithoutSound() {
  test.skip(
    ({ browserName }) => browserName === "firefox" && process.platform === "linux" && !hasPulse(),
    "Firefox needs the package libpulse0 for sound",
  );
}
