// The song of the game with everything around it that runs while somebody plays, but without its menus and without
// saving anything. The page can so read the clocks, which the game itself shows to nobody.
import { render } from "preact";
import { createDevices } from "../../../src/app/devices";
import { keepDisplayOn } from "../../../src/app/keep-display-on";
import { createKeptControls, createKeptPlaySettings } from "../../../src/app/kept-play-settings";
import { createKeptSettings } from "../../../src/app/kept-settings";
import { createLog } from "../../../src/app/log";
import { createPlaying, type SongToPlay } from "../../../src/app/playing";
import { createProblems } from "../../../src/app/problems";
import { createResolutionMemory } from "../../../src/app/resolution-memory";
import { createSongSounds, type SongSounds } from "../../../src/audio/song-sound";
import { keepInMemory } from "../../../src/storage/in-memory";
import { SongScreen } from "../../../src/ui/song-screen";
import { createClockError } from "../../audio/clock-error";

const QUIET = 20; // Percent. Somebody may listen for minutes

/** Tells what the player cannot see: every reading of the song clock, and gaps in the sound. */
function watchSounds(sounds: SongSounds) {
  const seen = { clock: createClockError(), gaps: { late: 0, missing: 0 } };
  const open: SongSounds["open"] = (options) => {
    seen.clock = createClockError();
    seen.gaps = { late: 0, missing: 0 };
    const sound = sounds.open({
      ...options,
      onGaps(gaps) {
        seen.gaps = gaps;
        options.onGaps(gaps);
      },
    });
    const { start } = sound;
    sound.start = async () => {
      const ready = await start();
      if (typeof ready !== "object" || !ready) return ready;
      return { ...ready, play: (how) => ready.play({ ...how, onReading: seen.clock.add }) };
    };
    return sound;
  };
  return { seen, open };
}

export function createGame(place: HTMLElement) {
  const log = createLog({ now: () => performance.now(), build: __BUILD__, browser: navigator.userAgent });
  const settings = createKeptSettings(keepInMemory(), () => {});
  const playSettings = createKeptPlaySettings(settings, show);
  const keepOn = keepDisplayOn(() => {});
  const sounds = watchSounds(createSongSounds());
  const devices = createDevices({
    controls: createKeptControls(settings, show),
    isLefty: () => playSettings.state.isLefty,
    onAction: (action, device) => playing.take(action, device),
    onMenuAction() {},
    onGuitarGone: () => playing.onGuitarGone(),
    isPlaying: () => playing.isPlaying,
    onChange: show,
  });
  const playing = createPlaying({
    ...{ log, sounds, settings: playSettings, onChange: show },
    problems: createProblems(log, () => {}),
    memory: createResolutionMemory(settings),
    held: () => devices.held,
  });
  function show() {
    const { state, actions, changeSettings } = playing;
    keepOn(playing.isPlaying);
    place.hidden = !state;
    if (!state) render(null, place);
    else render(<SongScreen {...{ playing: state, actions, changeSettings }} settings={playSettings.state} />, place);
  }
  playSettings.change({ volume: QUIET });
  devices.start();
  return {
    /** Must run directly in the click, or Safari stays silent. */
    play: (song: SongToPlay) => playing.play(song),
    ...playing.actions,
    get state() {
      return playing.state;
    },
    /** Of the song that was opened last. */
    seen: sounds.seen,
    logText: log.text,
  };
}
export type Game = ReturnType<typeof createGame>;
