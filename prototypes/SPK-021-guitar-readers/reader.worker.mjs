// Reads the guitar away from the page. Times are sent on the clock shared by all threads (time origin added).
import { readHid, readUsb } from "./readers.mjs";
let stop = null;
let reads = [];
let actions = [];
const shared = (time) => performance.timeOrigin + time;
onmessage = async ({ data: { command, way } }) => {
  try {
    if (command === "look") postMessage({ hid: "hid" in navigator, usb: "usb" in navigator });
    if (command === "start") {
      reads = []; actions = [];
      const [device] = await navigator[way].getDevices();
      if (!device) throw new Error("The worker sees no guitar");
      stop = await (way === "hid" ? readHid : readUsb)(device, (action) => actions.push({ ...action, time: shared(action.time) }), (time) => reads.push(shared(time)));
      postMessage({ started: true });
    }
    if (command === "stop") { await stop?.(); stop = null; postMessage({ reads, actions }); }
  } catch (error) { postMessage({ error: `${error.name}: ${error.message}` }); }
};
