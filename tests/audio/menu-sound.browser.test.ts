// What is heard in the menus, with real decoders and a real output (SPEC-008, F-27 and F-38).
import { afterEach, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { createMenuSound, type GetClip } from "../../src/audio/menu-sound";
import { repeatOpus } from "./long-files";
import { type Block, replaceOutputs } from "./test-output";

const load = async () => (await fetch(new URL("../fixtures/audio/guitar.opus", import.meta.url))).blob();
const cleanUp: (() => void)[] = [];
afterEach(() => {
  for (const each of cleanUp.splice(0).reverse()) each();
});

type Clip = NonNullable<Awaited<ReturnType<GetClip>>>;

const loudest = ({ channels }: Block) => Math.max(...(channels[0] ?? []).map(Math.abs));

/** A preview after a click, and the loudest value of each block that is heard. */
async function setUp() {
  const devices = replaceOutputs();
  const sound = createMenuSound();
  cleanUp.push(devices.restore, sound.close);
  const press = async () => {
    const button = document.createElement("button");
    button.addEventListener("click", sound.unlock);
    document.body.append(button);
    await userEvent.click(button);
    button.remove();
  };
  await press();
  const output = devices.current;
  if (!output) throw new Error("no output");
  await output.isListening;
  const heard: { at: number; value: number }[] = [];
  output.onBlock = (block) => heard.push({ at: block.at / output.context.sampleRate, value: loudest(block) });
  const sounding = () => heard.filter(({ value }) => value > 0.01);
  return { sound, output, sounding, press, devices };
}
const clip = async (seconds: number, from: number, to: number | null): Promise<Clip> => {
  return { files: [(await repeatOpus(await load(), seconds)).file], from, to };
};

test("plays its part, rests, and plays it again (AC-21)", async () => {
  const { sound, output, sounding } = await setUp();
  await expect.poll(() => output.context.state).toBe("suspended"); // Until there is something to hear
  const part = await clip(30, 20, 22);
  const stop = sound.preview(async () => part);
  const spans = () => {
    const times = sounding().map(({ at }) => at);
    return times.filter((at, i) => i === 0 || at - (times[i - 1] ?? 0) > 0.9).length;
  };
  await expect.poll(spans, { timeout: 8000 }).toBe(2);
  stop();
  await expect.poll(() => output.context.state).toBe("suspended");
});

test("another song replaces the first, and a stop ends it (AC-21)", async () => {
  const { sound, output, sounding } = await setUp();
  const long = await clip(30, 0, null);
  sound.preview(async () => long);
  await expect.poll(() => sounding().length, { timeout: 5000 }).toBeGreaterThan(0);
  const order: string[] = [];
  sound.preview(async () => {
    order.push("second");
    return null;
  });
  await expect.poll(() => output.context.state).toBe("suspended");
  const before = sounding().length;
  let give: (clip: Clip) => void = () => {};
  const stop = sound.preview(() => {
    return new Promise((done) => {
      give = done;
    });
  });
  stop();
  give(long); // Its files were found too late
  await new Promise((done) => setTimeout(done, 300)); // Nothing tells that nothing comes
  expect(sounding().length).toBe(before);
  expect(order).toEqual(["second"]);
});

test("what was asked for before the first press begins with it (AC-21)", async () => {
  const devices = replaceOutputs();
  const sound = createMenuSound();
  cleanUp.push(devices.restore, sound.close);
  const opened: string[] = [];
  const ask = (name: string) => {
    sound.preview(async () => {
      opened.push(name);
      return null;
    });
  };
  ask("passed");
  ask("chosen");
  expect(opened).toEqual([]);
  sound.unlock();
  await expect.poll(() => opened).toEqual(["chosen"]);
});

test("silence is no problem: before a press, with damaged files, and with a part after the end (AC-21)", async () => {
  const locked = createMenuSound();
  cleanUp.push(locked.close);
  locked.preview(async () => {
    throw new Error("Nobody may open files for it");
  });
  const { sound, output, sounding } = await setUp();
  await expect.poll(() => output.context.state).toBe("suspended");
  sound.preview(async () => ({ files: [new Blob(["not a sound"])], from: 0, to: null }));
  const short = await clip(3, 20, 50);
  sound.preview(async () => short);
  sound.preview(async () => {
    throw new Error("gone");
  });
  await new Promise((done) => setTimeout(done, 500)); // Nothing tells that nothing comes
  expect(sounding()).toEqual([]);
  expect(output.context.state).toBe("suspended");
});

test("a whole song plays once, waits while it is paused, and says when it is over (AC-31)", async () => {
  const { sound, output, sounding } = await setUp();
  const song = await clip(3, 0, null);
  const told: string[] = [];
  sound.playOnce(async () => song, {
    onBegin: () => told.push("begins"),
    onOver: (wasHeard) => told.push(`over ${wasHeard}`),
  });
  expect(told).toEqual(["begins"]);
  await expect.poll(() => sounding().length, { timeout: 5000 }).toBeGreaterThan(3);
  sound.setPaused(true);
  await expect.poll(() => output.context.state).toBe("suspended");
  const { currentTime } = output.context;
  await new Promise((done) => setTimeout(done, 300)); // Nothing tells that nothing comes
  expect(output.context.currentTime).toBe(currentTime);
  expect(told).toEqual(["begins"]);
  sound.setPaused(false);
  await expect.poll(() => told, { timeout: 6000 }).toEqual(["begins", "over true"]);
  await expect.poll(() => output.context.state).toBe("suspended");
});

test("a song that is paused while its files are opened stays silent until it goes on (AC-31)", async () => {
  const { sound, output, sounding } = await setUp();
  await expect.poll(() => output.context.state).toBe("suspended");
  const song = await clip(3, 0, null);
  sound.playOnce(async () => song, { onBegin() {}, onOver() {} });
  sound.setPaused(true);
  await new Promise((done) => setTimeout(done, 500)); // Nothing tells that nothing comes
  expect(sounding()).toEqual([]);
  sound.setPaused(false);
  await expect.poll(() => sounding().length, { timeout: 5000 }).toBeGreaterThan(0);
});

test("says that a song could not be played, but not that it was replaced or stopped (AC-31)", async () => {
  const { sound } = await setUp();
  const told: string[] = [];
  const as = (name: string) => ({ onBegin() {}, onOver: (wasHeard: boolean) => told.push(`${name} ${wasHeard}`) });
  sound.playOnce(async () => null, as("replaced"));
  sound.playOnce(async () => ({ files: [new Blob(["not a sound"])], from: 0, to: null }), as("damaged"));
  await expect.poll(() => told).toEqual(["damaged false"]);
  const stop = sound.playOnce(async () => null, as("stopped"));
  stop();
  sound.playOnce(async () => null, as("empty"));
  stop(); // Too late: this must not end the next one
  await expect.poll(() => told).toEqual(["damaged false", "empty false"]);
});
