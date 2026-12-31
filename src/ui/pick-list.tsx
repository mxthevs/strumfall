import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { useMenuActions } from "./menu-actions";
import { useWheel } from "./use-wheel";

export type PickOption = { key: string; name: string; detail: string; icon?: ComponentChildren };
type PickListProps = {
  label: string;
  options: readonly PickOption[];
  picked: number;
  onMove: (index: number) => void;
  onChoose: (index: number) => void;
};

const optionId = (index: number) => `pick-${index}`;

/** A few big choices below each other. The keys and the wheel move, and Enter or a click chooses. */
export function PickList({ label, options, picked, onMove, onChoose }: PickListProps) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => list.current?.focus(), []);
  useEffect(() => list.current?.children[picked]?.scrollIntoView({ block: "nearest" }), [picked]);
  const last = options.length - 1;
  const moveBy = (by: number) => onMove(Math.min(last, Math.max(0, picked + by)));
  useWheel(list, moveBy);
  useMenuActions((action) => {
    if (action === "up") moveBy(-1);
    else if (action === "down") moveBy(1);
    else if (action === "first") onMove(0);
    else if (action === "last") onMove(last);
    else if (action === "choose") onChoose(picked);
    else return false;
    return true;
  });
  return (
    <div
      ref={list}
      className="pick-list"
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={optionId(picked)}
    >
      {options.map(({ key, name, detail, icon }, index) => {
        return (
          // biome-ignore lint/a11y/useKeyWithClickEvents: The list itself reacts to the keyboard
          // biome-ignore lint/a11y/useFocusableInteractive: The focus stays on the list, which names the picked option
          <div
            key={key}
            id={optionId(index)}
            role="option"
            aria-selected={index === picked}
            onClick={() => onChoose(index)}
          >
            {icon}
            <span className="name" dir="auto">
              {name}
            </span>
            <span className="detail">{detail}</span>
          </div>
        );
      })}
    </div>
  );
}
