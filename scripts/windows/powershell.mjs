import { execFileSync } from "node:child_process";

export const POWERSHELL = "/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe";

/** Runs a command on Windows, and gives what it writes. */
export function powershell(command) {
  return execFileSync(POWERSHELL, ["-NoProfile", "-Command", command], { cwd: "/mnt/c", maxBuffer: 1e8 })
    .toString()
    .trim();
}
const wslpath = (way, path) => execFileSync("wslpath", [way, path]).toString().trim();
export const toWindows = (path) => wslpath("-w", path);
export const windowsTempFolder = () => wslpath("-u", powershell("[IO.Path]::GetTempPath()"));
export const windowsHomeFolder = () => wslpath("-u", powershell("$env:USERPROFILE"));
