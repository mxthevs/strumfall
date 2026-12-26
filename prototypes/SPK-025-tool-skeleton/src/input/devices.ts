import { buttons, type Control, repeat } from "../settings/defaults";
export type Press = { control: Control; time: number };

// Holding up or down repeats. Times are in seconds, so tests need no clock
export function createRepeater(emit: (press: Press) => void) {
  const held = new Map<Control, number>();
  return {
    set(control: Control, down: boolean, time: number) {
      if (!down) {
        held.delete(control);
        return;
      }
      if (held.has(control)) return;
      emit({ control, time });
      held.set(control, control === "up" || control === "down" ? time + repeat.first : Number.POSITIVE_INFINITY);
    },
    tick(time: number) {
      for (const [control, due] of held)
        if (time >= due) {
          emit({ control, time });
          held.set(control, time + repeat.next);
        }
    },
  };
}
// Reads every connected controller. The guitar appears here in Firefox
export function readControllers(set: (control: Control, down: boolean, time: number) => void): void {
  for (const pad of navigator.getGamepads()) {
    if (!pad) continue;
    const stick = pad.axes[1] ?? 0;
    for (const [i, control] of Object.entries(buttons))
      set(
        control,
        Boolean(pad.buttons[Number(i)]?.pressed) ||
          (control === "up" && stick < -0.6) ||
          (control === "down" && stick > 0.6),
        performance.now() / 1000,
      );
  }
}
// Edge and Chrome on Windows show the guitar only through WebHID, read in a worker (ADR-0012)
type Hid = { getDevices(): Promise<unknown[]>; requestDevice(options: { filters: object[] }): Promise<unknown[]> };
const hid = (): Hid | undefined => (navigator as { hid?: Hid }).hid;
export const needsChoosing = () => Boolean(hid());
export async function chooseGuitar(set: (control: Control, down: boolean, time: number) => void): Promise<boolean> {
  const devices = await hid()?.requestDevice({
    filters: [
      { vendorId: 0x1209, productId: 0x2882 },
      { usagePage: 1, usage: 5 },
      { usagePage: 1, usage: 4 },
    ],
  });
  if (!devices?.length) return false;
  const worker = new Worker(new URL("./guitar.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<{ control: Control; down: boolean }>) =>
    set(data.control, data.down, performance.now() / 1000);
  return true;
}
