import { useState } from "preact/hooks";

export type DeletePanelProps = {
  /** Resolves to whether nothing is left. A failure is reported elsewhere. */
  deleteEverything: () => Promise<boolean>;
};
type Stage = "closed" | "asking" | "deleting" | "deleted";

/** Asks once, and says "deleted" only when it is true (SPEC-002, F-22). */
export function DeletePanel({ deleteEverything }: DeletePanelProps) {
  const [stage, setStage] = useState<Stage>("closed");

  if (stage === "asking") {
    const confirm = async () => {
      setStage("deleting");
      setStage((await deleteEverything()) ? "deleted" : "closed");
    };
    return (
      <section aria-labelledby="delete-title">
        <h2 id="delete-title">Delete everything?</h2>
        <p>This deletes everything that the game has saved in this browser. It cannot be undone.</p>
        <p>Your own songs and files are not touched.</p>
        <p>
          <button type="button" onClick={() => setStage("closed")}>
            Cancel
          </button>
          <button type="button" onClick={confirm}>
            Yes, delete everything
          </button>
        </p>
      </section>
    );
  }
  return (
    <>
      <button type="button" disabled={stage === "deleting"} onClick={() => setStage("asking")}>
        Delete everything
      </button>
      <p aria-live="polite">
        {stage === "deleting" && "Deleting..."}
        {stage === "deleted" && "Everything that the game had saved in this browser is deleted."}
      </p>
    </>
  );
}
