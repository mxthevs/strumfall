// The steps of the calibration. The songs are played by a test that decides how they end. The check page
// tests/pages/calibration/ covers the songs themselves, on the real clocks.
import { beforeEach, expect, test, vi } from "vitest";
import type { playCalibrationSong } from "../../src/app/calibration-song";
import { createCalibrator } from "../../src/app/calibrator";
import { type PlaySettings, STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";

type SongOptions = Parameters<typeof playCalibrationSong>[0];
const { songs, outputs } = vi.hoisted(() => {
  return { songs: [] as SongOptions[], outputs: { isRunning: true } };
});
vi.mock("../../src/app/calibration-song", () => {
  return {
    LEAD_BEATS: 4,
    playCalibrationSong(options: SongOptions) {
      songs.push(options);
      return { strum: () => {}, stop: () => {} };
    },
  };
});
vi.mock("../../src/audio/output", () => {
  return {
    openOutput() {
      const context = { state: outputs.isRunning ? "running" : "suspended" };
      return { context, started: Promise.resolve(outputs.isRunning) };
    },
    catchUp: async () => {},
    closeOutput: () => {},
  };
});
beforeEach(() => {
  songs.length = 0;
  outputs.isRunning = true;
});

const BEATS = Array.from({ length: 24 }, (_, i) => 2900 + i * 600);

function open({ isDrawable = true } = {}) {
  let settings: PlaySettings = { ...STANDARD_PLAY_SETTINGS, timing: -10, picture: 7 };
  const changeSettings = vi.fn((change: Partial<PlaySettings>) => {
    settings = { ...settings, ...change };
  });
  const picture = {
    ...{ canvas: document.createElement("canvas"), prepare: async () => isDrawable },
    ...{ draw: vi.fn(), close: vi.fn() },
  };
  let losePicture = () => {};
  const openPicture = (onLost: () => void) => {
    losePicture = onLost;
    return picture;
  };
  const calibrator = createCalibrator({
    ...{ settings: () => settings, changeSettings, openPicture, onChange: () => {} },
  });
  const { actions } = calibrator;
  const stage = () => calibrator.state?.stage;
  const begin = async () => {
    const before = songs.length;
    actions.begin();
    await vi.waitFor(() => expect(songs.length).toBe(before + 1));
  };
  return {
    ...{ calibrator, actions, stage, begin, changeSettings, picture, settings: () => settings },
    losePicture: () => losePicture(),
    /** Whole songs with strums that are this late. */
    async play(...delays: number[]) {
      for (const delay of delays) {
        await begin();
        songs.at(-1)?.onEnd(
          BEATS.map((beat) => beat + delay),
          BEATS,
        );
      }
    },
  };
}

test("three songs that agree end the test, and the value is used only when it is accepted (AC-13, AC-14)", async () => {
  const { actions, play, stage, changeSettings, settings, calibrator } = open();
  expect(calibrator.state).toBeNull();
  actions.open();
  expect(stage()).toEqual({ kind: "ready", number: 1, songs: 3, note: null });
  await play(-40, -50);
  expect(stage()).toEqual({ kind: "ready", number: 3, songs: 3, note: null });
  await play(-42);
  expect(stage()).toEqual({ kind: "result", value: -42, before: -10, spread: 10, isAccepted: false });
  expect(changeSettings).not.toHaveBeenCalled();
  actions.accept();
  expect(settings()).toMatchObject({ timing: -42, picture: 7 });
  expect(stage()).toMatchObject({ isAccepted: true });
  actions.goOnWithPicture();
  await play(20, 25, 30);
  expect(stage()).toMatchObject({ value: 67, before: 7 });
  actions.accept();
  expect(settings()).toMatchObject({ timing: -42, picture: 67 });
});

test("two more songs follow if three do not agree (AC-13)", async () => {
  const { actions, play, stage } = open();
  actions.open();
  await play(0, 31, 5);
  expect(stage()).toMatchObject({ kind: "ready", number: 4, songs: 5 });
  await play(5, 6);
  expect(stage()).toMatchObject({ kind: "result", value: 5, spread: 31 });
});

test("a result that is not used, and leaving, change nothing (AC-14)", async () => {
  const { actions, play, calibrator, changeSettings, picture } = open();
  actions.open();
  await play(50, 50, 50);
  actions.leave();
  expect(calibrator.state).toBeNull();
  actions.accept();
  expect(changeSettings).not.toHaveBeenCalled();
  actions.open();
  await play(50, 50, 50);
  actions.goOnWithPicture();
  await play(50);
  actions.leave();
  expect(picture.close).toHaveBeenCalledOnce();
  expect(changeSettings).not.toHaveBeenCalled();
});

test("a song with too few strums is repeated (AC-13)", async () => {
  const { actions, begin, stage } = open();
  actions.open();
  await begin();
  songs[0]?.onEnd(BEATS.slice(0, 17), BEATS);
  expect(stage()).toMatchObject({ number: 1, note: { what: "Only 17 of 24 beats had a strum." } });
});

test("whatever interrupts a song, it begins again, and finished songs stay (AC-16)", async () => {
  const { calibrator, actions, play, begin, stage, losePicture } = open();
  actions.open();
  await play(5);
  const causes = [
    () => songs.at(-1)?.onStopped("devices-changed"),
    () => calibrator.pause("guitar-disconnected"),
    () => calibrator.take({ kind: "pause", time: 0 }, "guitar"),
    actions.stopSong,
  ];
  for (const interrupt of causes) {
    await begin();
    expect(calibrator.isPlaying).toBe(true);
    interrupt();
    expect(calibrator.isPlaying).toBe(false);
    expect(stage()).toMatchObject({ kind: "ready", number: 2, note: { what: expect.any(String) } });
  }
  await play(5, 5);
  actions.goOnWithPicture();
  await begin();
  losePicture();
  expect(stage()).toMatchObject({ kind: "ready", number: 1, note: { what: expect.stringContaining("drawing") } });
});

test("says why a song cannot begin, and can try again", async () => {
  const { actions, begin, play, stage } = open({ isDrawable: false });
  actions.open();
  outputs.isRunning = false;
  actions.begin();
  await vi.waitFor(() => expect(stage()).toMatchObject({ kind: "failed" }));
  outputs.isRunning = true;
  await begin();
  songs.at(-1)?.onEnd(BEATS, BEATS);
  await play(0, 0);
  actions.goOnWithPicture();
  actions.begin();
  await vi.waitFor(() => {
    expect(stage()).toMatchObject({ kind: "failed", problem: { what: expect.stringContaining("cannot draw") } });
  });
});

test("a calibration that is left while the sound starts plays nothing", async () => {
  const { actions, calibrator } = open();
  actions.open();
  actions.begin();
  actions.leave();
  await new Promise((done) => setTimeout(done, 20));
  expect(songs).toEqual([]);
  expect(calibrator.state).toBeNull();
});
