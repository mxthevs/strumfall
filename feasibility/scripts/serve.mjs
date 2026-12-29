// The server of the repository, with the builds of this application.
//   /audio-check/   judges the sound and the song clock in this browser (checks/audio.ts)
// Usage: node scripts/serve.mjs   (port 4300)
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve as serveBuild } from "../../scripts/serve.mjs";

const root = resolve(import.meta.dirname, "..");
const audioCheck = { address: "/audio-check/", folder: join(root, "dist-checks"), start: "audio.html" };

export const serve = (options) => serveBuild({ folder: join(root, "dist"), more: [audioCheck], ...options });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: 4300 });
  console.log(
    `The game: ${url}/\nThe privacy check: ${url}/check\nThe audio check: ${url}/audio-check/\nPress Ctrl+C to stop`,
  );
}
