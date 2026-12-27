import { useLayoutEffect, useRef } from "preact/hooks";
import type { Calibration } from "../settings/calibration";

export type CalibrationView = {
  values: Calibration;
  /** What happened to the values last. */
  message: string;
  /** The song that is offered or plays. Null outside of a calibration. */
  step: { title: string; text: string; isReady: boolean; canFinish: boolean; hasPicture: boolean } | null;
  results: readonly string[];
};
export type CalibrationActions = {
  open: () => void;
  /** Must run directly on the click, or Safari stays silent (F-9). */
  begin: () => void;
  finish: () => void;
  cancel: () => void;
  set: (values: Partial<Calibration>) => void;
  remove: () => void;
  canvas: (canvas: HTMLCanvasElement | null) => void;
};

function ValueField({ label, value, onValue }: { label: string; value: number; onValue: (value: number) => void }) {
  const field = useRef<HTMLInputElement>(null);
  // Not as a property: that would undo what the player is typing whenever something else on the page changes.
  // And at once, not after the next frame: by then the player may already have typed again
  useLayoutEffect(() => {
    if (field.current) field.current.value = String(value);
  }, [value]);
  const change = (input: HTMLInputElement) => {
    const next = input.valueAsNumber;
    if (Number.isFinite(next)) onValue(next);
    else input.value = String(value); // Empty or not a number, so nothing changes
  };
  return (
    <label>
      {label} <input ref={field} type="number" step="any" onChange={(event) => change(event.currentTarget)} />{" "}
    </label>
  );
}

export function CalibrationPanel({ view, ...actions }: CalibrationActions & { view: CalibrationView }) {
  const { values, message, step, results } = view;
  return (
    <section aria-labelledby="calibration-title">
      <h2 id="calibration-title">Calibration</h2>
      <p>
        Measures how late or early you strum with sound and with pictures, in short songs. Your own timing counts too.
      </p>
      <p>
        <ValueField label="Sound, in milliseconds" value={values.sound} onValue={(sound) => actions.set({ sound })} />
        <ValueField
          label="Picture, in milliseconds"
          value={values.picture}
          onValue={(picture) => actions.set({ picture })}
        />
      </p>
      {results.map((line) => {
        return <p key={line}>{line}</p>;
      })}
      <p role="status">{message}</p>
      {step ? (
        <>
          <h3>{step.title}</h3>
          <p aria-live="polite">{step.text}</p>
        </>
      ) : (
        <p>
          <button type="button" onClick={actions.open}>
            Calibrate
          </button>
          <button type="button" onClick={actions.remove}>
            Delete the values
          </button>
        </p>
      )}
      <canvas
        ref={actions.canvas}
        width={640}
        height={400}
        hidden={!step?.hasPicture}
        role="img"
        aria-label="Bars that move down to a white line"
      />
      {step && (
        <p>
          {step.isReady && (
            <button type="button" onClick={actions.begin}>
              Start this song
            </button>
          )}
          {step.canFinish && (
            <button type="button" onClick={actions.finish}>
              Finish with the songs so far
            </button>
          )}
          <button type="button" onClick={actions.cancel}>
            Cancel the calibration
          </button>
        </p>
      )}
    </section>
  );
}
