/** The ways into the guitar that need a choice in the browser's list. */
export type ChosenReader = "WebHID" | "WebUSB";

/** Begins to read. */
export type ToWorker = { reader: ChosenReader };
/** Times are on the clock that all threads share: performance.timeOrigin + performance.now(). */
export type FromWorker =
  | { kind: "reading" }
  /** It could not begin, or the guitar is gone. */
  | { kind: "ended" }
  /** The buttons that are down now, as bits. Sent when they change. */
  | { kind: "buttons"; buttons: number; time: number };
