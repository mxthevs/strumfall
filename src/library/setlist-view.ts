// How the player wants to see the song list. It is saved, so whatever is read back is checked (SPEC-008, F-18).
import { DIFFICULTIES, type Difficulty, type Instrument } from "../chart/chart";
import { INSTRUMENTS } from "./song";

export const ORDERS = ["title", "artist", "album", "year", "length", "added"] as const;
export type Order = (typeof ORDERS)[number];

export type SetlistFilter = {
  instrument: Instrument | null;
  difficulty: Difficulty | null;
  genre: string | null;
  /** Only songs whose files can be opened now. */
  isOpen: boolean;
};
export type SetlistView = SetlistFilter & {
  order: Order;
  isDescending: boolean;
  /** Several charts of one song are one entry. */
  isGrouped: boolean;
};
export const NO_FILTER: SetlistFilter = { instrument: null, difficulty: null, genre: null, isOpen: false };
export const STANDARD_VIEW: SetlistView = { ...NO_FILTER, order: "title", isDescending: false, isGrouped: true };

/** What the player chose last, for the next song and the next session. */
export type SetlistChoice = {
  songId: string | null;
  instrument: Instrument;
  difficulty: Difficulty;
  hasPreview: boolean;
};
export const STANDARD_CHOICE: SetlistChoice = {
  songId: null,
  instrument: "lead",
  difficulty: "expert",
  hasPreview: true,
};

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === "object" && value !== null;
const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => {
  return (list as readonly unknown[]).includes(value);
};
const isInstrument = (value: unknown) => isOneOf(INSTRUMENTS, value);
const isDifficulty = (value: unknown) => isOneOf(DIFFICULTIES, value);
const isSwitch = (value: unknown) => typeof value === "boolean";
const isText = (value: unknown) => typeof value === "string";
const orNull = (check: (value: unknown) => boolean) => (value: unknown) => value === null || check(value);

type Checks<T> = Record<keyof T, (value: unknown) => boolean>;
const VIEW_CHECKS: Checks<SetlistView> = {
  instrument: orNull(isInstrument),
  difficulty: orNull(isDifficulty),
  genre: orNull(isText),
  isOpen: isSwitch,
  order: (value) => isOneOf(ORDERS, value),
  isDescending: isSwitch,
  isGrouped: isSwitch,
};
const CHOICE_CHECKS: Checks<SetlistChoice> = {
  songId: orNull(isText),
  instrument: isInstrument,
  difficulty: isDifficulty,
  hasPreview: isSwitch,
};

const understandWith = <T extends object>(checks: Checks<T>) => {
  return (value: unknown): T | undefined => {
    if (!isObject(value)) return undefined;
    const keys = Object.keys(checks) as (keyof T & string)[];
    if (!keys.every((key) => checks[key](value[key]))) return undefined;
    return Object.fromEntries(keys.map((key) => [key, value[key]])) as T;
  };
};
/** Undefined for a value that cannot be used. */
export const understandView = understandWith(VIEW_CHECKS);
export const understandChoice = understandWith(CHOICE_CHECKS);
