// The song that is played now, for the page (SPEC-009).
import type { SongSounds } from "../audio/song-sound";
import type { Playable } from "../chart/playable";
import type { Action } from "../input/action";
import type { Part, Song } from "../library/song";
import type { LoweredStep } from "../rendering/picture";
import type { PictureCode } from "../rendering/picture-codes";
import type { DeviceKind } from "../settings/controls";
import { type PlaySettings, toGain } from "../settings/play-settings";
import type { Explanation, PlayActions, PlayedSong, SongStage } from "../ui/song-screen";
import { createHighwayPicture } from "./highway-picture";
import type { KeptPlaySettings } from "./kept-play-settings";
import type { Log } from "./log";
import { MESSAGES } from "./messages";
import type { Problems } from "./problems";
import type { ResolutionMemory } from "./resolution-memory";
import { createSongSession, type PauseCause, type SongSession, type Stage } from "./song-session";

/** What the player chose, with its files open. */
export type SongToPlay = { song: Song; part: Part; playable: Playable; audio: readonly Blob[] };

type Options = {
  sounds: SongSounds;
  settings: KeptPlaySettings;
  memory: ResolutionMemory;
  log: Log;
  problems: Problems;
  /** The frets that are down, from green to orange. */
  held: () => readonly boolean[];
  onChange: () => void;
};

const HIDDEN: Explanation = {
  what: "The page was hidden, so the song is paused.",
  action: "Go on when you are ready.",
};

const whyPaused = (cause: PauseCause): Explanation | null => {
  if (cause === "player") return null;
  if (cause === "hidden") return HIDDEN;
  if (cause === "picture-lost") return MESSAGES.rendering[cause];
  if (cause === "guitar-disconnected") return MESSAGES.input[cause];
  return MESSAGES.audio[cause];
};
function toView(stage: Stage): SongStage {
  if (stage.kind === "paused") return { kind: "paused", why: whyPaused(stage.cause) };
  if (stage.kind !== "failed") return stage;
  const { failure } = stage;
  const problem = failure === "could-not-draw" ? MESSAGES.rendering[failure] : MESSAGES.audio[failure];
  return { kind: "failed", problem };
}

const wantsCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Current = Pick<SongToPlay, "song" | "part"> & {
  session: SongSession;
  getCanvas: () => HTMLCanvasElement;
  setVolume: (gain: number) => void;
  silentFiles: number;
};

export function createPlaying({ sounds, settings, memory, log, problems, held, onChange }: Options) {
  let current: Current | null = null;

  function onPictureProblem(session: SongSession, code: PictureCode, lowered?: LoweredStep) {
    if (code === "picture-lost" || code === "could-not-draw") {
      log.add("rendering", code);
    } // The song says so itself
    else problems.report("rendering", code, lowered);
    if (code === "picture-lost") session.pause(code);
  }

  /** Must run directly in the click or key press (F-2). */
  function play({ song, part, playable, audio }: SongToPlay) {
    leave();
    const sound = sounds.open({
      files: audio,
      volume: toGain(settings.state.volume),
      onSilentFile(_, code) {
        next.silentFiles++;
        log.add("audio", code);
        onChange();
      },
      onGaps: (gaps) => problems.report("audio", "sound-had-gaps", gaps),
    });
    const picture = createHighwayPicture({
      memory,
      onProblem: (code, lowered) => onPictureProblem(session, code, lowered),
    });
    const session: SongSession = createSongSession({
      ...{ playable, sound, picture, onChange, isCalm: wantsCalm },
      settings: () => settings.state,
      held,
    });
    const next = { song, part, session, getCanvas: () => picture.canvas, setVolume: sound.setVolume, silentFiles: 0 };
    current = next;
    session.begin();
  }
  function leave() {
    const last = current;
    current = null;
    last?.session.close();
    if (last) onChange();
  }

  const actions: PlayActions = {
    goOn: () => current?.session.begin(),
    beginAgain: () => current?.session.beginAgain(),
    pause: () => current?.session.pause("player"),
    leave,
  };
  return {
    play,
    actions,
    take: (action: Action, device: DeviceKind) => current?.session.take(action, device),
    onGuitarGone: () => current?.session.pause("guitar-disconnected"),
    get isPlaying() {
      return current?.session.stage.kind === "playing";
    },
    /** Null while no song is played. */
    get state(): PlayedSong | null {
      if (!current) return null;
      const { song, part, session, silentFiles, getCanvas } = current;
      return { song, part, silentFiles, canvas: getCanvas(), combo: session.combo, stage: toView(session.stage) };
    },
    /** The volume counts at once, and the rest when the song continues (F-20). */
    changeSettings(change: Partial<PlaySettings>) {
      settings.change(change);
      if (change.volume !== undefined) current?.setVolume(toGain(change.volume));
    },
  };
}
export type Playing = ReturnType<typeof createPlaying>;
