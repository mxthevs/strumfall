// A song with a sound and a clock that the test moves, so that each moment can be reached exactly.
import { afterEach, expect, test, vi } from "vitest";
import { createSongSession } from "../../src/app/song-session";
import type { StartFailure } from "../../src/audio/audio-codes";
import type { Playback, PlayOptions } from "../../src/audio/playback";
import type { ReadySong } from "../../src/audio/song-sound";
import type { Fret, Note } from "../../src/chart/chart";
import type { HighwayMoment } from "../../src/rendering/highway/highway-state";
import type { DeviceKind } from "../../src/settings/controls";
import { STANDARD_PLAY_SETTINGS } from "../../src/settings/play-settings";

const cleanUp: (() => void)[] = [];
afterEach(() => {
  for (const each of cleanUp.splice(0)) each();
  vi.restoreAllMocks();
});

const note = (seconds: number, fret: Fret, length = 0): Note => {
  const at = { tick: seconds * 384, seconds };
  return { ...at, type: "strum", frets: [{ fret, end: { tick: at.tick, seconds: seconds + length } }] };
};

type Played = Pick<PlayOptions, "from" | "silence" | "onInterrupted">;
function open(notes: readonly Note[], { offsetMs = 0, seconds = 5, failure = null as StartFailure | null } = {}) {
  let time = 0; // What is heard now
  let isOver = true;
  let isDrawable = true;
  let nextFailure = failure;
  const played: Played[] = [];
  const moments: HighwayMoment[] = [];
  const settings = { ...STANDARD_PLAY_SETTINGS };
  const held = [false, false, false, false, false];
  const pauseSound = () => {
    if (isOver) return null;
    isOver = true;
    return Math.max(time, played.at(-1)?.from ?? 0);
  };
  const playback: Playback = {
    beginFrame: 0,
    update: () => (isOver ? null : time),
    pause: pauseSound,
    stop: () => pauseSound(),
  };
  const ready: ReadySong = {
    ...{ seconds, rate: 48_000, wholeFiles: 0 },
    async play(options) {
      played.push(options);
      time = options.from - options.silence;
      isOver = false;
      return playback;
    },
  };
  const sound = {
    start: vi.fn(async () => nextFailure ?? ready),
    stop: vi.fn(() => void pauseSound()),
    close: vi.fn(),
  };
  const picture = {
    prepare: vi.fn(async (_: boolean) => isDrawable),
    stopPreparing: vi.fn(),
    draw(moment: HighwayMoment) {
      moments.push({ ...moment, verdicts: [...moment.verdicts], held: [...moment.held] });
    },
    close: vi.fn(),
  };
  const stages: string[] = [];
  const session = createSongSession({
    playable: { notes, offsetMs, stars: notes.map(() => false), beats: [] },
    ...{ sound, picture, settings: () => ({ ...settings }), held: () => held, isCalm: () => false },
    onChange() {
      if (stages.at(-1) !== session.stage.kind) stages.push(session.stage.kind);
    },
  });
  cleanUp.push(session.close);
  const reach = async (next: number) => {
    time = next;
    const drawn = moments.length;
    // Two frames: one may have begun before
    await vi.waitFor(() => {
      if (!isOver) expect(moments.length).toBeGreaterThan(drawn + 1);
    });
  };
  return {
    ...{ session, sound, picture, played, moments, settings, held, stages, reach },
    playing: () => vi.waitFor(() => expect(session.stage.kind).toBe("playing")),
    /** By the time in the event, however late it comes. */
    press(fret: 1 | 2 | 3 | 4 | 5, device: DeviceKind = "keyboard") {
      session.take({ kind: "fret down", fret, time: performance.now() }, device);
      session.take({ kind: "fret up", fret, time: performance.now() }, device);
    },
    strum: () => session.take({ kind: "strum", time: performance.now() }, "guitar"),
    interrupt: (at: number) => {
      isOver = true;
      played.at(-1)?.onInterrupted({ code: "devices-changed", at, jumpMs: null });
    },
    refuseDrawing: () => {
      isDrawable = false;
    },
    recover: () => {
      nextFailure = null;
    },
  };
}
const lastDrawn = ({ moments }: ReturnType<typeof open>) => {
  const moment = moments.at(-1);
  if (!moment) throw new Error("Nothing was drawn");
  return moment;
};

test("begins after three seconds, with the notes at their time in the audio, also with an offset (AC-1)", async () => {
  const song = open([note(1, 1)], { offsetMs: 200 });
  song.session.begin();
  expect(song.sound.start).toHaveBeenCalledOnce(); // Already in the click
  await song.playing();
  expect(song.played[0]).toMatchObject({ from: 0, silence: 3 });
  await song.reach(1.2);
  expect(lastDrawn(song).seconds).toBeCloseTo(1);
});

test("a note before the audio lets the song begin earlier (AC-1)", async () => {
  const song = open([note(0.5, 1)], { offsetMs: -800 });
  song.session.begin();
  await song.playing();
  expect(song.played[0]?.from).toBeCloseTo(-0.3);
});

test("says why it does not start, and can try again (AC-2, AC-3)", async () => {
  const song = open([note(1, 1)], { failure: "output-did-not-start" });
  song.session.begin();
  await vi.waitFor(() => {
    expect(song.session.stage).toEqual({ kind: "failed", failure: "output-did-not-start" });
  });
  song.recover();
  song.session.begin();
  await song.playing();
});

test("without a picture, there is no sound either (AC-2)", async () => {
  const song = open([note(1, 1)]);
  song.refuseDrawing();
  song.session.begin();
  await vi.waitFor(() => expect(song.session.stage).toEqual({ kind: "failed", failure: "could-not-draw" }));
  expect(song.played).toHaveLength(0);
  expect(song.sound.stop).toHaveBeenCalled();
});

test("ends with what was judged, and playing again begins with nothing (AC-10)", async () => {
  const song = open([note(1, 1), note(2, 2), note(3, 3)]);
  song.session.begin();
  await song.playing();
  await song.reach(1);
  song.press(1);
  await song.reach(2);
  song.press(2);
  expect(song.session.combo).toBe(2);
  await song.reach(4);
  await song.reach(5.5);
  await vi.waitFor(() => expect(song.session.stage.kind).toBe("over"));
  const { stage } = song.session;
  if (stage.kind !== "over") throw new Error("The song is not over");
  expect(stage.result).toMatchObject({ notes: 3, hits: 2, longestCombo: 2, wrongStrums: 0, timing: 0 });
  expect(Math.abs(stage.result.averageMs ?? 100)).toBeLessThan(50);
  expect(song.sound.close).toHaveBeenCalledOnce();
  song.session.beginAgain();
  await song.playing();
  expect(song.session.combo).toBe(0);
  expect(song.played.at(-1)).toMatchObject({ from: 0, silence: 3 });
});

test("goes back one second after a pause, and judges nothing twice or before its place (AC-8)", async () => {
  const song = open([note(1, 1), note(2, 2), note(3, 3)]);
  song.session.begin();
  await song.playing();
  await song.reach(1);
  song.press(1);
  await song.reach(1.8);
  song.session.pause("player");
  expect(song.session.stage).toEqual({ kind: "paused", cause: "player" });
  const drawn = song.moments.length;
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  expect(song.moments).toHaveLength(drawn); // The picture stands still
  song.session.begin();
  await song.playing();
  expect(song.picture.prepare).toHaveBeenLastCalledWith(true);
  expect(song.played.at(-1)?.from).toBeCloseTo(0.8);
  expect(song.played.at(-1)?.silence).toBe(0.5);
  await song.reach(1);
  song.press(1); // It was hit before the pause
  song.strum();
  expect(song.session.combo).toBe(1);
  await song.reach(1.2);
  song.session.pause("player"); // Before the place of the first
  song.session.begin();
  await song.playing();
  expect(song.played.at(-1)?.from).toBeCloseTo(0.8);
  await song.reach(2);
  song.press(2);
  expect(song.session.combo).toBe(2);
});

test.each(["hidden", "guitar-disconnected", "picture-lost"] as const)("pauses once: %s (AC-9)", async (cause) => {
  const song = open([note(1, 1)]);
  song.session.begin();
  await song.playing();
  await song.reach(0.5);
  song.session.pause(cause);
  song.session.pause("player");
  expect(song.session.stage).toEqual({ kind: "paused", cause });
});

test("a sound device that changes pauses the song at the place that was heard (AC-9)", async () => {
  const song = open([note(1, 1)]);
  song.session.begin();
  await song.playing();
  song.interrupt(2.5);
  expect(song.session.stage).toEqual({ kind: "paused", cause: "devices-changed" });
  song.session.begin();
  await song.playing();
  expect(song.played.at(-1)?.from).toBe(1.5);
});

test("a guitar that is gone before the song begins pauses it at its beginning (AC-9)", async () => {
  const song = open([note(1, 1)]);
  song.session.begin();
  song.session.pause("guitar-disconnected");
  await vi.waitFor(() => {
    expect(song.session.stage).toEqual({ kind: "paused", cause: "guitar-disconnected" });
  });
  song.session.begin();
  await song.playing();
  expect(song.played.at(-1)).toMatchObject({ from: 0, silence: 3 });
});

test("the guitar pauses and continues (F-24)", async () => {
  const song = open([note(1, 1)]);
  song.session.begin();
  await song.playing();
  song.session.take({ kind: "pause", time: 0 }, "guitar");
  expect(song.session.stage.kind).toBe("paused");
  song.session.take({ kind: "pause", time: 0 }, "guitar");
  await song.playing();
});

test("Optional Strumming is for the keyboard only, and counts from the next start (AC-12)", async () => {
  const song = open([note(1, 1), note(2, 2), note(3, 3)]);
  song.session.begin();
  await song.playing();
  await song.reach(1);
  song.press(1, "guitar");
  expect(song.session.combo).toBe(0);
  song.press(1);
  expect(song.session.combo).toBe(1);
  song.settings.hasOptionalStrumming = false;
  await song.reach(1.9);
  song.session.pause("player");
  song.session.begin();
  await song.playing();
  await song.reach(2);
  song.press(2);
  expect(song.session.combo).toBe(1);
});

test("the timing is subtracted from every press (AC-12)", async () => {
  const song = open([note(1, 1)]);
  song.settings.timing = -100;
  song.session.begin();
  await song.playing();
  await song.reach(0.9);
  song.press(1);
  expect(song.session.combo).toBe(1);
});

test("a fret that is held during the silence counts as held", async () => {
  const song = open([note(1, 1)]);
  song.held[0] = true;
  song.session.begin();
  await song.playing();
  await song.reach(1);
  song.strum();
  expect(song.session.combo).toBe(1);
});

test("leaving while it prepares, plays, or stands still leaves nothing behind (AC-11)", async () => {
  for (const moment of ["preparing", "playing", "paused"] as const) {
    const song = open([note(1, 1)]);
    song.session.begin();
    if (moment !== "preparing") await song.playing();
    if (moment === "paused") song.session.pause("player");
    song.session.close();
    const drawn = song.moments.length;
    await new Promise((done) => setTimeout(done, 60));
    expect(song.moments).toHaveLength(drawn);
    expect(song.sound.close).toHaveBeenCalled();
    expect(song.picture.close).toHaveBeenCalled();
    if (moment === "preparing") expect(song.played).toHaveLength(0);
  }
});

test("the picture value draws notes earlier, and changes no judging (SPEC-010, AC-15)", async () => {
  const song = open([note(1, 1)]);
  song.settings.picture = 40;
  song.session.begin();
  await song.playing();
  await song.reach(1);
  expect(lastDrawn(song).seconds).toBeCloseTo(1.04);
  song.press(1);
  await song.reach(5);
  await vi.waitFor(() => expect(song.session.stage).toMatchObject({ kind: "over", result: { hits: 1 } }));
  const { stage } = song.session;
  expect(stage.kind === "over" && Math.abs(stage.result.averageMs ?? 99)).toBeLessThan(30); // A frame or two, and not the 40 of the picture
});

test("Lefty Flip turns the lanes when the song goes on, and the same fret still hits (SPEC-010, AC-11)", async () => {
  const song = open([note(1, 1)]);
  song.session.begin();
  await song.playing();
  await song.reach(0.5);
  expect(lastDrawn(song).song.isMirrored).toBe(false);
  song.session.pause("player");
  song.settings.isLefty = true;
  song.session.begin();
  await song.playing();
  await song.reach(1);
  expect(lastDrawn(song).song.isMirrored).toBe(true);
  song.press(1);
  await song.reach(1.1);
  expect(lastDrawn(song).verdicts).toEqual(["hit"]);
});

test("Optional Strumming is for keyboard and controller, and never for the guitar (SPEC-010, AC-6)", async () => {
  for (const [device, hits] of [
    ["keyboard", 1],
    ["controller", 1],
    ["guitar", 0],
  ] as const) {
    const song = open([note(1, 1)]);
    song.session.begin();
    await song.playing();
    await song.reach(1);
    song.press(1, device);
    await song.reach(5);
    await vi.waitFor(() => expect(song.session.stage).toMatchObject({ kind: "over", result: { hits } }));
  }
});
