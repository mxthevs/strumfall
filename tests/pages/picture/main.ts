// Judges the picture of the game in a real browser and shows the result as text (SPEC-004). Option in the address:
//   seconds=10     a shorter check of smoothness
import { offerChecks } from "../check-page";
import { checkLostPicture, checkProblems } from "./problems";
import { checkMissedFrames, checkSmoothness, seconds } from "./smoothness";

offerChecks([
  [`1. Smoothness (${seconds} s)`, checkSmoothness],
  ["2. Missed frames", checkMissedFrames],
  ["3. Lost picture", checkLostPicture],
  ["4. Problems", checkProblems],
]);
