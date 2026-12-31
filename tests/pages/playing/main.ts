// Measures the whole game while it plays (docs/testing/performance-budgets.md). Options in the address:
//   seconds=20   one shorter song instead of the usual two
//   songs=20     that many songs one after another, each with a pause, for the memory of a long session
//   busy=30      milliseconds of extra work in every frame, to see that missed frames are noticed
import { installPlayer } from "../../smoke/scripted-player";
import { type Check, offerChecks } from "../check-page";
import { createGame } from "./game";
import { measureSong, playInARow, prepareSong } from "./measure";
import { saveBesidePage } from "./save-beside-page";
import "./style.css";

const query = new URLSearchParams(location.search);
const numberOf = (name: string) => Number(query.get(name) ?? 0);
const songs = numberOf("songs");
const lengths = numberOf("seconds") ? [numberOf("seconds")] : [120, 300];

const place = document.getElementById("app");
const full = document.getElementById("full");
const copy = document.getElementById("copy");
const report = document.querySelector("pre");
if (!place || !full || !copy || !report) throw new Error("The page is incomplete");

full.addEventListener("click", () => void document.documentElement.requestFullscreen());
copy.addEventListener("click", () => void navigator.clipboard.writeText(report.textContent));

installPlayer(); // First, because it replaces what the game uses
const game = createGame(place);
const checks = lengths.map(async (seconds): Promise<Check> => {
  const song = await prepareSong(seconds);
  if (songs) return [`${songs} songs of ${seconds} s`, () => playInARow(game, song, songs)];
  return [`A song of ${seconds} s`, () => measureSong(game, song, numberOf("busy"))];
});
offerChecks(await Promise.all(checks), () => {
  report.append(`\n${game.logText()}\n`);
  void saveBesidePage(report.textContent);
});
