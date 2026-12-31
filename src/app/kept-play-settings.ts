import { type ControlSettings, STANDARD_CONTROLS, understandControls } from "../settings/controls";
import { type PlaySettings, STANDARD_PLAY_SETTINGS, understandPlaySettings } from "../settings/play-settings";
import type { createKeptSettings } from "./kept-settings";
import { createKeptValue, type KeptValue } from "./kept-value";

type Settings = Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;

/** Volume, timing, strumming, and lanes (SPEC-009, F-20, and SPEC-010, F-2). */
export const createKeptPlaySettings = (settings: Settings, onChange: () => void) => {
  const understand = understandPlaySettings;
  return createKeptValue({ settings, name: "play", understand, standard: STANDARD_PLAY_SETTINGS, onChange });
};
/** What the player assigned to each device (SPEC-010, F-8). */
export const createKeptControls = (settings: Settings, onChange: () => void) => {
  const understand = understandControls;
  return createKeptValue({ settings, name: "controls", understand, standard: STANDARD_CONTROLS, onChange });
};
export type KeptPlaySettings = KeptValue<PlaySettings>;
export type KeptControls = KeptValue<ControlSettings>;
