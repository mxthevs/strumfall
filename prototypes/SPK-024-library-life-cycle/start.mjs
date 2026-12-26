// Starts both servers of the sitting: the library check on 4280, and the skeleton of SPK-025 on 4290. Usage: node start.mjs
import { spawn } from "node:child_process";
for (const file of ["shared/serve.mjs", "SPK-025-tool-skeleton/serve.mjs"]) spawn(process.execPath, [file], { cwd: new URL("..", import.meta.url), stdio: "inherit" });
