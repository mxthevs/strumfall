const pattern =
  /^(song|guitar|rhythm|bass|keys|crowd|(?:drums|vocals|vocals_explicit)(?:_\d)?|preview)\.(opus|ogg|mp3)$/;
const formats = ["opus", "ogg", "mp3"]; // The first is preferred, in the order in which RES-003's source recommends them

export type AudioFiles = {
  /** Together they are the song (F-6). */
  play: string[];
  /** There is audio that the game does not play. The preview is not meant to be, so it does not count. */
  others: boolean;
};

/** Which files of a song folder are its audio, by the reserved names (RES-003). */
export function chooseAudio(names: readonly string[]): AudioFiles {
  const chosen = new Map<string, { name: string; rank: number }>();
  let others = false;
  for (const name of names) {
    const [, stem, format = ""] = name.toLowerCase().match(pattern) ?? [];
    if (!stem) {
      others ||= /\.(ogg|opus|mp3|wav)$/i.test(name);
      continue;
    }
    if (stem === "preview") continue;
    const rank = formats.indexOf(format);
    const before = chosen.get(stem);
    if (before) others = true; // The same sound in two formats must not play twice
    if (!before || rank < before.rank) chosen.set(stem, { name, rank });
  }
  const stems = [...chosen.keys()];
  // The single file repeats what the numbered ones hold
  const isRepeated = (stem: string) => stems.some((other) => other.replace(/_\d$/, "") === stem && other !== stem);
  const play = [...chosen].filter(([stem]) => !isRepeated(stem)).map(([, { name }]) => name);
  return { play, others };
}
