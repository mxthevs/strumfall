// The catalog of notes, for development only: every kind in every state, drawn by the code of the game, with several
// versions to compare (docs/development/roadmap.md, "Note design before the highway").
import { createPicture, type Picture } from "../../../src/rendering/picture";
import { median } from "../../../src/shared/median";
import { highwayWith } from "../../src/rendering/highway/highway";
import type { HighwayMoment } from "../../src/rendering/highway/highway-state";
import { type Content, sceneAt } from "./scenes";
import { isCalm, type VersionName, versions } from "./versions";

const ROUNDS = 3;
const NAMES = Object.keys(versions) as VersionName[];

function find<Kind extends HTMLElement>(id: string) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`There is no ${id}`);
  return element as Kind;
}
const version = find<HTMLSelectElement>("version");
const content = find<HTMLSelectElement>("content");
const calm = find<HTMLInputElement>("calm");
const measureButton = find<HTMLButtonElement>("measure");
const state = find("state");
const result = find("result");
const place = find("pictures");

for (const name of NAMES) version.add(new Option(versions[name].name, name));
const query = new URLSearchParams(location.search);
for (const choice of [version, content]) choice.value = query.get(choice.id) ?? choice.value;
calm.checked = query.has("calm");
/** For pictures of one moment, in seconds. */
const frozen = query.has("at") ? Number(query.get("at")) : null;

let shown: Picture<HighwayMoment>[] = [];
let opened = 0; // Counts up, so that a choice made while the pictures were prepared wins

function open(name: VersionName) {
  const canvas = document.createElement("canvas");
  const figure = document.createElement("figure");
  const caption = document.createElement("figcaption");
  caption.textContent = versions[name].name;
  figure.append(caption, canvas);
  place.append(figure);
  const picture = createPicture(canvas, {
    createView: highwayWith(versions[name].createNotes),
    onProblem: (code) => {
      state.textContent = `${versions[name].name}: ${code}`;
    },
  });
  if (!picture) throw new Error("The browser refused to draw");
  return picture;
}
function close() {
  for (const picture of shown.splice(0)) picture.dispose();
  place.replaceChildren();
}

async function show() {
  const mine = ++opened;
  close();
  const names = version.value === "all" ? NAMES : [version.value as VersionName];
  place.dataset.count = String(names.length);
  state.textContent = "Preparing...";
  const pictures = names.map(open);
  shown = pictures;
  const resolution = names.length > 1 ? 720 : 1080;
  for (const picture of pictures) await picture.prepare({ resolution, width: 1920, known: null, refreshHz: null });
  if (mine === opened) state.textContent = "Ready";
}

function draw(now: number) {
  isCalm.value = calm.checked;
  const scene = sceneAt(content.value as Content, frozen ?? now / 1000);
  if (state.textContent === "Ready") for (const picture of shown) picture.draw(scene, null);
  requestAnimationFrame(draw);
}

/** Whole frames at full speed, with every kind of note at once, as the game measures before a song. */
async function measure() {
  measureButton.disabled = true;
  opened++;
  close();
  state.textContent = "Measuring...";
  const found = new Map<string, number[]>();
  for (let round = 0; round < ROUNDS; round++) {
    for (const name of NAMES) {
      const picture = open(name);
      await picture.prepare({ resolution: "automatic", width: 2560, known: null, refreshHz: null });
      for (const { height, ms } of picture.times) {
        const key = `${versions[name].name}, ${height} lines`;
        found.set(key, [...(found.get(key) ?? []), ms]);
      }
      picture.dispose();
      place.replaceChildren();
    }
  }
  const lines = [...found]
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .map(([key, times]) => {
      return `${key}: ${median(times).toFixed(2)} ms a frame (${times.map((ms) => ms.toFixed(2)).join(", ")})`;
    });
  result.textContent = [navigator.userAgent, ...lines].join("\n");
  result.hidden = false;
  measureButton.disabled = false;
  await show();
}

const report = (error: unknown) => {
  state.textContent = `Failed: ${error}`;
};
version.addEventListener("change", () => void show().catch(report));
measureButton.addEventListener("click", () => void measure().catch(report));
void show().catch(report);
requestAnimationFrame(draw);
