// Takes a .chart file apart into sections and lines. What they mean is decided in chart-file.ts and chart-track.ts
import { inOrder, LAST_TICK } from "./build-chart";
import { type Notices, Unreadable } from "./format-codes";
import { linesOf } from "./text";

/** One line of a section: `tick = code text`. */
export type ChartLine = {
  tick: number;
  code: string;
  text: string;
  /** The words of the text as whole numbers, or NaN. */
  numbers: number[];
};

/** Notes and phrases: a kind, and a length in ticks. */
const CODES_WITH_LENGTH = ["N", "S"];

/** The lines of each section, by its name. */
export function splitSections(text: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let name: string | null = null;
  let body: string[] | null = null;
  // A repeated section continues the first one, so that no note disappears silently
  const open = (section: string) => {
    const lines = sections.get(section) ?? [];
    sections.set(section, lines);
    return lines;
  };
  for (const line of linesOf(text).map((part) => part.trim())) {
    if (body) {
      if (line === "}") body = null;
      else body.push(line);
      continue;
    }
    const [, header, brace] = line.match(/^\[(.+)\]\s*(\{)?$/) ?? [];
    name = header ?? name;
    if (name !== null && (brace || line === "{")) {
      body = open(name);
      name = null;
    }
  }
  if (body || name !== null) throw new Unreadable("cut-off");
  if (!sections.size) throw new Unreadable("not-a-chart-file");
  return sections;
}

function readLine(line: string): ChartLine | null {
  const [, tick, code, text = ""] = line.match(/^(\d+)\s*=\s*(\S+)\s*(.*)$/) ?? [];
  if (code === undefined || Number(tick) > LAST_TICK) return null;
  if (code === "E") return { tick: Number(tick), code, text, numbers: [] };
  const numbers = text.split(/\s+/).map((part) => (/^\d+$/.test(part) ? Number(part) : Number.NaN));
  const [first = Number.NaN, length = 0] = numbers;
  const isReadable = CODES_WITH_LENGTH.includes(code)
    ? first <= LAST_TICK && length <= LAST_TICK
    : Number.isFinite(first);
  return isReadable ? { tick: Number(tick), code, text, numbers } : null;
}

/** In order of their ticks, whatever order the file has. Lines that cannot be read are left out. */
export function readLines(lines: readonly string[] | undefined, notices: Notices): ChartLine[] {
  const read: ChartLine[] = [];
  for (const line of lines ?? []) {
    if (!line) continue;
    const parts = readLine(line);
    if (parts) read.push(parts);
    else notices.add("damaged-parts");
  }
  return inOrder(read);
}
