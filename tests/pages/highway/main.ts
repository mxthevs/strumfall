// The catalog of notes, for development only: every kind in every state, drawn by the code of the game.

import { createHighway } from "../../../src/rendering/highway/highway";
import type { HighwayMoment } from "../../../src/rendering/highway/highway-state";
import { createPicture, type Picture, type PictureWish } from "../../../src/rendering/picture";
import { median } from "../../../src/shared/median";
import { type Content, sceneAt } from "./scenes";

const ROUNDS = 3;

function find<Kind extends HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`There is no ${id}`);
  return element as Kind;
}
const content = find<HTMLSelectElement>("content");
const measureButton = find<HTMLButtonElement>("measure");
const state = find("state");
const result = find("result");
const place = find("picture");

const query = new URLSearchParams(location.search);
content.value = query.get("content") ?? content.value;
/** For pictures of one moment, in seconds. */
const frozen = query.has("at") ? Number(query.get("at")) : null;
let shown: Picture<HighwayMoment> | null = null;

async function open(wish: Pick<PictureWish, "resolution" | "width">) {
  const canvas = document.createElement("canvas");
  place.replaceChildren(canvas);
  const picture = createPicture(canvas, {
    createView: createHighway,
    onProblem: (code) => {
      state.textContent = `Failed: ${code}`;
    },
  });
  if (!picture) throw new Error("The browser refused to draw");
  await picture.prepare({ level: "high", ...wish, known: null, refreshHz: null });
  return picture;
}
async function show() {
  state.textContent = "Preparing...";
  shown = await open({ resolution: 1080, width: 1920 });
  state.textContent = "Ready";
}
function draw(now: number) {
  shown?.draw(sceneAt(content.value as Content, frozen ?? now / 1000), null);
  requestAnimationFrame(draw);
}

/** Whole frames at full speed, with every kind of note at once, as the game measures before a song. */
async function measure() {
  measureButton.disabled = true;
  shown?.dispose();
  shown = null;
  state.textContent = "Measuring...";
  const found = new Map<number, number[]>();
  for (let round = 0; round < ROUNDS; round++) {
    const picture = await open({ resolution: "automatic", width: 2560 });
    for (const { height, ms } of picture.times) found.set(height, [...(found.get(height) ?? []), ms]);
    picture.dispose();
  }
  const lines = [...found].map(([height, times]) => {
    return `${height} lines: ${median(times).toFixed(2)} ms a frame (${times.map((ms) => ms.toFixed(2)).join(", ")})`;
  });
  result.textContent = [navigator.userAgent, ...lines].join("\n");
  result.hidden = false;
  measureButton.disabled = false;
  await show();
}

const report = (error: unknown) => {
  state.textContent = `Failed: ${error}`;
};
measureButton.addEventListener("click", () => void measure().catch(report));
void show().catch(report);
requestAnimationFrame(draw);
