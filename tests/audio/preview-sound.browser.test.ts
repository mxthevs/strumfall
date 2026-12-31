// The preview of the song list, with real decoders and a real output (SPEC-008, F-27).
import { afterEach, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { type Clip, createPreviewSound } from "../../src/audio/preview-sound";
import { repeatOpus } from "./long-files";
import { type Block, replaceOutputs } from "./test-output";

const load = async () => (await fetch(new URL("../fixtures/audio/guitar.opus", import.meta.url))).blob();
const cleanUp: (() => void)[] = [];
afterEach(() => {
  for (const each of cleanUp.splice(0).reverse()) each();
});

const loudest = ({ channels }: Block) => Math.max(...(channels[0] ?? []).map(Math.abs));

/** A preview after a click, and the loudest value of each block that is heard. */
async function setUp() {
  const devices = replaceOutputs();
  const sound = createPreviewSound();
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
  sound.play(async () => part);
  const spans = () => {
    const times = sounding().map(({ at }) => at);
    return times.filter((at, i) => i === 0 || at - (times[i - 1] ?? 0) > 0.9).length;
  };
  await expect.poll(spans, { timeout: 8000 }).toBe(2);
  sound.stop();
  await expect.poll(() => output.context.state).toBe("suspended");
});

test("another song replaces the first, and a stop ends it (AC-21)", async () => {
  const { sound, output, sounding } = await setUp();
  const long = await clip(30, 0, null);
  sound.play(async () => long);
  await expect.poll(() => sounding().length, { timeout: 5000 }).toBeGreaterThan(0);
  const order: string[] = [];
  sound.play(async () => {
    order.push("second");
    return null;
  });
  await expect.poll(() => output.context.state).toBe("suspended");
  const before = sounding().length;
  let give: (clip: Clip) => void = () => {};
  sound.play(() => {
    return new Promise((done) => {
      give = done;
    });
  });
  sound.stop();
  give(long); // Its files were found too late
  await new Promise((done) => setTimeout(done, 300)); // Nothing tells that nothing comes
  expect(sounding().length).toBe(before);
  expect(order).toEqual(["second"]);
});

test("what was asked for before the first press begins with it (AC-21)", async () => {
  const devices = replaceOutputs();
  const sound = createPreviewSound();
  cleanUp.push(devices.restore, sound.close);
  const opened: string[] = [];
  const ask = (name: string) => {
    sound.play(async () => {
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
  const locked = createPreviewSound();
  cleanUp.push(locked.close);
  locked.play(async () => {
    throw new Error("Nobody may open files for it");
  });
  const { sound, output, sounding } = await setUp();
  await expect.poll(() => output.context.state).toBe("suspended");
  sound.play(async () => ({ files: [new Blob(["not a sound"])], from: 0, to: null }));
  const short = await clip(3, 20, 50);
  sound.play(async () => short);
  sound.play(async () => {
    throw new Error("gone");
  });
  await new Promise((done) => setTimeout(done, 500)); // Nothing tells that nothing comes
  expect(sounding()).toEqual([]);
  expect(output.context.state).toBe("suspended");
});
