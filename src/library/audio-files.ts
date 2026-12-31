const NAMES = /^(song|guitar|rhythm|bass|keys|crowd|(?:drums|vocals|vocals_explicit)(?:_\d)?|preview)\.(opus|ogg|mp3)$/;
const ANY_AUDIO = /\.(ogg|opus|mp3|wav)$/i;
/** The first is preferred, in the order in which RES-003's source recommends them. */
const FORMATS = ["opus", "ogg", "mp3"];

export type AudioFiles = {
  /** Together they are the song. */
  play: string[];
  /** There is audio that the game does not play. The preview is not meant to be, so it does not count. */
  hasOthers: boolean;
};

/** Which files of a song are its audio, by the reserved names (RES-003). */
export function chooseAudio(names: readonly string[]): AudioFiles {
  const chosen = new Map<string, { name: string; rank: number }>();
  let hasOthers = false;
  for (const name of names) {
    const [, stem, format = ""] = name.toLowerCase().match(NAMES) ?? [];
    if (!stem) {
      hasOthers ||= ANY_AUDIO.test(name);
      continue;
    }
    if (stem === "preview") continue;
    const rank = FORMATS.indexOf(format);
    const before = chosen.get(stem);
    if (before) hasOthers = true; // The same sound in two formats must not play twice
    if (!before || rank < before.rank) chosen.set(stem, { name, rank });
  }
  const stems = [...chosen.keys()];
  // The single file repeats what the numbered ones hold
  const isRepeated = (stem: string) => stems.some((other) => other.replace(/_\d$/, "") === stem && other !== stem);
  const play = [...chosen].filter(([stem]) => !isRepeated(stem)).map(([, { name }]) => name);
  return { play, hasOthers };
}

const PREVIEW = /^preview\.(?:opus|ogg|mp3)$/i;

/** The song without its crowd, for the menus. */
export const chooseMusic = (names: readonly string[]) => {
  return chooseAudio(names).play.filter((name) => !name.toLowerCase().startsWith("crowd."));
};

/** What the song list plays: the file that was made for it, or otherwise all but the crowd (SPEC-008, F-27). */
export function choosePreviewAudio(names: readonly string[]) {
  const own = names.find((name) => PREVIEW.test(name));
  if (own !== undefined) return { files: [own], isOwn: true };
  return { files: chooseMusic(names), isOwn: false };
}
