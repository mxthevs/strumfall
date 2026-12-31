import type { LibraryState } from "../library/library";
import type { ScanResult } from "../library/scan-folder";
import { countWords } from "./song-words";

export type ScanStatusProps = Pick<LibraryState, "isLoaded" | "step" | "outcome"> & { stop: () => void };

export const STAGES = {
  waiting: "Waiting for another folder or another page of the game...",
  searching: "Looking for songs...",
  reading: "Reading songs...",
  asking: "The game needs an answer.",
  comparing: "Looking for songs that are there twice...",
  saving: "Saving the list...",
} as const;

export function resultWords({ songs, added, changed, moved, returned, missing, problems }: ScanResult): string {
  const counts = [
    ...[`${added} new`, `${changed} changed`, `${moved} moved`, `${returned} back again`],
    ...[`${missing} no longer there`, `${problems} that cannot be played`],
  ];
  const found = counts.filter((words) => !words.startsWith("0 "));
  return `${countWords(songs)}${found.length ? `: ${found.join(", ")}` : ", nothing new"}.`;
}

function outcomeWords(outcome: LibraryState["outcome"]) {
  if (outcome === "nothing") return "There are no songs in what you added. Your library is as before.";
  if (outcome === "stopped") return "Stopped. Your library is as before.";
  return outcome ? `Done. ${resultWords(outcome)}` : "";
}

/** What is going on. Only the steps are announced, because a screen reader would never finish reading the numbers. */
export function ScanStatus({ isLoaded, step, outcome, stop }: ScanStatusProps) {
  const now = isLoaded ? outcomeWords(outcome) : "Loading your songs...";
  return (
    <>
      <p aria-live="polite">{step ? STAGES[step.stage] : now}</p>
      {step?.stage === "reading" && (
        <p>
          <progress max={step.found || 1} value={step.read} aria-label="Songs read" /> {step.read} of {step.found}
        </p>
      )}
      {step?.stage === "asking" && (
        <section aria-labelledby="same-folder-title">
          <h3 id="same-folder-title">Is this a folder that you have added before?</h3>
          <p>
            Your library has a folder named "{step.name}", but only a few of its songs are in this one. If it is the
            same folder, the other songs are shown as no longer there.
          </p>
          <p>
            <button type="button" onClick={() => step.answer(true)}>
              It is the same folder
            </button>
            <button type="button" onClick={() => step.answer(false)}>
              It is another folder
            </button>
          </p>
        </section>
      )}
      {step && (
        <p>
          <button type="button" onClick={stop}>
            Stop
          </button>
          What you remove or choose meanwhile takes effect afterwards.
        </p>
      )}
    </>
  );
}
