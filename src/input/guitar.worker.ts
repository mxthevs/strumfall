// Reads the guitar away from the page, because a busy page makes WebHID and WebUSB up to 12 ms late (SPK-021).
import type { FromWorker, ToWorker } from "./guitar-messages";
import { fromHid, fromUsb, isGuitar } from "./pad-signals";
import { createWaiting } from "./waiting";

const send = (message: FromWorker) => postMessage(message);
const waiting = createWaiting();
let before: number | null = null;

async function find<Device extends DeviceFilter>(devices: DeviceList<Device> | undefined) {
  const all = (await devices?.getDevices()) ?? [];
  const found = all.find(isGuitar);
  if (!found) throw new DOMException("The worker sees no guitar", "NotFoundError");
  return found;
}

function handle(buttons: number | null, time: number) {
  if (buttons === null) return;
  waiting.read(time);
  if (buttons === before) return;
  before = buttons;
  send({ kind: "buttons", buttons, time: performance.timeOrigin + time });
}

async function readHid() {
  const device = await find(navigator.hid);
  if (!device.opened) await device.open();
  // Neither WebHID nor WebUSB says when a press happened, so the arrival counts
  device.oninputreport = ({ data }) => handle(fromHid(data), performance.now());
  send({ kind: "reading" });
}

async function readUsb() {
  const device = await find(navigator.usb);
  if (!device.opened) await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  // The part of the guitar that speaks like an Xbox 360 controller
  const found = device.configuration?.interfaces.find(({ alternate }) => {
    const { interfaceClass, interfaceSubclass, interfaceProtocol } = alternate;
    return interfaceClass === 255 && interfaceSubclass === 93 && interfaceProtocol === 1;
  });
  const endpoint = found?.alternate.endpoints.find(({ direction }) => direction === "in");
  if (!found || !endpoint) throw new DOMException("No Xbox-style interface", "NotSupportedError");
  await device.claimInterface(found.interfaceNumber);
  send({ kind: "reading" });
  for (;;) {
    const { data } = await device.transferIn(endpoint.endpointNumber, endpoint.packetSize);
    if (data) handle(fromUsb(data), performance.now());
  }
}

addEventListener("message", async ({ data: message }: MessageEvent<ToWorker>) => {
  if (message.kind === "measure again") {
    waiting.reset();
    return;
  }
  setInterval(() => send({ kind: "waiting", waiting: waiting.result() }), 1000);
  try {
    await (message.reader === "WebHID" ? readHid() : readUsb());
  } catch (error) {
    send({ kind: "ended", error: error instanceof DOMException ? error.name : "other" });
  }
});
