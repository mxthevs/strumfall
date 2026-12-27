export type ControlsView = {
  guitar: string;
  canChoose: boolean;
  canCheck: boolean;
  /** From green to orange. */
  held: boolean[];
  last: string;
  /** What the guided check asks for. */
  prompt: { say: string; skip?: (() => void) | undefined } | null;
  results: string[];
};
export type ControlsActions = { choose: () => void; check: () => void };

const names = ["Green", "Red", "Yellow", "Blue", "Orange"];

export function ControlsPanel({ view, choose, check }: ControlsActions & { view: ControlsView }) {
  return (
    <section aria-labelledby="controls-title">
      <h2 id="controls-title">Controls</h2>
      <p>Keyboard: A, S, D, F, and G are the frets, the up and down arrows strum, and Escape pauses.</p>
      <p>{view.guitar}</p>
      <ul class="frets" aria-label="Frets">
        {names.map((name, i) => {
          return (
            <li key={name} data-held={view.held[i] ?? false}>
              {name}
            </li>
          );
        })}
      </ul>
      <p>Last strum or pause: {view.last || "none"}</p>
      <p>
        {view.canChoose && (
          <button type="button" onClick={choose}>
            Choose the guitar
          </button>
        )}
        {view.canCheck && (
          <button type="button" onClick={check}>
            Check the guitar
          </button>
        )}
      </p>
      {view.prompt && (
        <p class="prompt" aria-live="assertive">
          {view.prompt.say}{" "}
          {view.prompt.skip && (
            <button type="button" onClick={view.prompt.skip}>
              Nothing happens
            </button>
          )}
        </p>
      )}
      {view.results.length > 0 && (
        <>
          <p>The results are also in the diagnostic report.</p>
          <ul>
            {view.results.map((line) => {
              return <li key={line}>{line}</li>;
            })}
          </ul>
        </>
      )}
    </section>
  );
}
