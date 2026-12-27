import type { Action } from "./action";
import type { UnknownSignal } from "./unknown-signals";
import type { Waiting } from "./waiting";

export type ChosenReader = "WebHID" | "WebUSB";

export type ToWorker = { kind: "start"; reader: ChosenReader } | { kind: "measure again" };
/** Times are on the clock that all threads share: performance.timeOrigin + performance.now(). */
export type FromWorker =
  | { kind: "reading" }
  | { kind: "ended"; error: string }
  | { kind: "action"; action: Action }
  | { kind: "waiting"; waiting: Waiting | null }
  | { kind: "unknown signal"; signal: UnknownSignal };
