// Controls the installed Edge or Firefox on Windows from WSL2, which Playwright cannot do (ADR-0008). How it works was
// found out in SPK-001. Each run has a new profile of its own, so nothing of the person's browser is touched.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { powershell, toWindows, windowsTempFolder } from "./powershell.mjs";
import { openRelay } from "./relay.mjs";

const FIREFOX_SETTINGS = [
  'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
  'user_pref("browser.aboutwelcome.enabled", false);',
  'user_pref("browser.shell.checkDefaultBrowser", false);',
];

/** Sends commands over a WebSocket, and gives the result of each. */
function connect(address) {
  const socket = new WebSocket(address);
  const pending = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const send = (method, params = {}) => {
    return new Promise((done, failed) => {
      id += 1;
      pending.set(id, ({ error, message, result }) => {
        if (error) failed(new Error(`${method}: ${JSON.stringify(error)} ${message ?? ""}`));
        else done(result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  };
  return new Promise((done, failed) => {
    socket.onopen = () => done(send);
    socket.onerror = () => failed(new Error(`Cannot connect to ${address}`));
  });
}

async function retry(action) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      if (attempt === 20) throw error;
      await wait(500);
    }
  }
}

/** Edge speaks the Chrome DevTools Protocol. */
const edge = {
  port: 9333,
  file: "/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  args: (port, profile, isHidden) => {
    return [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      // Without this, frames stop when another window covers this one
      "--disable-features=CalculateNativeWinOcclusion",
      ...(isHidden ? ["--headless=new"] : []),
      "about:blank",
    ];
  },
  async control(relayPort) {
    const send = await retry(async () => {
      const pages = await (await fetch(`http://127.0.0.1:${relayPort}/json/list`)).json();
      const page = pages.find(({ type }) => type === "page");
      if (!page) throw new Error("No page yet");
      return connect(page.webSocketDebuggerUrl.replace(`:${edge.port}/`, `:${relayPort}/`));
    });
    return {
      send,
      close: () => send("Browser.close"),
      navigate: (url) => send("Page.navigate", { url }),
      async runBeforePages(source) {
        await send("Page.enable");
        await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${source})()` });
      },
      async evaluate(expression, userGesture) {
        const how = { awaitPromise: true, returnByValue: true, userGesture };
        const { result, exceptionDetails: problem } = await send("Runtime.evaluate", { expression, ...how });
        if (problem) throw new Error(problem.exception?.description ?? problem.text);
        return result.value;
      },
    };
  },
};

/** Firefox speaks WebDriver BiDi. */
const firefox = {
  port: 9334,
  file: "/mnt/c/Program Files/Mozilla Firefox/firefox.exe",
  args: (port, profile, isHidden) => {
    return [
      ...["--no-remote", "--profile", profile, `--remote-debugging-port=${port}`],
      ...(isHidden ? ["--headless"] : []),
      "about:blank",
    ];
  },
  async control(relayPort) {
    const send = await retry(() => connect(`ws://127.0.0.1:${relayPort}/session`));
    await send("session.new", { capabilities: {} });
    const [{ context }] = (await send("browsingContext.getTree")).contexts;
    return {
      send,
      context,
      close: () => send("browser.close"),
      navigate: (url) => send("browsingContext.navigate", { context, url, wait: "complete" }),
      runBeforePages: (source) => send("script.addPreloadScript", { functionDeclaration: source }),
      async evaluate(expression, userActivation) {
        const how = { target: { context }, awaitPromise: true, userActivation };
        const outcome = await send("script.evaluate", { expression, ...how });
        if (outcome.type === "exception") throw new Error(outcome.exceptionDetails.text);
        return outcome.result.value;
      },
    };
  },
};

const BROWSERS = { edge, firefox };

function refuseSecondBrowser(name, port) {
  const listeners = `Get-NetTCPConnection -State Listen -LocalPort ${port} -ErrorAction SilentlyContinue`;
  if (powershell(`@(${listeners}).Count`) === "0") return;
  // Otherwise the wrong browser would be controlled, and closed
  throw new Error(`Port ${port} is in use: another check already controls ${name}`);
}

function makeProfile(name) {
  const profile = mkdtempSync(join(windowsTempFolder(), "strumfall-profile-"));
  if (name === "firefox") writeFileSync(join(profile, "user.js"), FIREFOX_SETTINGS.join("\n"));
  return profile;
}

/**
 * `limitMs`: after this time, everything is closed and the script fails.
 * `profile`: of an earlier run that kept it, to test what survives a restart. Whoever keeps one must remove it.
 */
export async function openBrowser(name, { isHidden = true, limitMs = 45_000, profile, keepProfile = false } = {}) {
  const browser = BROWSERS[name];
  if (!browser) throw new Error("The browser must be edge or firefox");
  refuseSecondBrowser(name, browser.port);
  const folder = profile ?? makeProfile(name);
  const relay = await openRelay(browser.port);
  const args = browser.args(browser.port, toWindows(folder), isHidden);
  const child = spawn(browser.file, args, { cwd: "/mnt/c", stdio: "ignore" });
  let control;
  let doing = "connecting";

  async function close() {
    clearTimeout(limit);
    if (control) await Promise.race([control.close().catch(() => {}), wait(3000)]);
    await wait(1500);
    child.kill();
    relay.close();
    if (keepProfile) return;
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    } catch (error) {
      console.error(`The profile was not removed: ${error.code}`);
    }
  }
  const limit = setTimeout(async () => {
    console.error(`Timed out while ${doing}`);
    await close().catch((error) => console.error(error.message));
    process.exit(1);
  }, limitMs);

  /** Gives the value of an expression, also of a promise. With `gesture`, it counts as a click, which sound needs. */
  async function evaluate(expression, { gesture = false } = {}) {
    doing = `evaluating ${expression.slice(0, 80)}`;
    const asText = `(async () => JSON.stringify(await (${expression})) ?? "null")()`;
    return JSON.parse(await control.evaluate(asText, gesture));
  }
  try {
    control = await browser.control(relay.port);
  } catch (error) {
    await close();
    throw error;
  }
  return {
    profile: folder,
    profileName: basename(folder),
    evaluate,
    runBeforePages: control.runBeforePages,
    /** A command in the browser's own protocol. */
    send: control.send,
    /** The name of the open page in the protocol of Firefox. */
    context: control.context,
    async navigate(url) {
      doing = "navigating";
      await control.navigate(url);
      await retry(async () => {
        const isLoaded = await evaluate("document.readyState === 'complete' && location.href.startsWith('http')");
        if (!isLoaded) throw new Error("Not loaded");
      });
    },
    close,
  };
}
