// Shows the highway with every kind of note, standing still or in a made-up song (SPEC-005). A person judges it here,
// with each choice of the game and as people with other color vision see it. Options in the address:
//   content, level, vision     what the page is opened with
//   calm, mirrored             the same for the check boxes
//   at=7.6                     only this moment, in seconds
import { createHighway } from "../../../src/rendering/highway/highway";
import type { HighwayMoment } from "../../../src/rendering/highway/highway-state";
import { createPicture, type Picture, type PictureWish } from "../../../src/rendering/picture";
import type { GraphicsLevel } from "../../../src/settings/graphics-levels";
import { median } from "../../../src/shared/median";
import { type Content, createScenes } from "./scenes";

const ROUNDS = 3;

function find<Kind extends HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`There is no ${id}`);
  return element as Kind;
}
const content = find<HTMLSelectElement>("content");
const level = find<HTMLSelectElement>("level");
const vision = find<HTMLSelectElement>("vision");
const calm = find<HTMLInputElement>("calm");
const mirrored = find<HTMLInputElement>("mirrored");
const choices = find<HTMLFieldSetElement>("choices");
const measureButton = find<HTMLButtonElement>("measure");
const state = find("state");
const result = find("result");
const place = find("picture");

const query = new URLSearchParams(location.search);
for (const choice of [content, level, vision]) choice.value = query.get(choice.id) ?? choice.value;
for (const choice of [calm, mirrored]) choice.checked = query.has(choice.id);
const frozen = query.has("at") ? Number(query.get("at")) : null;

let sceneAt: ReturnType<typeof createScenes>;
let shown: Picture<HighwayMoment> | null = null;

function open() {
  const canvas = document.createElement("canvas");
  place.replaceChildren(canvas);
  const picture = createPicture(canvas, {
    createView: createHighway,
    onProblem: (code) => {
      state.textContent = `Failed: ${code}`;
    },
  });
  if (!picture) throw new Error("The browser refused to draw");
  return picture;
}
const prepare = (picture: Picture<HighwayMoment>, wish: Pick<PictureWish, "resolution" | "width">) => {
  return picture.prepare({ level: level.value as GraphicsLevel, ...wish, known: null, refreshHz: null });
};
/** Also after another choice, because the game changes them only between songs. */
async function show() {
  state.textContent = "Preparing...";
  sceneAt = createScenes({ isCalm: calm.checked, isMirrored: mirrored.checked });
  shown ??= open();
  await prepare(shown, { resolution: 1080, width: 1920 });
  state.textContent = "Ready";
}
function draw(now: number) {
  if (state.textContent === "Ready") shown?.draw(sceneAt(content.value as Content, frozen ?? now / 1000), null);
  requestAnimationFrame(draw);
}

/** Whole frames at full speed, with every kind of note at once, as the game measures before a song. */
async function measure() {
  choices.disabled = true; // Another choice would change what is measured
  shown?.dispose();
  shown = null;
  state.textContent = "Measuring...";
  const found = new Map<number, number[]>();
  for (let round = 0; round < ROUNDS; round++) {
    const picture = open();
    await prepare(picture, { resolution: "automatic", width: 2560 });
    for (const { height, ms } of picture.times) found.set(height, [...(found.get(height) ?? []), ms]);
    picture.dispose();
  }
  const lines = [...found].map(([height, times]) => {
    return `${height} lines: ${median(times).toFixed(2)} ms a frame (${times.map((ms) => ms.toFixed(2)).join(", ")})`;
  });
  result.textContent = [navigator.userAgent, `Level: ${level.value}`, ...lines].join("\n");
  result.hidden = false;
  choices.disabled = false;
  await show();
}

const report = (error: unknown) => {
  state.textContent = `Failed: ${error}`;
};
const seeAs = () => {
  place.dataset.vision = vision.value;
};
seeAs();
vision.addEventListener("change", seeAs);
for (const choice of [level, calm, mirrored]) choice.addEventListener("change", () => void show().catch(report));
measureButton.addEventListener("click", () => void measure().catch(report));
void show().catch(report);
requestAnimationFrame(draw);
