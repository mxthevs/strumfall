import { expect, test, vi } from "vitest";
import { createKeptSettings } from "../../src/app/kept-settings";
import { createSetlistSettings } from "../../src/app/setlist-settings";
import { STANDARD_CHOICE, STANDARD_VIEW } from "../../src/library/setlist-view";
import { keepInMemory } from "../../src/storage/in-memory";

test("order, filters, and the last song are there the next time (AC-7)", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  const saved = keepInMemory();
  const open = () => {
    return createSetlistSettings(
      createKeptSettings(saved, () => {}),
      () => {},
    );
  };
  const first = open();
  await first.load();
  expect(first.state).toEqual({ view: STANDARD_VIEW, choice: STANDARD_CHOICE });
  first.changeView({ order: "year", genre: "Rock" });
  for (const songId of ["1", "2", "3"]) first.changeChoice({ songId });
  expect(await saved.read("setlist-choice")).toBeUndefined(); // Not at every step through the list
  await vi.runAllTimersAsync();
  const second = open();
  await second.load();
  expect(second.state.view).toMatchObject({ order: "year", genre: "Rock" });
  expect(second.state.choice.songId).toBe("3");
  second.changeChoice({ songId: "4" });
  second.forget();
  await vi.runAllTimersAsync();
  expect(second.state.choice).toEqual(STANDARD_CHOICE);
  expect(await saved.read("setlist-choice")).toMatchObject({ songId: "3" }); // Nothing is written after a deletion
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
