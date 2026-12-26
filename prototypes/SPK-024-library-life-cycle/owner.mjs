// Guides a person through the real folder dialog, which cannot be automated in Firefox and Safari
import { openStore } from "./store.mjs";
const $ = (id) => document.getElementById(id);
const agent = navigator.userAgent, browser = /Firefox/.test(agent) ? "firefox" : /Edg/.test(agent) ? "edge" : /Chrome/.test(agent) ? "chrome" : "safari";
const save = (name, value) => fetch(`/report/SPK-024-library-life-cycle/${browser}-${name}`, { method: "PUT", body: JSON.stringify({ agent, ...value }) });
const store = await openStore();
// Known by its contents, not by the address: a browser that restores its windows opens the page as it was
const songs = await store.songs();
if (songs.some((song) => song.id === "synthetic-0") || new URLSearchParams(location.search).has("again")) {
  songs.sort((a, b) => a.title.localeCompare(b.title));
  $("done").replaceChildren(...songs.slice(0, 30).map((song) => { const row = document.createElement("li"); row.textContent = song.title; return row; }));
  const ms = Math.round(performance.now());
  await save("restart", { songs: songs.length, ms });
  $("folder").hidden = true;
  $("now").textContent = "Finished. You can close this page.";
  $("status").textContent = `${songs.length} songs listed in ${ms} ms`;
} else {
  const expected = await (await fetch("results/library/expected.json")).json();
  const same = (a, b) => JSON.stringify(a).normalize("NFC") === JSON.stringify(b).normalize("NFC");
  const entries = (object) => Object.entries(object).sort(([a], [b]) => a.localeCompare(b));
  const steps = [
    { say: "1 of 4: choose the folder first / Synthetic Library.", good: ({ happened }) => happened.added?.length === 203 },
    { say: "2 of 4: choose the same folder again.", good: ({ happened, opened }) => !opened.length && !Object.keys(happened).length },
    { say: "3 of 4: choose the folder second / Synthetic Library.", good: ({ happened, opened, problems }) => same(entries(happened), entries(expected.happened)) && same(opened, expected.opened) && problems.length === Object.keys(expected.problems).length },
  ];
  const results = [];
  let step = 0;
  const show = () => { $("now").textContent = steps[step]?.say ?? "4 of 4: press the button."; $("folder").hidden = !steps[step]; $("fill").hidden = Boolean(steps[step]); $("folder").value = ""; };
  const add = (text) => { const row = document.createElement("li"); row.textContent = text; $("done").append(row); };
  $("folder").addEventListener("change", async () => {
    const files = [...$("folder").files], arrived = performance.now();
    if (!files.some((file) => file.webkitRelativePath.startsWith("Synthetic Library/"))) { $("status").textContent = "That is another folder. Please choose the one named Synthetic Library."; show(); return; }
    if (step === 0) await store.replace([]);
    $("status").textContent = "Reading...";
    const answer = await new Promise((done) => {
      const worker = new Worker(new URL("import.worker.mjs", import.meta.url), { type: "module" });
      worker.onerror = (event) => done({ failed: event.message });
      worker.onmessage = ({ data }) => { if (data.reading || data.writing) return; worker.terminate(); done(data); };
      worker.postMessage({ files: files.map((file) => ({ path: file.webkitRelativePath.slice("Synthetic Library/".length), file })) });
    });
    const good = Boolean(answer.report && steps[step].good(answer.report));
    results.push({ step: step + 1, good, files: files.length, ms: Math.round(performance.now() - arrived), ...answer });
    await save("library", { results });
    add(`Step ${step + 1}: ${good ? "as expected" : "different from what was expected (saved in the report)"}`);
    $("status").textContent = "";
    step += 1; show();
  });
  $("fill").addEventListener("click", async () => {
    const [song] = (await store.songs()).filter((one) => one.status === "ready");
    await store.replace(Array.from({ length: 5000 }, (_, i) => ({ ...song, id: `synthetic-${i}`, path: `Pack/${i}`, title: `Synthetic Song ${i}` })));
    $("fill").hidden = true;
    $("now").textContent = "Now close the whole browser, open it again, and open this page once more.";
  });
  show();
}
