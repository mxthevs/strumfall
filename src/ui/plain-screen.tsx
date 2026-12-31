import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { type KeyHint, KeyHints } from "./key-hints";
import { useMenuActions } from "./menu-actions";

const HINTS: readonly KeyHint[] = [
  { keys: "Tab", does: "Move" },
  { keys: "Esc", does: "Back" },
];

type PlainScreenProps = {
  title: string;
  status: string;
  /** Keys that work here in addition to those of every such screen. */
  moreHints?: readonly KeyHint[];
  back: () => void;
  children: ComponentChildren;
};

/** A screen of ordinary text and controls, which scrolls like a page. */
export function PlainScreen({ title, status, moreHints = [], back, children }: PlainScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useMenuActions((action) => {
    if (action === "back") back();
    return action === "back";
  });
  return (
    <div className="screen plain-screen">
      <header>
        <button type="button" onClick={back}>
          Back
        </button>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
      </header>
      <div className="scrolls">{children}</div>
      <KeyHints status={status} hints={[...moreHints, ...HINTS]} />
    </div>
  );
}
