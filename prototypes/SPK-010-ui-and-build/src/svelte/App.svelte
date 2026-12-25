<script lang="ts">
  import { rowHeight, visibleRows, type Score, type Song } from "../types";
  let { view }: { view: { score: Score; songs: Song[]; all: boolean } } = $props();
  let top = $state(0);
  const first = $derived(view.all ? 0 : Math.floor(top / rowHeight));
  const shown = $derived(view.songs.slice(first, view.all ? undefined : first + visibleRows));
</script>

<div class="score"><span class="points">{view.score.points}</span><span class="combo">{view.score.combo}</span><span class="multiplier">{view.score.multiplier}x</span></div>
<div class="list" onscroll={(event) => { top = event.currentTarget.scrollTop; }}>
  <div style:height="{view.songs.length * rowHeight}px">
    {#each shown as song, i (song.id)}
      <button class="row" style:top="{(first + i) * rowHeight}px"><b>{song.title}</b><span>{song.artist}</span></button>
    {/each}
  </div>
</div>
