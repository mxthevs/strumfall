// Tests how songs could be matched. Prints totals only: never titles, artists, or paths.
// Usage: node duplicates.mjs [folder]   (default: local-content). Reads song folders; .sng files are skipped.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ?? fileURLToPath(new URL("../../local-content", import.meta.url));
const songs = [];
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (!/\.(chart|mid)$/i.test(entry.name)) continue;
  const folder = entry.parentPath;
  const ini = readdirSync(folder).find((name) => name.toLowerCase() === "song.ini");
  if (!ini) continue;
  const bytes = readFileSync(join(folder, ini));
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
  const tag = (name) => text.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*?)\\s*$`, "im"))?.[1] ?? "";
  // Letters and digits only, without accents, bracketed notes such as "(Live)" kept
  const plain = (value) => value.replace(/<[^>]*>/g, "").normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const loose = (value) => plain(value.replace(/\(.*?\)|\[.*?\]/g, "").replace(/^the\s+/i, ""));
  songs.push({
    group: relative(root, dirname(folder)).split("/")[0],
    chart: createHash("sha256").update(readFileSync(join(folder, entry.name))).digest("hex"),
    raw: `${tag("artist")}|${tag("name")}`,
    plain: `${plain(tag("artist"))}|${plain(tag("name"))}`,
    loose: `${loose(tag("artist"))}|${loose(tag("name"))}`,
    missing: !tag("artist") || !tag("name"),
  });
}
const sets = (key) => [...Map.groupBy(songs.filter((song) => key === "chart" || !song.missing), (song) => song[key]).values()].filter((set) => set.length > 1);
console.log(`Songs: ${songs.length}; without artist or title: ${songs.filter((song) => song.missing).length}`);
for (const [key, label] of [["chart", "identical chart file"], ["raw", "same artist and title, exact text"], ["plain", "same, ignoring case, accents, and punctuation"], ["loose", "same, also ignoring brackets and a leading The"]]) {
  const found = sets(key);
  console.log(`${label}: ${found.length} sets, ${found.flat().length} songs; ${found.filter((set) => new Set(set.map((song) => song.group)).size > 1).length} across groups`);
}
