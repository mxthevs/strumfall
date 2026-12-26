// Compares files and songs in Edge while Safari's decoding is imitated. Usage: node run-imitated.mjs [--assume]
//   --assume uses the delays of Edge and Firefox instead of measuring, which must fail.
import { writeFileSync } from "node:fs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser("edge", { headless: true, timeoutMs: 120000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-019-audio-variants/?imitate`);
  const report = await browser.evaluate(`import("./safari-decoding.mjs").then(() => runAll({ together: true, assume: ${process.argv.includes("--assume")} }))`, { gesture: true });
  writeFileSync(new URL(`results/edge-imitating-safari${process.argv.includes("--assume") ? "-assume" : ""}.json`, import.meta.url), JSON.stringify(report, null, 1));
  if (report.delays) console.log("measured delays", JSON.stringify(report.delays));
  for (const { name, worstMs, wholeWorstMs, equal, error } of report.files) console.log(name, "pieces", worstMs, "whole", wholeWorstMs, equal ?? "", error ?? "");
  for (const { title, fallback, passed, error, stems } of report.songs) console.log(passed ? "pass" : "FAIL", title, fallback ? "(fallback)" : "", error ?? "", stems?.map(({ missing, worstMs }) => `${missing}/${worstMs}`).join(" "));
} finally { await browser.close(); web.close(); }
