// Judges the audio of the game in a real browser and shows the result as text (SPEC-003). Smoke tests and
// scripts/windows-audio-check.mjs press the same buttons as a person. Options in the address:
//   seconds=30     a shorter long song
//   rate=96000     another rate of the sound device, only for the long song
//   imitate        decodes as Safari does
//   assume         measures the decoders as if they were not Safari's. With imitate, the positions must then be wrong
import "./options"; // Before the code of the game measures anything
import { offerChecks } from "../check-page";
import { checkBusyPage, checkLosses, checkRealDevice } from "./interruptions";
import { checkLongSongs, longSeconds } from "./long-songs";
import { checkPositions } from "./positions";
import { checkProblems } from "./problems";
import { devices } from "./song";

offerChecks(
  [
    ["1. Positions", checkPositions],
    ["2. Interruptions", checkLosses],
    ["3. Busy page", checkBusyPage],
    [`4. Long song (${Math.ceil(longSeconds / 60)} min)`, checkLongSongs],
    ["5. Problems", checkProblems],
    ["6. Change the device", checkRealDevice],
  ],
  devices.closeSpare,
);
