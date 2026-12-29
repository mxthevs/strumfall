// Controls a Windows browser from WSL2. Shared by the checks of installed browsers; see SPK-001 for how it works.
// Disposable: production gets its own tool (ADR-0008).
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const powershellFile = "/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe";
export const powershell = (command) => {
  return execFileSync(powershellFile, ["-NoProfile", "-Command", command], { cwd: "/mnt/c", maxBuffer: 1e8 })
    .toString()
    .trim();
};
export const toWindows = (path) => execFileSync("wslpath", ["-w", path]).toString().trim();

const browsers = {
  edge: {
    port: 9333,
    file: "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    args: (port, profile, headless) => {
      return [
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profile}`,
        "--no-first-run",
        "--no-default-browser-check",
        // Without this, Chromium suspends animation frames when another window covers this one.
        "--disable-features=CalculateNativeWinOcclusion",
        ...(headless ? ["--headless=new"] : []),
        "about:blank",
      ];
    },
  },
  firefox: {
    port: 9334,
    file: "/mnt/c/Program Files/Mozilla Firefox/firefox.exe",
    args: (port, profile, headless) => {
      return [
        "--no-remote",
        "--profile",
        profile,
        `--remote-debugging-port=${port}`,
        ...(headless ? ["--headless"] : []),
        "about:blank",
      ];
    },
  },
};

function connect(address, onEvent) {
  const socket = new WebSocket(address);
  const pending = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method) onEvent?.(message);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const send = (method, params = {}) => {
    return new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, (m) => {
        return m.error
          ? reject(new Error(`${method}: ${JSON.stringify(m.error)} ${m.message ?? ""}`))
          : resolve(m.result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  };
  return new Promise((resolve, reject) => {
    socket.onopen = () => resolve(send);
    socket.onerror = () => reject(new Error(`Cannot connect to ${address}`));
  });
}

async function retry(action, attempts = 20) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      if (attempt === attempts) throw error;
      await sleep(500);
    }
  }
}

// profile: a Linux path below the Windows temporary folder from an earlier run, to test what survives a browser restart.
// keepProfile: leave the profile for such a run. Whoever keeps one must remove it.
export async function openBrowser(
  name,
  { headless = false, timeoutMs = 45000, onEvent, profile: oldProfile, keepProfile = false } = {},
) {
  const browser = browsers[name];
  if (!browser) throw new Error("The browser must be edge or firefox");
  // Several sessions use the same port. A second browser there would be controlled, and closed, by the wrong one
  if (
    powershell(
      `@(Get-NetTCPConnection -State Listen -LocalPort ${browser.port} -ErrorAction SilentlyContinue).Count`,
    ) !== "0"
  ) {
    throw new Error(`Port ${browser.port} is in use: another test already controls ${name}`);
  }
  const tempRoot = execFileSync("wslpath", ["-u", powershell("[IO.Path]::GetTempPath()")])
    .toString()
    .trim();
  const profile = oldProfile ?? mkdtempSync(`${tempRoot}/strumfall-profile-`);
  if (name === "firefox") {
    writeFileSync(
      `${profile}/user.js`,
      [
        'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
        'user_pref("browser.aboutwelcome.enabled", false);',
        'user_pref("browser.shell.checkDefaultBrowser", false);',
      ].join("\n"),
    );
  }

  // Each connection gets its own PowerShell process, which is the only way in under WSL's NAT networking.
  // The relay must use a different port: WSL forwards its listening ports to Windows, so reusing the
  // browser's port takes it from the browser and makes the relay connect to itself.
  const relayScript = toWindows(fileURLToPath(new URL("relay.ps1", import.meta.url)));
  const connections = new Set();
  const relay = createServer((socket) => {
    const child = spawn(
      powershellFile,
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", relayScript, "-Port", browser.port],
      { cwd: "/mnt/c", stdio: ["pipe", "pipe", "ignore"] },
    );
    connections.add(child);
    // Firefox only accepts requests whose Host header names its own port
    socket.once("data", (first) => {
      child.stdin.write(
        Buffer.from(first.toString("latin1").replace(/^(host: 127\.0\.0\.1):\d+/im, `$1:${browser.port}`), "latin1"),
      );
      socket.pipe(child.stdin);
    });
    child.stdin.on("error", () => {});
    child.stdout.pipe(socket).on("error", () => {});
    socket.on("close", () => child.kill()).on("error", () => {});
  });
  await new Promise((ready, failed) => relay.once("error", failed).listen(0, "127.0.0.1", ready));
  const child = spawn(browser.file, browser.args(browser.port, toWindows(profile), headless), {
    cwd: "/mnt/c",
    stdio: "ignore",
  });

  let send;
  let context;
  let stage = "connecting";
  const watchdog = setTimeout(async () => {
    console.error(`Timed out while ${stage}`);
    await close().catch((error) => console.error(error.message));
    process.exit(1);
  }, timeoutMs);
  async function close() {
    clearTimeout(watchdog);
    if (send) {
      await Promise.race([send(name === "edge" ? "Browser.close" : "browser.close").catch(() => {}), sleep(3000)]);
    }
    await sleep(1500);
    child.kill();
    for (const connection of connections) connection.kill();
    relay.close();
    if (!keepProfile) {
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
      } catch (error) {
        console.error(`Profile not removed: ${error.code}`);
      }
    }
  }
  try {
    const base = `127.0.0.1:${relay.address().port}`;
    if (name === "edge") {
      const page = await retry(async () => {
        return (
          (await (await fetch(`http://${base}/json/list`)).json()).find((t) => t.type === "page") ??
          Promise.reject(new Error("No page yet"))
        );
      });
      send = await connect(
        page.webSocketDebuggerUrl.replace(`:${browser.port}/`, `:${relay.address().port}/`),
        onEvent,
      );
    } else {
      send = await retry(() => connect(`ws://${base}/session`, onEvent));
      await send("session.new", { capabilities: {} });
      context = (await send("browsingContext.getTree")).contexts[0].context;
    }
  } catch (error) {
    await close();
    throw error;
  }

  // Evaluates an expression, waits for it if it is a promise, and returns a JSON-compatible value.
  // Browsers only start audio after a click or key press; gesture marks the call as one.
  async function evaluate(expression, { gesture = false } = {}) {
    stage = `evaluating ${expression.slice(0, 80)}`;
    const wrapped = `(async () => JSON.stringify(await (${expression})) ?? "null")()`;
    if (name === "edge") {
      const { result, exceptionDetails } = await send("Runtime.evaluate", {
        expression: wrapped,
        awaitPromise: true,
        returnByValue: true,
        userGesture: gesture,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return JSON.parse(result.value);
    }
    const outcome = await send("script.evaluate", {
      expression: wrapped,
      target: { context },
      awaitPromise: true,
      userActivation: gesture,
    });
    if (outcome.type === "exception") throw new Error(outcome.exceptionDetails.text);
    return JSON.parse(outcome.result.value);
  }
  async function navigate(url) {
    stage = "navigating";
    if (name === "edge") await send("Page.navigate", { url });
    else await send("browsingContext.navigate", { context, url, wait: "complete" });
    await retry(async () => {
      if (!(await evaluate("document.readyState === 'complete' && location.href.startsWith('http')"))) {
        throw new Error("Not loaded");
      }
    });
  }
  // Total bytes read from any source, and private memory, over all processes of this browser instance.
  const profileName = profile.split("/").pop();
  function processTotals() {
    const root = `Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(msedge|firefox)' }`;
    const all = JSON.parse(
      powershell(
        `@(${root} | Select-Object ProcessId,ParentProcessId,CommandLine,@{n='Read';e={[double]$_.ReadTransferCount}},@{n='Memory';e={[double]$_.PrivatePageCount}}) | ConvertTo-Json -Compress`,
      ),
    );
    const family = new Set(all.filter((p) => p.CommandLine?.includes(profileName)).map((p) => p.ProcessId));
    for (let grew = true; grew; ) {
      grew = false;
      for (const p of all) {
        if (family.has(p.ParentProcessId) && !family.has(p.ProcessId)) {
          family.add(p.ProcessId);
          grew = true;
        }
      }
    }
    const mine = all.filter((p) => family.has(p.ProcessId));
    const sum = (key) => Math.round(mine.reduce((total, p) => total + p[key], 0) / 1e6);
    // Kind of each process: Firefox names it last in its command line, Chromium in --type and --utility-sub-type
    const kinds = {};
    for (const p of mine) {
      const line = p.CommandLine ?? "";
      const kind =
        line.match(/--utility-sub-type=([\w.]+)/)?.[1] ??
        line.match(/--type=([\w-]+)/)?.[1] ??
        (line.includes("-contentproc") ? line.trim().split(/\s+/).at(-1) : "main");
      kinds[kind] = Math.round((kinds[kind] ?? 0) + p.Memory / 1e6);
    }
    return { kinds, processes: mine.length, readMB: sum("Read"), memoryMB: sum("Memory") };
  }
  // A browser window behind another one draws at only about 87 frames per second on a 180 Hz display (SPK-006),
  // so timing runs must be in front. This takes focus away from whatever the person is using.
  const findWindow = `Add-Type 'using System; using System.Runtime.InteropServices; public static class Win { [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr w, int how); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); }'; $ids = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${profileName}*' } | ForEach-Object ProcessId; $w = (Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1).MainWindowHandle;`;
  const isInFront = () => powershell(`${findWindow} [Win]::GetForegroundWindow() -eq $w`) === "True";
  async function focus() {
    // Windows refuses a direct request for focus from a background program, but restoring a window grants it
    powershell(
      `${findWindow} [void][Win]::ShowWindow($w, 6); Start-Sleep -Milliseconds 300; [void][Win]::ShowWindow($w, 9)`,
    );
    await sleep(500);
    if (!isInFront()) throw new Error("The window did not come to the front");
  }
  const minimize = () => powershell(`${findWindow} [void][Win]::ShowWindow($w, 6)`);
  const restore = () => powershell(`${findWindow} [void][Win]::ShowWindow($w, 9)`);
  // Address for other tools that speak the Chrome DevTools Protocol, such as Playwright
  const cdpAddress = async () => {
    return (
      await (await fetch(`http://127.0.0.1:${relay.address().port}/json/version`)).json()
    ).webSocketDebuggerUrl.replace(/:\d+\//, `:${relay.address().port}/`);
  };
  return {
    name,
    profile,
    cdpAddress,
    profileName,
    send,
    context,
    evaluate,
    navigate,
    focus,
    isInFront,
    minimize,
    restore,
    processTotals,
    close,
  };
}
