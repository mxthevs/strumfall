import type { LibraryState } from "../library/library";
import { STAGES } from "./scan-status";

type ProgressNoteProps = Pick<LibraryState, "step"> & { openLibrary: () => void };

/** What the library is doing, for every screen that does not show the library itself (SPEC-008, F-6). */
export function ProgressNote({ step, openLibrary }: ProgressNoteProps) {
  return (
    <div className="progress-note">
      <p aria-live="polite">{step && STAGES[step.stage]}</p>
      {step?.stage === "reading" && <progress max={step.found || 1} value={step.read} aria-label="Songs read" />}
      {step?.stage === "asking" && (
        <button type="button" onClick={openLibrary}>
          Answer in the library
        </button>
      )}
    </div>
  );
}
