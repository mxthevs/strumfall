// Copied from SPK-021, so that this folder runs by itself.
// Turns three ways of reading the owner's guitar into the same actions. Runs on the page and in a worker.
// An action is { control, down, time } or { control: "whammy", value, time }, with time on this thread's performance.now() clock.
export const controls = ["green", "red", "yellow", "blue", "orange", "strum up", "strum down"];

// Layouts found in SPK-004. Each returns the pressed controls as bits in the order above, and the whammy bar from 0 to 1
const bits = (values) => values.reduce((all, value, i) => all | (value ? 1 << i : 0), 0);
export const layouts = {
  hid: (view) => ({
    pressed: bits([view.getUint8(6) & 1, view.getUint8(6) & 2, view.getUint8(6) & 8, view.getUint8(6) & 4, view.getUint8(6) & 16, [8, 1, 2].includes(view.getUint8(8)), [4, 5, 6].includes(view.getUint8(8))]),
    whammy: view.getUint16(2, true) / 65535,
  }),
  usb: (view) => ({
    pressed: bits([view.getUint8(3) & 16, view.getUint8(3) & 32, view.getUint8(3) & 128, view.getUint8(3) & 64, view.getUint8(3) & 1, view.getUint8(2) & 1, view.getUint8(2) & 2]),
    whammy: (view.getInt16(10, true) + 32768) / 65535,
  }),
  gamepad: ({ buttons, axes }) => ({ pressed: bits([0, 1, 3, 2, 4, 12, 13].map((i) => buttons[i]?.pressed)), whammy: ((axes[2] ?? -1) + 1) / 2 }),
};

// Compares each reading with the one before, so that a control counts once however often it is reported
export function createTracker(emit) {
  let before = null;
  let whammy = 0;
  return (state, time) => {
    const changed = before === null ? 0 : before ^ state.pressed; // What is already held at the start is not a press
    for (let i = 0; i < controls.length; i += 1) if (changed & (1 << i)) emit({ control: controls[i], down: Boolean(state.pressed & (1 << i)), time });
    before = state.pressed;
    if (Math.abs(state.whammy - whammy) > 1 / 128 || (state.whammy !== whammy && (state.whammy === 0 || state.whammy === 1))) { whammy = state.whammy; emit({ control: "whammy", value: whammy, time }); }
  };
}

// Each reader calls onRead(time) for every update it gets, so that gaps can be measured, and returns a function that stops it
export function readGamepad(index, emit, onRead = () => {}) {
  const track = createTracker(emit);
  let last = null;
  const timer = setInterval(() => {
    const pad = navigator.getGamepads()[index];
    if (!pad) return;
    const now = performance.now();
    onRead(now);
    if (pad.timestamp === last) return;
    last = pad.timestamp;
    track(layouts.gamepad(pad), now);
  }, 4);
  return async () => clearInterval(timer);
}
export async function readHid(device, emit, onRead = () => {}) {
  const track = createTracker(emit);
  if (!device.opened) await device.open();
  device.oninputreport = (event) => {
    if (event.data.byteLength < 9) return;
    onRead(event.timeStamp, performance.now());
    track(layouts.hid(event.data), event.timeStamp);
  };
  return async () => { device.oninputreport = null; await device.close(); };
}
export async function readUsb(device, emit, onRead = () => {}, onEnd = () => {}) {
  const track = createTracker(emit);
  if (!device.opened) await device.open();
  if (!device.configuration) await device.selectConfiguration(1);
  const found = device.configuration.interfaces.find(({ alternate: { interfaceClass, interfaceSubclass, interfaceProtocol } }) => interfaceClass === 255 && interfaceSubclass === 93 && interfaceProtocol === 1);
  if (!found) throw new Error("No Xbox-style interface");
  await device.claimInterface(found.interfaceNumber);
  const input = found.alternate.endpoints.find(({ direction }) => direction === "in");
  let stopped = false;
  const loop = (async () => {
    try {
      while (!stopped) {
        const { data } = await device.transferIn(input.endpointNumber, input.packetSize);
        const now = performance.now(); // WebUSB gives no time of its own
        if (!data || data.byteLength < 12 || data.getUint8(0) !== 0) continue; // Other messages, such as the state of lights
        onRead(now);
        track(layouts.usb(data), now);
      }
    } catch (error) { if (!stopped) onEnd(error); }
  })();
  return async () => { stopped = true; await device.close(); await loop; };
}
