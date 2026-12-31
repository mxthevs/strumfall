// What Windows knows about a browser that was started with its own profile: its memory, and its window.
import { setTimeout as wait } from "node:timers/promises";
import { powershell } from "./powershell.mjs";

/** Firefox names the kind of a process last in its command line, and Chromium in two options. */
function kindOf(line) {
  const named = line.match(/--utility-sub-type=([\w.]+)/) ?? line.match(/--type=([\w-]+)/);
  if (named) return named[1];
  return line.includes("-contentproc") ? line.trim().split(/\s+/).at(-1) : "main";
}

/** The private memory of all processes of this browser, in MB. */
export function memoryOf(profileName) {
  const query = `Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(msedge|firefox)' }`;
  const fields = "ProcessId,ParentProcessId,CommandLine,@{n='Memory';e={[double]$_.PrivatePageCount}}";
  const all = JSON.parse(powershell(`@(${query} | Select-Object ${fields}) | ConvertTo-Json -Compress`));
  const family = new Set(all.filter((each) => each.CommandLine?.includes(profileName)).map((each) => each.ProcessId));
  for (let size = 0; size !== family.size; ) {
    size = family.size;
    for (const each of all) if (family.has(each.ParentProcessId)) family.add(each.ProcessId);
  }
  const kinds = {};
  let total = 0;
  for (const { ProcessId, CommandLine, Memory } of all) {
    if (!family.has(ProcessId)) continue;
    const kind = kindOf(CommandLine ?? "");
    kinds[kind] = Math.round((kinds[kind] ?? 0) + Memory / 1e6);
    total += Memory / 1e6;
  }
  return { total: Math.round(total), kinds };
}

/**
 * A window behind another one is drawn less often (SPK-006), so whoever measures frames must be in front. This takes
 * the focus away from whatever the person is using.
 */
export function windowOf(profileName) {
  const signature =
    '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr w, int how); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();';
  const find = [
    `Add-Type 'using System; using System.Runtime.InteropServices; public static class Win { ${signature} }'`,
    `$ids = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${profileName}*' } | ForEach-Object ProcessId`,
    "$w = (Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1).MainWindowHandle",
  ].join("; ");
  const isInFront = () => powershell(`${find}; [Win]::GetForegroundWindow() -eq $w`) === "True";
  return {
    isInFront,
    async bringToFront() {
      // Windows refuses a direct request of a background program, but gives the focus to a window that is restored
      const minimize = "[void][Win]::ShowWindow($w, 6)";
      const restore = "[void][Win]::ShowWindow($w, 9)";
      powershell(`${find}; ${minimize}; Start-Sleep -Milliseconds 300; ${restore}`);
      await wait(500);
      if (!isInFront()) throw new Error("The window did not come to the front");
    },
  };
}
