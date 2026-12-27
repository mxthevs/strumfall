import { useEffect, useRef } from "preact/hooks";

export type PlayView = {
  /** The chosen song and part. Null hides everything. */
  title: string | null;
  text: string;
  /** Combo, hits, and misses while playing. */
  score: string;
  /** At the end of a song. */
  results: readonly string[];
  hasPicture: boolean;
  /** What the main button does, if there is one. It must run directly on the click, or Safari stays silent (F-9). */
  begin: "Play" | "Continue" | "Try again" | null;
  canPause: boolean;
  canEnd: boolean;
};
export type PlayActions = {
  begin: () => void;
  pause: () => void;
  end: () => void;
  canvas: (canvas: HTMLCanvasElement | null) => void;
};

type PlayProps = PlayActions & {
  view: PlayView;
  /** In percent. */
  volume: number;
  onVolume: (volume: number) => void;
  /** When the player lets go of the slider. */
  onVolumeKept: () => void;
};

export function PlayPanel({ view, begin, pause, end, canvas, volume, onVolume, onVolumeKept }: PlayProps) {
  const section = useRef<HTMLElement>(null);
  // The button that was pressed may be far from the picture
  useEffect(() => {
    if (view.hasPicture) section.current?.scrollIntoView({ block: "start" });
  }, [view.hasPicture]);
  if (view.title === null) return null;
  return (
    <section ref={section} aria-labelledby="play-title">
      <h2 id="play-title">{view.title}</h2>
      <p class="play-text" aria-live="polite">
        {view.text}
      </p>
      {view.score && <p class="score">{view.score}</p>}
      <canvas
        ref={canvas}
        width={640}
        height={400}
        hidden={!view.hasPicture}
        role="img"
        aria-label="Notes that move down to a white line"
      />
      {view.results.length > 0 && (
        <ul aria-label="Results">
          {view.results.map((line) => {
            return <li key={line}>{line}</li>;
          })}
        </ul>
      )}
      <p>
        <label>
          Volume{" "}
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onInput={(event) => onVolume(event.currentTarget.valueAsNumber)}
            onChange={onVolumeKept}
          />{" "}
          {volume}%
        </label>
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
