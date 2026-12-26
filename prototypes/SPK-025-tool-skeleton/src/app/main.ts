import "./no-direct-connections"; // First, so that nothing can keep the feature
import "./style.css";
import { testTone } from "../audio/tone";
import { chooseGuitar, createRepeater, needsChoosing, readControllers } from "../input/devices";
import { loadSongs } from "../library/song";
import { createHighway } from "../rendering/highway";
import { keys } from "../settings/defaults";
import { load, save } from "../storage/memory";
import { createSongList } from "../ui/song-list";

const problems: string[] = [];
document.addEventListener("securitypolicyviolation", (event) => problems.push(`policy: ${event.effectiveDirective}`));
addEventListener("error", (event) => problems.push(`error: ${event.message}`));
addEventListener("unhandledrejection", (event) => problems.push(`promise: ${String(event.reason)}`));
const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const version = import.meta.env.VITE_VERSION ?? "one";

async function start() {
  const songs = await loadSongs(3000);
  const list = createSongList(find("songs"), songs);
  const repeater = createRepeater(({ control }) => list.press(control));
  addEventListener("keydown", (event) => {
    const control = keys[event.key];
    if (control) {
      event.preventDefault();
      if (!event.repeat) repeater.set(control, true, performance.now() / 1000);
    }
  });
  addEventListener("keyup", (event) => {
    const control = keys[event.key];
    if (control) repeater.set(control, false, 0);
  });
  const highway = createHighway(find<HTMLCanvasElement>("highway"));
  const calls = highway.draw(0);
  const frame = () => {
    requestAnimationFrame(frame);
    readControllers(repeater.set);
    repeater.tick(performance.now() / 1000);
    highway.draw(performance.now() / 1000);
  };
  frame();
  const guitar = find<HTMLButtonElement>("guitar");
  guitar.hidden = !needsChoosing();
  guitar.addEventListener("click", () => {
    chooseGuitar(repeater.set).then(
      (found) => {
        guitar.hidden = found;
        guitar.blur();
      },
      (error) => problems.push(String(error)),
    );
  });
  await save("visits", (((await load("visits")) as number) ?? 0) + 1);
  const worklet = await testTone();
  if (import.meta.env.PROD)
    await navigator.serviceWorker.register("/sw.js", { type: "module" }).then(() => navigator.serviceWorker.ready);
  const state = {
    version,
    songs: songs.length,
    seconds: songs[10]?.seconds,
    calls,
    worklet,
    isolated: crossOriginIsolated,
    controlled: Boolean(navigator.serviceWorker.controller),
  };
  Object.assign(window, {
    skeleton: { state, problems, list: list.state, later: async () => (await import("./version")).later },
  });
  find("state").textContent = "Ready";
  if (new URLSearchParams(location.search).has("check")) {
    const address = "/attempts.mjs"; // Offered by the test server only
    await (await import(/* @vite-ignore */ address)).check(state, problems);
  }
}
start().catch((error: unknown) => {
  problems.push(String(error));
  find("state").textContent = `Could not start: ${String(error)}`;
});
