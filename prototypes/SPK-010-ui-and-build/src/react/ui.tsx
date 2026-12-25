import { memo, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { rowHeight, visibleRows, type CreateUi, type Score, type Song } from "../types";

export const createUi: CreateUi = (root) => {
  let updateScore: (score: Score) => void;
  let updateSongs: (state: { songs: Song[]; all: boolean }) => void;
  function ScoreDisplay() {
    const [score, setScore] = useState<Score>({ points: 0, combo: 0, multiplier: 1 });
    updateScore = setScore;
    return <div className="score"><span className="points">{score.points}</span><span className="combo">{score.combo}</span><span className="multiplier">{`${score.multiplier}x`}</span></div>;
  }
  const Row = memo(({ song, top }: { song: Song; top: number }) =>
    <button className="row" style={{ top }}><b>{song.title}</b><span>{song.artist}</span></button>);
  function List() {
    const [{ songs, all }, setSongs] = useState<{ songs: Song[]; all: boolean }>({ songs: [], all: false });
    const [first, setFirst] = useState(0);
    updateSongs = setSongs;
    const start = all ? 0 : first;
    return <div className="list" onScroll={(event) => setFirst(Math.floor(event.currentTarget.scrollTop / rowHeight))}>
      <div style={{ height: songs.length * rowHeight }}>
        {songs.slice(start, all ? undefined : start + visibleRows).map((song, i) => <Row key={song.id} song={song} top={(start + i) * rowHeight} />)}
      </div>
    </div>;
  }
  flushSync(() => createRoot(root).render(<><ScoreDisplay /><List /></>));
  return {
    setSongs(songs, all) { flushSync(() => updateSongs({ songs, all })); },
    setScore(score) { flushSync(() => updateScore(score)); },
  };
};
