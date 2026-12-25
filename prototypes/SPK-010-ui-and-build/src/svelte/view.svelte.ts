import { flushSync, mount } from "svelte";
import App from "./App.svelte";
import type { CreateUi, Score, Song } from "../types";

export const createUi: CreateUi = (root) => {
  // Raw state: the lists are replaced as a whole, so tracking each song would only cost time
  let score = $state.raw<Score>({ points: 0, combo: 0, multiplier: 1 });
  let songs = $state.raw<Song[]>([]);
  let all = $state(false);
  mount(App, { target: root, props: { view: { get score() { return score; }, get songs() { return songs; }, get all() { return all; } } } });
  flushSync();
  return {
    setSongs(newSongs, drawAll) { songs = newSongs; all = drawAll; flushSync(); },
    setScore(value) { score = value; flushSync(); },
  };
};
