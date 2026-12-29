import { spawn } from "node:child_process";
import { join } from "node:path";

/** Runs a command to its end, and gives everything that it wrote. */
export function run(cwd, command, ...args) {
  return new Promise((done) => {
    const child = spawn(command, args, { cwd });
    let text = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (part) => {
        text += part;
      });
    }
    child.on("error", (error) => done({ failed: true, text: error.message }));
    child.on("close", (code) => done({ failed: code !== 0, text }));
  });
}

/** The same for a tool of the package in that folder. */
export const runTool = (cwd, tool, ...args) => run(cwd, join(cwd, "node_modules/.bin", tool), ...args);
