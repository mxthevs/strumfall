// The fields and the message of the calibration (SPEC-001, F-28 and F-29).
import { render } from "preact";
import { afterEach, expect, test } from "vitest";
import { createCalibrator } from "../src/app/calibrator";
import type { SettingsStore } from "../src/storage/settings-store";
import { CalibrationPanel } from "../src/ui/calibration-panel";

const root = document.body.appendChild(document.createElement("div"));
afterEach(() => render(null, root));

/** The panel with the real calibrator. Each save waits until the test ends it. */
function open() {
  const saves: { done: () => void; fail: () => void }[] = [];
  const store: SettingsStore = {
    read: async () => undefined,
    write: () => new Promise((done, fail) => saves.push({ done, fail: () => fail(new Error("no")) })),
    remove: async () => {},
  };
  let failures = 0;
  const calibrator = createCalibrator({
    store,
    onView: () => show(),
    onStoreFailed: () => failures++,
    onStart: () => {},
    songRate: () => 44100,
  });
  const show = () => render(<CalibrationPanel {...calibrator} view={calibrator.view} />, root);
  show();
  const field = root.querySelector("input");
  if (!field) throw new Error("no field");
  const enter = (value: string) => {
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const message = () => root.querySelector("[role=status]")?.textContent;
  return { calibrator, field, enter, message, saves, failures: () => failures };
}

const later = () => new Promise((done) => setTimeout(done, 100)); // Longer than two frames

test("typing right after a change is not undone", async () => {
  const { field, enter } = open();
  await later();
  enter("-39.5");
  field.value = "-40.5"; // Typed, and not entered yet
  await later();
  expect(field.value).toBe("-40.5");
});

test("a change from elsewhere reaches the field", () => {
  const { calibrator, field } = open();
  calibrator.set({ sound: -12 });
  expect(field.value).toBe("-12");
});

test("says that the change was saved only once the last one is", async () => {
  const { enter, message, saves } = open();
  enter("1");
  enter("2");
  saves[0]?.done();
  await later();
  expect(message()).toBe("");
  saves[1]?.done();
  await later();
  expect(message()).toBe("Saved in this browser.");
});

test("an earlier change that was not saved does not hide that the last one was", async () => {
  const { enter, message, saves, failures } = open();
  enter("1");
  enter("2");
  saves[1]?.done();
  await later();
  saves[0]?.fail();
  await later();
  expect(message()).toBe("Saved in this browser.");
  expect(failures()).toBe(1);
});
