type Device = { open(): Promise<void>; oninputreport: ((event: { data: DataView }) => void) | null };
const names = ["green", "red", "yellow", "blue", "orange", "up", "down"] as const;
let before = names.map(() => false);
// Layout of the owner's guitar, from SPK-021
const read = (view: DataView) => {
  const frets = view.getUint8(6),
    hat = view.getUint8(8);
  return [frets & 1, frets & 2, frets & 8, frets & 4, frets & 16]
    .map(Boolean)
    .concat([8, 1, 2].includes(hat), [4, 5, 6].includes(hat));
};
const start = async () => {
  const [device] = await (navigator as unknown as { hid: { getDevices(): Promise<Device[]> } }).hid.getDevices();
  if (!device) throw new Error("The worker sees no guitar");
  await device.open();
  device.oninputreport = ({ data }) => {
    if (data.byteLength < 9) return;
    const now = read(data);
    names.forEach((control, i) => {
      if (now[i] !== before[i]) postMessage({ control, down: now[i] });
    });
    before = now;
  };
};
await start();

export {}; // Makes this file a module
