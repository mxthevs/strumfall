// The server of the repository, with the builds of this application.
//   /audio-check/   plays a whole song by itself. /audio-check/calibration.html calibrates with a made-up player
// Usage: node scripts/serve.mjs   (port 4300)
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve as serveBuild } from "../../scripts/serve.mjs";

const root = resolve(import.meta.dirname, "..");
const audioCheck = { address: "/audio-check/", folder: join(root, "dist-checks"), start: "whole-game.html" };

export const serve = (options) => serveBuild({ folder: join(root, "dist"), more: [audioCheck], ...options });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: 4300 });
  console.log(
    `The game: ${url}/\nThe privacy check: ${url}/check\nThe measurement page: ${url}/audio-check/\nThe catalog of notes: ${url}/audio-check/catalog/index.html\nPress Ctrl+C to stop`,
  );
}
