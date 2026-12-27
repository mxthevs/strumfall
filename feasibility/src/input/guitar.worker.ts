// Reads the guitar away from the page, because a busy page makes WebHID and WebUSB up to 12 ms late (SPK-021).
import { createComparison, fromHid, fromUsb, guitar, knownHidBits } from "./layout";
import { createSearch } from "./unknown-signals";
import { createWaiting } from "./waiting";
import type { FromWorker, ToWorker } from "./worker-messages";

const send = (message: FromWorker) => postMessage(message);
const waiting = createWaiting();
const compare = createComparison((action) => {
  send({ kind: "action", action: { ...action, time: performance.timeOrigin + action.time } });
});

async function find<Device extends DeviceFilter>(devices: DeviceList<Device> | undefined) {
  const all = (await devices?.getDevices()) ?? [];
  const found = all.find(({ vendorId, productId }) => {
    return vendorId === guitar.vendorId && productId === guitar.productId;
  });
  if (!found) throw new DOMException("The worker sees no guitar", "NotFoundError");
  return found;
}

function handle(pressed: number | null, time: number) {
  if (pressed === null) return;
  waiting.read(time);
  compare(pressed, time);
}

const search = createSearch(knownHidBits, (signal) => send({ kind: "unknown signal", signal }));

async function readHid() {
  const device = await find(navigator.hid);
  if (!device.opened) await device.open();
  // Neither WebHID nor WebUSB says when a press happened, so the arrival counts
  device.oninputreport = ({ data }) => {
    handle(fromHid(data), performance.now());
    search.read(data);
  };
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
    search.again();
    return;
  }
  setInterval(() => send({ kind: "waiting", waiting: waiting.result() }), 1000);
  try {
    await (message.reader === "WebHID" ? readHid() : readUsb());
  } catch (error) {
    send({ kind: "ended", error: error instanceof DOMException ? error.name : "other" });
  }
});
