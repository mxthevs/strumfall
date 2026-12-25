export interface Song { id: number; title: string; artist: string }
export interface Score { points: number; combo: number; multiplier: number }
export const rowHeight = 32;
export const visibleRows = 30;
// Every option builds the same setlist and score display. Calls must have changed the page when they return.
export interface Ui {
  setSongs(songs: Song[], all: boolean): void; // all: draw every row, not only the visible ones
  setScore(score: Score): void;
}
export type CreateUi = (root: HTMLElement) => Ui;
