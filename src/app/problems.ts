// Turns problems into log entries and into messages for the player (SPEC-002, F-6 to F-10).
import type { Message } from "../ui/messages";
import type { Code, Log, Numbers, Part } from "./log";
import { MESSAGES } from "./messages";

export function createProblems(log: Log, onChange: (messages: readonly Message[]) => void) {
  // One message for each kind, with a count, so that a repeating problem cannot fill the page
  const open = new Map<string, Message>();
  const close = (id: string) => {
    if (open.delete(id)) onChange([...open.values()]);
  };
  return {
    report<P extends Part>(part: P, code: Code<P>, numbers?: Numbers) {
      log.add(part, code, numbers);
      const id = `${part}: ${code}`;
      open.set(id, { ...MESSAGES[part][code], id, count: (open.get(id)?.count ?? 0) + 1 });
      onChange([...open.values()]);
    },
    /** The problem is over, so its message goes away without the player. */
    solve: <P extends Part>(part: P, code: Code<P>) => close(`${part}: ${code}`),
    close,
  };
}
export type Problems = ReturnType<typeof createProblems>;
