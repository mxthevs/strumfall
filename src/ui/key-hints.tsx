import { useContext } from "preact/hooks";
import { FRET_CONTROLS } from "../settings/controls";
import { UsedDevice } from "./used-device";

export type KeyHint = {
  keys: string;
  does: string;
  /** Not for a guitar or controller, which has another way. */
  isForKeysOnly?: true;
};

/** The same with a guitar or controller. What is missing here needs a keyboard. */
const PAD_NAMES: Readonly<Record<string, string>> = {
  "↑ ↓": "Strum",
  "← →": "Orange + strum",
  Tab: "Strum",
  Enter: "Green",
  Esc: "Red",
  P: "Pause",
  N: "Yellow",
  S: "Blue",
  F: "Blue",
};
/** The frets have their own colors, and always their names too. */
const fretOf = (name: string) => FRET_CONTROLS.find((fret) => name.toLowerCase().startsWith(fret));

type KeyNamesProps = { hints: readonly KeyHint[]; isPad?: boolean };
export const KeyNames = ({ hints, isPad = false }: KeyNamesProps) => {
  return (
    <ul aria-label="Keys">
      {hints.map(({ keys, does }) => {
        return (
          <li key={keys}>
            <kbd className={isPad ? fretOf(keys) : undefined}>{keys}</kbd> {does}
          </li>
        );
      })}
    </ul>
  );
};

/** For the device that was used last. */
export const KeyList = ({ hints }: { hints: readonly KeyHint[] }) => {
  if (useContext(UsedDevice) === "keyboard") return <KeyNames hints={hints} />;
  const forPad = hints.flatMap(({ keys, does, isForKeysOnly }) => {
    const name = PAD_NAMES[keys];
    return name && !isForKeysOnly ? [{ keys: name, does }] : [];
  });
  return <KeyNames hints={forPad} isPad />;
};

/** The bar at the bottom of each screen: what is going on, and the keys that work here. */
export function KeyHints({ status, hints }: { status: string; hints: readonly KeyHint[] }) {
  return (
    <footer className="hints">
      <p role="status">{status}</p>
      <KeyList hints={hints} />
    </footer>
  );
}
