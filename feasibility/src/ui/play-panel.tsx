export type PlayView = {
  /** The chosen song and part. Null hides everything. */
  title: string | null;
  text: string;
  /** What the main button does, if there is one. It must run directly on the click, or Safari stays silent (F-9). */
  begin: "Play" | "Continue" | "Try again" | null;
  canPause: boolean;
  canEnd: boolean;
};
export type PlayActions = { begin: () => void; pause: () => void; end: () => void };

export function PlayPanel({ view, begin, pause, end }: PlayActions & { view: PlayView }) {
  if (view.title === null) return null;
  return (
    <section aria-labelledby="play-title">
      <h2 id="play-title">{view.title}</h2>
      <p class="play-text" aria-live="polite">
        {view.text}
      </p>
      <p>
        {view.begin && (
          <button type="button" onClick={begin}>
            {view.begin}
          </button>
        )}
        {view.canPause && (
          <button type="button" onClick={pause}>
            Pause
          </button>
        )}
        {view.canEnd && (
          <button type="button" onClick={end}>
            End the song
          </button>
        )}
      </p>
    </section>
  );
}
