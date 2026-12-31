// What the player reads when a song, or one of the calibration, stops or does not start.
import type { StartFailure } from "../audio/audio-codes";
import type { Explanation } from "../ui/song-menu";
import { MESSAGES } from "./messages";
import type { PauseCause } from "./song-session";

const HIDDEN: Explanation = {
  what: "The page was hidden, so the song is paused.",
  action: "Go on when you are ready.",
};

/** Null if the player did it. */
export const whyPaused = (cause: PauseCause): Explanation | null => {
  if (cause === "player") return null;
  if (cause === "hidden") return HIDDEN;
  if (cause === "picture-lost") return MESSAGES.rendering[cause];
  if (cause === "guitar-disconnected") return MESSAGES.input[cause];
  return MESSAGES.audio[cause];
};
export const whyFailed = (failure: StartFailure | "could-not-draw"): Explanation => {
  return failure === "could-not-draw" ? MESSAGES.rendering[failure] : MESSAGES.audio[failure];
};
