// Reads the guitar away from the page and sends every action at once. Times are on the clock shared by all threads.
import { readHid, readUsb } from "./readers.mjs";
onmessage = async ({ data: { way } }) => {
  try {
    const [device] = await navigator[way].getDevices();
    if (!device) throw new Error("The worker sees no guitar");
    await (way === "hid" ? readHid : readUsb)(device, (action) => { if (action.control !== "whammy") postMessage({ action: { ...action, time: performance.timeOrigin + action.time } }); });
    postMessage({ started: true });
  } catch (error) { postMessage({ error: `${error?.name}: ${error?.message}` }); }
};
