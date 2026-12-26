// A made-up guitar for testing the page without the real one. It sends updates every 3 ms, like the real guitar.
import { controls } from "./readers.mjs";
const way = new URLSearchParams(location.search).get("simulate"); // hid, usb, gamepad, or double
let pressed = 0;
let whammy = 0;
const has = (name) => Boolean(pressed & (1 << controls.indexOf(name)));
const packets = {
  hid() { const v = new DataView(new ArrayBuffer(16)); v.setUint8(6, has("green") * 1 | has("red") * 2 | has("blue") * 4 | has("yellow") * 8 | has("orange") * 16); v.setUint8(8, has("strum up") ? 1 : has("strum down") ? 5 : 0); v.setUint16(2, whammy * 65535, true); return v; },
  usb() { const v = new DataView(new ArrayBuffer(20)); v.setUint8(3, has("green") * 16 | has("red") * 32 | has("blue") * 64 | has("yellow") * 128 | has("orange") * 1); v.setUint8(2, has("strum up") * 1 | has("strum down") * 2); v.setInt16(10, whammy * 65535 - 32768, true); return v; },
};
const ids = { vendorId: 0x1209, productId: 0x2882 };
const define = (name, value) => Object.defineProperty(navigator, name, { value, configurable: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
if (way === "gamepad") {
  const order = ["green", "red", "blue", "yellow", "orange", ...Array(7).fill(""), "strum up", "strum down"];
  define("getGamepads", () => [{ id: "Simulated", index: 0, mapping: "standard", timestamp: performance.now(), axes: [0, 0, whammy * 2 - 1], buttons: order.map((name) => ({ pressed: name !== "" && has(name) })) }]);
  pressed = 1;
  setTimeout(() => { pressed = 0; }, 100);
} else {
  define("getGamepads", () => []);
  const device = { ...ids, opened: false, configuration: { interfaces: [{ interfaceNumber: 1, alternate: { interfaceClass: 255, interfaceSubclass: 93, interfaceProtocol: 1, endpoints: [{ direction: "in", endpointNumber: 1, packetSize: 32 }] } }] },
    async open() { this.opened = true; this.timer = setInterval(() => { const event = { data: packets.hid(), timeStamp: performance.now() }; this.oninputreport?.(event); if (way === "double") this.oninputreport?.({ ...event, data: new DataView(new ArrayBuffer(16)) }); }, 3); },
    async close() { this.opened = false; clearInterval(this.timer); }, async claimInterface() {}, async transferIn() { await wait(3); return { data: packets.usb() }; } };
  let known = location.search.includes("again");
  const list = { getDevices: async () => (known ? [device] : []), requestDevice: async () => { known = true; return way === "usb" ? device : [device]; } };
  if (way === "usb") { define("usb", list); Object.defineProperty(navigator, "userAgent", { value: `${navigator.userAgent} Mac` }); } else define("hid", list);
}
let started = 0;
globalThis.giveUp = () => performance.now() - started > (way === "double" ? 400 : 1500);
globalThis.simulated = async (step) => {
  started = performance.now();
  if (step.whammy) { for (let i = 1; i <= 20; i += 1) { whammy = i / 20; await wait(5); } for (let i = 19; i >= 0; i -= 1) { whammy = i / 20; await wait(5); } return; }
  for (let n = 0; n < (step.times ?? 1); n += 1) { for (const control of step.controls) { pressed |= 1 << controls.indexOf(control); await wait(8); } await wait(20); pressed = 0; await wait(20); }
};
const { check } = await import("./page.mjs");
globalThis.movementsOnly = way === "double";
globalThis.check = check;
