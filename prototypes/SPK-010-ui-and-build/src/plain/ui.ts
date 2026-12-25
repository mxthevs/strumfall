import { rowHeight, visibleRows, type CreateUi, type Song } from "../types";

export const createUi: CreateUi = (root) => {
  const score = document.createElement("div");
  score.className = "score";
  const [points, combo, multiplier] = ["points", "combo", "multiplier"].map((name) => {
    const text = document.createElement("span");
    text.className = name;
    score.append(text);
    return text;
  });
  const list = document.createElement("div");
  list.className = "list";
  const inner = document.createElement("div");
  list.append(inner);
  root.append(score, list);
  let songs: Song[] = [];
  let all = false;
  const draw = () => {
    const first = all ? 0 : Math.floor(list.scrollTop / rowHeight);
    inner.style.height = `${songs.length * rowHeight}px`;
    inner.replaceChildren(...songs.slice(first, all ? undefined : first + visibleRows).map((song, i) => {
      const row = document.createElement("button");
      row.className = "row";
      row.style.top = `${(first + i) * rowHeight}px`;
      const title = document.createElement("b");
      title.textContent = song.title;
      const artist = document.createElement("span");
      artist.textContent = song.artist;
      row.append(title, artist);
      return row;
    }));
  };
  list.addEventListener("scroll", draw);
  return {
    setSongs(newSongs, drawAll) { songs = newSongs; all = drawAll; draw(); },
    setScore(value) {
      points.textContent = String(value.points);
      combo.textContent = String(value.combo);
      multiplier.textContent = `${value.multiplier}x`;
    },
  };
};
