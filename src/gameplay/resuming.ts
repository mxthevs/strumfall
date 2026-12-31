// Where a song goes on after a pause (SPEC-009, F-4 and F-17). As in YARG, it goes back a little (RES-015). All places are
// in seconds of the audio.

/** Seconds before a song. */
export const SILENCE = 3;
const REWIND = 1;
const GLIDE = 0.5; // The picture goes back within this time

export type Start = {
  /** Where the song begins or was paused. Nothing before it is judged again. */
  place: number;
  /** Where the music begins. */
  from: number;
  /** Seconds before that. */
  silence: number;
  /** The song was already heard. */
  isResumed: boolean;
};

/** `begin` can be earlier than the audio, if a note is. */
export function createResuming(begin: number) {
  let paused: number | null = null;
  let from = begin;
  return {
    pause(at: number) {
      // Pausing again before the place of the last pause does not go back any further
      if (paused !== null && at <= paused) return;
      from = Math.max(at - REWIND, from);
      paused = at;
    },
    get next(): Start {
      const isResumed = paused !== null && paused > begin;
      return { place: paused ?? begin, from, silence: isResumed ? GLIDE : SILENCE, isResumed };
    },
  };
}

/** The place in the picture. Before the music begins again, it glides back from the place of the pause. */
export function placeInPicture(time: number, { place, from, isResumed }: Start) {
  if (!isResumed || time >= from) return time;
  const done = Math.max(0, 1 - (from - time) / GLIDE);
  return place + (from - place) * done * (2 - done);
}
