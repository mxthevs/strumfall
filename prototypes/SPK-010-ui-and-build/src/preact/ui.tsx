/** @jsxImportSource preact */
import { signal, computed } from "@preact/signals";
import { render } from "preact";
import { rowHeight, visibleRows, type CreateUi, type Score, type Song } from "../types";

export const createUi: CreateUi = (root) => {
  const score = signal<Score>({ points: 0, combo: 0, multiplier: 1 });
  const points = computed(() => score.value.points);
  const combo = computed(() => score.value.combo);
  const multiplier = computed(() => `${score.value.multiplier}x`);
  let current: Song[] = [];
  let drawAll = false;
  let scrolled = 0;
  // Signals make components skip redraws unless props, state, or signals change, so the list must arrive as props
  const App = ({ songs, all, top }: { songs: Song[]; all: boolean; top: number }) => {
    const first = all ? 0 : Math.floor(top / rowHeight);
    return <>
      <div class="score"><span class="points">{points}</span><span class="combo">{combo}</span><span class="multiplier">{multiplier}</span></div>
      <div class="list" onScroll={(event) => { scrolled = event.currentTarget.scrollTop; draw(); }}>
        <div style={{ height: `${songs.length * rowHeight}px` }}>
          {songs.slice(first, all ? undefined : first + visibleRows).map((song, i) =>
            <button key={song.id} class="row" style={{ top: `${(first + i) * rowHeight}px` }}><b>{song.title}</b><span>{song.artist}</span></button>)}
        </div>
      </div>
    </>;
  };
  const draw = () => render(<App songs={current} all={drawAll} top={scrolled} />, root);
  draw();
  return {
    setSongs(songs, all) { current = songs; drawAll = all; draw(); },
    setScore(value) { score.value = value; },
  };
};
