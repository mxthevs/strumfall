/** What a guitar or controller cannot do, because browsers want a real key or click for it (SPEC-010, F-15). */
export type NeedsKey = "sound" | "this" | null;

const WORDS = {
  sound: "Press any key or click once. Until then, the browser lets the game make no sound.",
  this: "The browser wants a key or a click for this. Press Enter, or click it.",
} as const;

export const KeyNote = ({ needsKey }: { needsKey: NeedsKey }) => {
  return (
    <div aria-live="polite" className="key-note">
      {needsKey && <p>{WORDS[needsKey]}</p>}
    </div>
  );
};
