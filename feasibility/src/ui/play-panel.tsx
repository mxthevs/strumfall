import { useEffect, useRef } from "preact/hooks";
import { isResolutionStep, RESOLUTION_STEPS } from "../../../src/settings/resolution-steps";
import type { Preferences } from "../settings/preferences";

export type PlayView = {
  /** The chosen song and part. Null hides everything. */
  title: string | null;
  text: string;
  /** While playing. */
  score: { combo: number; hits: number; misses: number } | null;
  /** At the end of a song. */
  results: readonly string[];
  hasPicture: boolean;
  /** Another number asks for a new canvas. */
  canvasNumber: number;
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
  resolution: Preferences["resolution"];
  onResolution: (resolution: Preferences["resolution"]) => void;
};

export function PlayPanel(props: PlayProps) {
  const { view, begin, pause, end, canvas, volume, onVolume, onVolumeKept, resolution, onResolution } = props;
  const stage = useRef<HTMLDivElement>(null);
  // The button that was pressed may be far from the picture
  useEffect(() => {
    if (view.hasPicture) stage.current?.scrollIntoView({ block: "start" });
  }, [view.hasPicture]);
  if (view.title === null) return null;
  return (
    <section aria-labelledby="play-title">
      <h2 id="play-title">{view.title}</h2>
      <div ref={stage} class={view.hasPicture ? "stage" : undefined}>
        <canvas
          key={view.canvasNumber}
          ref={canvas}
          hidden={!view.hasPicture}
          role="img"
          aria-label="Notes that move down to the frets"
        />
        <p class="play-text" aria-live="polite">
          {view.text}
        </p>
        {view.score && (
          <p class="score">
            <strong>Combo {view.score.combo}.</strong> Hits {view.score.hits}, misses {view.score.misses}.
          </p>
        )}
        <div class="play-buttons">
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
        </div>
      </div>
      {view.results.length > 0 && (
        <ul aria-label="Results">
          {view.results.map((line) => {
            return <li key={line}>{line}</li>;
          })}
        </ul>
      )}
      <p>
        <label>
          Resolution of the picture, from the next start{" "}
          <select
            value={resolution}
            onChange={({ currentTarget }) => {
              const height = Number(currentTarget.value);
              onResolution(isResolutionStep(height) ? height : "automatic");
            }}
          >
            <option value="automatic">Automatic</option>
            {RESOLUTION_STEPS.map((height) => {
              return (
                <option key={height} value={height}>
                  {height} lines
                </option>
              );
            })}
          </select>
        </label>
      </p>
    </section>
  );
}
