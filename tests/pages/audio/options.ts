import imitatingWorker from "./imitating.worker.ts?worker&url";
import { imitateSafari } from "./safari-decoding";

export const query = new URLSearchParams(location.search);
if (query.has("imitate")) {
  imitateSafari({ alsoWhenMeasuring: !query.has("assume") });
  const Original = Worker;
  globalThis.Worker = class extends Original {
    constructor() {
      super(imitatingWorker, { type: "module" });
    }
  };
}
