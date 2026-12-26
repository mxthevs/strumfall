// The moving main menu and song list.
const FIRST = ["Tempo", "Triplet", "Open Note", "Hammer-On", "Long Sustain", "Syncopated", "Three Fret", "Half Time"], LAST = ["Ladder", "Grid", "Study", "Drill", "Test"];
const LONG = { 3: "Synthetic Shuffle in Seven Movements for Five Frets and One Very Patient Drummer", 6: "The Extremely Long Title That Exists Only to Test How Long Titles Behave (Extended Version)", 17: "Alternate Picking Endurance Exercise at One Hundred and Eighty Beats per Minute, Part Two", 38: "Every Chord Shape in Order, Twice, and Then Once More for Good Measure" };
export const songs = Array.from({ length: 40 }, (_, i) => ({ title: LONG[i] ?? `${FIRST[i % 8]} ${LAST[Math.floor(i / 8)]} ${String(i + 1).padStart(2, "0")}`, artist: "Test Fixture", time: `${2 + (i * 7) % 5}:${String((i * 23) % 60).padStart(2, "0")}`, level: 1 + (i * 5) % 6, best: i % 3 ? (18000 + i * 5230).toLocaleString("en-US") : "Not played", shape: i }));
const STILL = matchMedia("(prefers-reduced-motion: reduce)");

export function createMenu(root, choose) {
  const items = [...root.querySelectorAll("button")]; let pick = 0;
  const show = () => { items.forEach((b, i) => b.classList.toggle("on", i === pick)); root.style.setProperty("--pick", pick); };
  items.forEach((b, i) => { b.onmouseenter = () => { pick = i; show(); }; b.onclick = () => { pick = i; show(); choose(b.dataset.go); }; }); show();
  return { move(by) { pick = (pick + by + items.length) % items.length; show(); }, enter() { choose(items[pick].dataset.go); } };
}

// A made-up cover: a sun over waves, different for each song
function cover(svg, i, theme) {
  const x = 25 + (i * 37) % 50, y = 22 + (i * 13) % 26, r = 14 + (i * 7) % 14, waves = Array.from({ length: 7 }, (_, k) => { let d = `M0 ${46 + k * 8}`; for (let px = 0; px <= 100; px += 4) d += `L${px} ${(46 + k * 8 + Math.sin(px * 0.13 * (1 + (i % 4) * 0.3) + k + i) * 3.4).toFixed(1)}`; return `<path d="${d}L100 100L0 100Z" fill="${k % 2 ? theme.ground[1] : theme.lamps[i % 2]}"/>`; }).join("");
  svg.innerHTML = `<rect width="100" height="100" fill="${theme.ground[(i % 2) * 2]}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${theme.light}"/>${waves}`;
}

export function createSongs(root, choose) {
  const $ = (name) => root.querySelector(`[data-song=${name}]`), list = $("list"), ROW = 84;
  let pick = 3, position = 3, running = false, theme, before = 0, timer = 0;
  const rows = songs.map((song, i) => {
    const row = document.createElement("div"); row.className = "row"; row.setAttribute("role", "option"); row.id = `song-${i}`;
    const title = document.createElement("span"), inner = document.createElement("i"), time = document.createElement("b"); title.className = "title"; inner.textContent = song.title; title.append(inner); time.textContent = song.time; row.append(title, time);
    row.onclick = () => { if (i === pick) choose(); else go(i); }; row.onmouseenter = () => wait(row); row.onmouseleave = () => { if (i !== pick) calm(row); else wait(row); }; list.append(row); return row;
  });
  // Long titles wait half a second, then slide to their end, pause, and return
  function calm(row) { row.classList.remove("slide"); row.querySelector("i").getAnimations().forEach((a) => a.cancel()); }
  function slide(row) {
    const inner = row.querySelector("i"), extra = inner.scrollWidth - row.querySelector(".title").clientWidth; if (STILL.matches || extra <= 2 || inner.getAnimations().length) return;
    row.classList.add("slide"); const unit = root.clientWidth / 1280, run = extra / (110 * unit) * 1000, total = run * 2 + 2400, end = `translateX(${-extra - 24 * unit}px)`;
    inner.animate([{ transform: "none", offset: 0 }, { transform: end, offset: run / total }, { transform: end, offset: (run + 1200) / total }, { transform: "none", offset: (run * 2 + 1200) / total }, { transform: "none", offset: 1 }], { duration: total, iterations: Infinity });
  }
  function wait(row) { clearTimeout(timer); timer = setTimeout(() => slide(row), 500); }
  function details() {
    const song = songs[pick]; for (const key of ["title", "artist", "best"]) $(key).textContent = song[key]; $("level").replaceChildren(...Array.from({ length: 6 }, (_, i) => { const dot = document.createElement("i"); dot.className = i < song.level ? "on" : ""; return dot; })); $("level").setAttribute("aria-label", `Difficulty ${song.level} of 6`);
    $("count").textContent = `Song ${pick + 1} of ${songs.length}`; if (theme) cover($("cover"), song.shape, theme);
    $("up").classList.toggle("end", pick === 0); $("down").classList.toggle("end", pick === songs.length - 1); list.setAttribute("aria-activedescendant", `song-${pick}`);
  }
  function go(i) { calm(rows[pick]); pick = Math.max(0, Math.min(songs.length - 1, i)); rows.forEach((row, k) => { row.classList.toggle("on", k === pick); row.setAttribute("aria-selected", k === pick); }); details(); wait(rows[pick]); if (!running) { position = pick; place(); } }
  function place() {
    rows.forEach((row, i) => { const d = i - position, far = Math.abs(d); row.style.visibility = far > 4.6 ? "hidden" : "visible"; if (far <= 4.6) { const push = Math.max(-1, Math.min(1, d)) * 12; row.style.transform = `translateY(calc(${(d * ROW + push).toFixed(2)} * var(--u)))`; row.style.opacity = i === pick ? 1 : Math.max(0.12, 1 - far * 0.2).toFixed(3); } });
    $("thumb").style.top = `${(position / (songs.length - 1)) * 88}%`;
  }
  function frame(now) { if (!running) return; requestAnimationFrame(frame); const dt = Math.min(0.05, (now - before) / 1000); before = now; const d = pick - position; if (Math.abs(d) < 0.001) { if (d) { position = pick; place(); } return; } position = STILL.matches ? pick : position + d * (1 - Math.exp(-dt * 16)); place(); }
  let rolled = 0; root.addEventListener("wheel", (e) => { e.preventDefault(); rolled += e.deltaY; if (Math.abs(rolled) > 40) { go(pick + Math.sign(rolled)); rolled = 0; } }, { passive: false });
  $("up").onclick = () => go(pick - 1); $("down").onclick = () => go(pick + 1); go(3);
  return { move: (by) => go(pick + by), enter: choose, go, current: () => songs[pick], setTheme(next) { theme = next; details(); }, start() { if (!running) { running = true; before = performance.now(); requestAnimationFrame(frame); } wait(rows[pick]); }, stop() { running = false; clearTimeout(timer); calm(rows[pick]); }, settle() { position = pick; place(); } };
}
