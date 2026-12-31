import { useEffect, useId, useRef, useState } from "preact/hooks";

type Option<T extends string> = { value: T | null; name: string };
export type ChoiceProps<T extends string> = {
  label: string;
  value: T | null;
  names: readonly (readonly [T, string])[];
  onChange: (value: T | null) => void;
  /** Stands for no choice. Without it, there always is one. */
  none?: string;
  /** After a choice with the mouse. With the keyboard, the player may still want to go on from here. */
  onPicked?: (() => void) | undefined;
};

const TYPING_MS = 700; // After this pause, a letter begins a new word
const OPENING_KEYS: readonly string[] = ["Enter", " ", "ArrowDown", "ArrowUp"];

/** The next name that begins with the typed letters. One letter alone goes on to the next name with it. */
function findName(names: readonly string[], typed: string, active: number) {
  const from = typed.length === 1 ? active + 1 : active;
  const places = names.map((_, i) => (from + i) % names.length);
  return places.find((place) => names[place]?.toLowerCase().startsWith(typed)) ?? active;
}

/** Collects letters that are typed quickly into the beginning of a word. */
function useTyping() {
  const typed = useRef({ text: "", at: 0 });
  return ({ key, timeStamp }: KeyboardEvent) => {
    const { text, at } = typed.current;
    typed.current = { text: (timeStamp - at < TYPING_MS ? text : "") + key.toLowerCase(), at: timeStamp };
    return typed.current.text;
  };
}

/** One of several names. Our own control, because browsers draw the list of a `select` each in their own way
 * (SPEC-008, F-35). It follows the "select-only combobox" of the ARIA Authoring Practices, and keeps the focus. */
export function Choice<T extends string>({ label, value, names, onChange, none, onPicked }: ChoiceProps<T>) {
  const options: Option<T>[] = names.map(([each, name]) => ({ value: each, name }));
  if (none !== undefined) options.unshift({ value: null, name: none });
  const chosen = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [active, setActive] = useState<number | null>(null); // Null while the list is closed
  const isOpen = active !== null;
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const type = useTyping();
  useEffect(() => {
    if (active !== null) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (place: number) => {
    setActive(null);
    const option = options[place];
    if (option && place !== chosen) onChange(option.value);
  };
  /** Whether the key was for this control. All others go to the screen. */
  const onOpenKey = (event: KeyboardEvent, now: number) => {
    const last = options.length - 1;
    const moves: Readonly<Record<string, number>> = {
      ArrowDown: Math.min(last, now + 1),
      ArrowUp: Math.max(0, now - 1),
      Home: 0,
      End: last,
    };
    const next = moves[event.key];
    if (next !== undefined) setActive(next);
    else if (event.key === "Enter" || event.key === " ") pick(now);
    else if (event.key === "Escape" || event.key === "Backspace") setActive(null);
    else if (event.key === "Tab") {
      pick(now);
      return false; // The focus goes on as well
    } else if (event.key.length === 1) {
      const typed = type(event);
      setActive((before) => {
        return findName(
          options.map(({ name }) => name),
          typed,
          before ?? now,
        );
      });
    }
    return true;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (active !== null) {
      if (onOpenKey(event, active)) event.preventDefault();
    } else if (OPENING_KEYS.includes(event.key)) {
      setActive(chosen);
      event.preventDefault();
    }
  };
  return (
    <div className="choice">
      <span id={`${id}-label`}>{label}</span>
      <div className="choice-place">
        <div
          className="choice-value"
          role="combobox"
          tabIndex={0}
          aria-labelledby={`${id}-label`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={`${id}-list`}
          aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
          onKeyDown={onKeyDown}
          onClick={() => setActive(isOpen ? null : chosen)}
          onBlur={() => setActive(null)}
        >
          {options[chosen]?.name}
        </div>
        {isOpen && (
          <div className="choice-list frosted">
            <div role="listbox" id={`${id}-list`} aria-labelledby={`${id}-label`} ref={list}>
              {options.map(({ value: each, name }, place) => {
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: The keys go to the combobox, which keeps the focus
                  <div
                    key={each ?? ""}
                    id={`${id}-${place}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={place === chosen}
                    className={place === active ? "active" : ""}
                    dir="auto"
                    onPointerDown={(event) => event.preventDefault()}
                    onMouseDown={(event) => event.preventDefault()}
                    onPointerMove={() => setActive(place)}
                    onClick={() => {
                      pick(place);
                      onPicked?.();
                    }}
                  >
                    {name}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
