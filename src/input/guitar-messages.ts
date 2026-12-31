import type { Waiting } from "./waiting";

/** The ways into the guitar that need a choice in the browser's list. */
export type ChosenReader = "WebHID" | "WebUSB";

export type ToWorker = { kind: "start"; reader: ChosenReader } | { kind: "measure again" };
/** Times are on the clock that all threads share: performance.timeOrigin + performance.now(). */
export type FromWorker =
  | { kind: "reading" }
  /** With the name of the browser's error, never its text. */
  | { kind: "ended"; error: string }
  /** The buttons that are down now, as bits. Sent when they change. */
  | { kind: "buttons"; buttons: number; time: number }
  | { kind: "waiting"; waiting: Waiting | null };
