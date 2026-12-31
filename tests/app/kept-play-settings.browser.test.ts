import { afterEach, expect, test, vi } from "vitest";
import { createKeptPlaySettings } from "../../src/app/kept-play-settings";
import { createKeptSettings } from "../../src/app/kept-settings";
import { createResolutionMemory } from "../../src/app/resolution-memory";
import { STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";
import { keepInMemory } from "../../src/storage/in-memory";

afterEach(() => vi.useRealTimers());

test("play settings are kept for the next visit, and values that cannot be read become the defaults (AC-12)", async () => {
  vi.useFakeTimers();
  const saved = keepInMemory();
  const onNotUnderstood = vi.fn();
  const visit = async () => {
    const settings = createKeptPlaySettings(createKeptSettings(saved, onNotUnderstood), () => {});
    await settings.load();
    return settings;
  };
  const first = await visit();
  expect(first.state).toEqual(STANDARD_PLAY_SETTINGS);
  first.change({ volume: 30 });
  first.change({ timing: -40 });
  await vi.advanceTimersByTimeAsync(1000);
  expect((await visit()).state).toEqual({ ...STANDARD_PLAY_SETTINGS, volume: 30, timing: -40 });
  await saved.write("play", { volume: "loud" });
  expect((await visit()).state).toEqual(STANDARD_PLAY_SETTINGS);
  expect(onNotUnderstood).toHaveBeenCalledOnce();
});

test("a measured resolution is kept, and one that went down counts only until the page is closed", async () => {
  const saved = keepInMemory();
  const onNotUnderstood = vi.fn();
  const visit = async () => {
    const memory = createResolutionMemory(createKeptSettings(saved, onNotUnderstood));
    await memory.load();
    return memory;
  };
  const measured = { level: "high", width: 1920, height: 1080 } as const;
  const first = await visit();
  expect(first.known).toBeNull();
  first.keep(measured);
  expect((await visit()).known).toEqual(measured);
  first.lower({ ...measured, height: 720 });
  expect(first.known?.height).toBe(720);
  await vi.waitFor(async () => expect((await visit()).known).toBeNull());
  expect(onNotUnderstood).not.toHaveBeenCalled();
});
