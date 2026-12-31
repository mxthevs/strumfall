import { useLayoutEffect, useRef } from "preact/hooks";
import type { Calibration } from "../settings/calibration";

export type CalibrationView = {
  values: Calibration;
  /** What happened to the values last. */
  message: string;
};
export type CalibrationActions = { set: (values: Partial<Calibration>) => void; remove: () => void };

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

export function CalibrationPanel({ view, set, remove }: CalibrationActions & { view: CalibrationView }) {
  const { values, message } = view;
  return (
    <section aria-labelledby="calibration-title">
      <h2 id="calibration-title">Calibration</h2>
      <p>How late you strum, negative if early, and how much earlier the notes are drawn.</p>
      <p>
        <ValueField label="Sound, in milliseconds" value={values.sound} onValue={(sound) => set({ sound })} />
        <ValueField label="Picture, in milliseconds" value={values.picture} onValue={(picture) => set({ picture })} />
      </p>
      <p role="status">{message}</p>
      <p>
        <button type="button" onClick={remove}>
          Delete the values
        </button>
      </p>
    </section>
  );
}
