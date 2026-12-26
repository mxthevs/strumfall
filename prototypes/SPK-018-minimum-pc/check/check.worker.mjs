import { openStem, trimmed } from "./stems.mjs";
onmessage = async ({ data }) => {
  if (data.hello) { postMessage({ hello: true }); return; }
  try {
    const stem = await openStem(data.file);
    let samples = 0;
    let loudest = 0;
    for await (const chunk of trimmed(stem)) { samples += chunk[0].length; for (const value of chunk[0]) loudest = Math.max(loudest, Math.abs(value)); }
    if (loudest < 0.1) throw new Error("The decoded sound is silent");
    postMessage({ seconds: Number((samples / stem.config.sampleRate).toFixed(3)), loudest: Number(loudest.toFixed(2)) });
  } catch (error) { postMessage({ error: `${error.name}: ${error.message}` }); }
};
