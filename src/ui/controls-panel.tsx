import { useEffect } from "preact/hooks";
import { type Assignment, CONTROLS, type Control, type DeviceKind, type PadKind } from "../settings/controls";
import { understandPadInput } from "../settings/pad-inputs";
import { Choice } from "./choice";
import type { GuitarView } from "./play-step";

type Source = "keyboard" | "pad";
export type ControlsView = {
  padKind: PadKind;
  guitar: GuitarView;
  assignments: Readonly<Record<Source, Assignment>>;
  /** What the player's keyboard writes with the keys that were assigned. */
  keyNames: Readonly<Record<string, string>>;
  /** The game waits for a press for this control. */
  assigning: { device: DeviceKind; control: Control } | null;
  isDown: (control: Control, source: Source) => boolean;
  /** The connected device has no such button or axis. */
  isMissing: (input: string) => boolean;
};
export type ControlsActions = {
  setPadKind: (kind: PadKind) => void;
  assign: (device: DeviceKind, control: Control) => void;
  reset: (device: DeviceKind) => void;
  /** Shows every press from now on. Gives a way to stop. */
  watch: () => () => void;
};

const ISSUES = "https://github.com/mxthevs/strumfall/issues";
const KIND_NAMES = { guitar: "Guitar", controller: "Controller" } as const;
const KIND_CHOICES = [
  ["guitar", KIND_NAMES.guitar],
  ["controller", KIND_NAMES.controller],
] as const;
const CONTROL_NAMES: Readonly<Record<Control, string>> = {
  ...{ green: "Green", red: "Red", yellow: "Yellow", blue: "Blue", orange: "Orange" },
  ...{ "strum-up": "Strum up", "strum-down": "Strum down", pause: "Pause" },
};
const KEY_NAMES: Readonly<Record<string, string>> = {
  ...{ ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Escape: "Esc" },
};

/** As the player's keyboard writes it if that is known, and otherwise by its place on an English one. */
export function keyName(code: string, keyNames: ControlsView["keyNames"]) {
  const name = keyNames[code]?.trim();
  return name ? name.toUpperCase() : (KEY_NAMES[code] ?? code.replace(/^(Key|Digit)/, ""));
}
function padInputName(text: string) {
  const input = understandPadInput(text);
  if (!input) return "";
  if ("button" in input) return `Button ${input.button + 1}`;
  return `Axis ${input.axis + 1}, ${input.at < input.rest ? "down" : "up"} to ${input.at}`;
}

type CellProps = { view: ControlsView; actions: ControlsActions; control: Control; source: Source };
function Cell({ view, actions, control, source }: CellProps) {
  const { padKind, assignments, keyNames, assigning, isDown, isMissing } = view;
  const input = assignments[source][control];
  const device = source === "keyboard" ? source : padKind;
  const isWaiting = assigning?.device === device && assigning.control === control;
  const name = source === "keyboard" ? keyName(input, keyNames) : padInputName(input);
  const className = isDown(control, source) ? "down" : "";
  // Escape always pauses (F-11)
  if (source === "keyboard" && control === "pause") return <kbd className={className}>{name}</kbd>;
  const words = isWaiting ? "Press it now..." : name;
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`${CONTROL_NAMES[control]} on the ${device}: ${words}`}
        onClick={() => actions.assign(device, control)}
      >
        {words}
      </button>
      {source === "pad" && !isWaiting && isMissing(input) && <span> Not on this device</span>}
    </>
  );
}

/** What each control is, and a way to press something else for it (SPEC-010, F-6 to F-12). */
export function ControlsPanel({ view, actions }: { view: ControlsView; actions: ControlsActions }) {
  useEffect(() => actions.watch(), []);
  const { padKind, guitar, assigning } = view;
  return (
    <section aria-labelledby="controls-title" className="controls-panel">
      <h2 id="controls-title">Controls</h2>
      <Choice<PadKind>
        label="Besides the keyboard, I play with a"
        value={padKind}
        names={KIND_CHOICES}
        onChange={(kind) => kind && actions.setPadKind(kind)}
      />
      <p role="status">{guitar.text}</p>
      {guitar.canChoose && (
        <button type="button" data-needs-key onClick={guitar.choose}>
          Choose the guitar
        </button>
      )}
      <p>
        If the buttons do not match, assign them below. If your guitar or controller still does not work,{" "}
        <a href={ISSUES} target="_blank" rel="noreferrer">
          open an issue
        </a>
        , and the team can have a look.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Control</th>
            <th scope="col">Keyboard</th>
            <th scope="col">{KIND_NAMES[padKind]}</th>
          </tr>
        </thead>
        <tbody>
          {CONTROLS.map((control) => {
            return (
              <tr key={control}>
                <th scope="row">
                  <span className={`control-name ${control}`}>{CONTROL_NAMES[control]}</span>
                </th>
                <td>
                  <Cell {...{ view, actions, control }} source="keyboard" />
                </td>
                <td>
                  <Cell {...{ view, actions, control }} source="pad" />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p aria-live="polite">
        {assigning
          ? `Press ${CONTROL_NAMES[assigning.control].toLowerCase()} on the ${assigning.device}. Escape cancels.`
          : "Choose a control, and then press what you want for it. It lights up while it is pressed."}
      </p>
      <p>
        <button type="button" onClick={() => actions.reset("keyboard")}>
          Reset the keyboard
        </button>
        <button type="button" onClick={() => actions.reset(padKind)}>
          Reset the {padKind}
        </button>
      </p>
    </section>
  );
}
