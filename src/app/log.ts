// The log of the current session (SPEC-002, F-12 to F-14). It lives in memory only and is never sent. It holds codes and
// numbers from the fixed lists below, and has no field for text: an error message of the browser may contain a path.

import { AUDIO_CODES } from "../audio/audio-codes";
import { FORMAT_CODES } from "../formats/format-codes";
import { INPUT_CODES } from "../input/input-codes";
import { LIBRARY_CODES } from "../library/library-codes";
import { PICTURE_CODES } from "../rendering/picture-codes";
import { SAVED_DATA_CODES } from "../storage/saved-data";

/** Every code that the log accepts, by part of the game. */
export const CODES = {
  page: ["unexpected-error", "forgotten-failure", "blocked-by-policy", "display-may-turn-off"],
  log: ["copy-refused"],
  storage: SAVED_DATA_CODES,
  settings: ["not-understood"],
  audio: AUDIO_CODES,
  rendering: PICTURE_CODES,
  formats: FORMAT_CODES,
  library: LIBRARY_CODES,
  input: INPUT_CODES,
} as const;
export type Part = keyof typeof CODES;
export type Code<P extends Part> = (typeof CODES)[P][number];

const NUMBERS = ["fromVersion", "toVersion", "late", "missing", "jumpMs", "fromLines", "toLines", "songs"] as const;
export type Numbers = Partial<Record<(typeof NUMBERS)[number], number>>;

const MOST_ENTRIES = 200;
const UNKNOWN = "unknown";

// The types already forbid everything else. These also hold for a mistake that gets past them
const known = (list: readonly string[], value: unknown) => list.find((item) => item === value) ?? UNKNOWN;
const knownNumbers = (numbers: Numbers) => {
  const pairs = Object.entries(numbers).map(([name, value]) => {
    return `${known(NUMBERS, name)}=${typeof value === "number" ? Number(value.toFixed(1)) : UNKNOWN}`;
  });
  return [...new Set(pairs)].join(" ");
};

const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(3)} s`;

export type LogOptions = {
  /** Milliseconds since the page was opened. */
  now: () => number;
  build: string;
  browser: string;
};

export function createLog({ now, build, browser }: LogOptions) {
  const entries: string[] = [];
  const counts = new Map<string, number>();
  return {
    add<P extends Part>(part: P, code: Code<P>, numbers: Numbers = {}) {
      const knownPart = known(Object.keys(CODES), part);
      const what = `${knownPart}: ${known(CODES[knownPart as Part] ?? [], code)}`;
      counts.set(what, (counts.get(what) ?? 0) + 1);
      entries.push(`${seconds(now())}  ${what} ${knownNumbers(numbers)}`.trimEnd());
      if (entries.length > MOST_ENTRIES) entries.shift();
    },
    text(): string {
      const section = (title: string, lines: string[]) => {
        return [title, ...(lines.length ? lines : ["None"]).map((line) => `  ${line}`), ""];
      };
      return [
        "Strumfall log",
        "",
        ...section("Game", [`Build: ${build}`, `Browser: ${browser}`, `Page open for: ${seconds(now())}`]),
        ...section(
          "How often",
          [...counts].map(([what, count]) => `${what}: ${count}`),
        ),
        ...section(`Newest entries, at most ${MOST_ENTRIES}`, entries),
      ].join("\n");
    },
  };
}
export type Log = ReturnType<typeof createLog>;
