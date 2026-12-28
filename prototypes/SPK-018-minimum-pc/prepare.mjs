// Collects what earlier spikes made into game/built/, which Git ignores, so that game/ works alone, also as a hosted page.
// Needs the packages of SPK-022 (pnpm install). Usage: node prepare.mjs
import { copyFileSync, cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import "../SPK-022-adaptive-resolution/prepare.mjs";

const spikes = fileURLToPath(new URL("..", import.meta.url));
const built = `${spikes}SPK-018-minimum-pc/game/built/`;
rmSync(built, { recursive: true, force: true });
cpSync(`${spikes}SPK-022-adaptive-resolution/built`, built, { recursive: true });
for (const file of ["SPK-022-adaptive-resolution/adapt.mjs", "SPK-019-audio-variants/stems.mjs", "SPK-019-audio-variants/decoder.worker.mjs", "SPK-019-audio-variants/player.worklet.mjs", "SPK-008-whole-game/clock.mjs"]) copyFileSync(spikes + file, built + file.split("/").pop());
// The song of SPK-017 plays itself. Here, the chart comes from outside, and key presses decide which notes are hit
let game = readFileSync(`${built}game.mjs`, "utf8");
const change = (from, to) => { if (game.split(from).length !== 2) throw new Error(`SPK-017 changed: ${from}`); game = game.replace(from, () => to); };
change("notes = song()", "notes = options.notes ?? song()");
change("note.hit = !(s.struggling && Math.random() < (s.rock > 0.13 ? 0.7 : 0.1));", "note.hit = options.wasHit(note, round);");
writeFileSync(`${built}game.mjs`, game);
// Many songs in one page: a finished player gives up its pieces and its way to the decoder
let player = readFileSync(`${built}player.worklet.mjs`, "utf8");
const stop = "if (data.stop) this.stopped = true;";
if (player.split(stop).length !== 2) throw new Error("SPK-019 changed");
player = player.replace(stop, "if (data.stop) { this.stopped = true; this.queues = []; this.decoder?.close(); this.decoder = null; }");
writeFileSync(`${built}player.worklet.mjs`, player);
console.log("game/built/ is ready");
