// Parts 1 to 3 in an installed Windows browser. Usage: node run.mjs edge|firefox   (after building "dist" and "dist-two", see README)
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { rmSync } from "node:fs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { headers, serve } from "./serve.mjs";
const name = process.argv[2];
let failures = 0;
const check = (what, good, detail = "") => { if (!good) failures += 1; console.log(`${good ? "ok  " : "FAIL"} ${name}: ${what}${detail ? `: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };
// A listener on Windows itself, at its own network address: Firefox sends nothing to WSL's address, even without headers
const listener = spawn("/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe", ["-NoProfile", "-Command", `$ip = (Get-NetIPConfiguration | Where-Object IPv4DefaultGateway | Select-Object -First 1).IPv4Address.IPAddress; $u = New-Object Net.Sockets.UdpClient 0; Write-Output "$($ip):$($u.Client.LocalEndPoint.Port)"; $from = New-Object Net.IPEndPoint ([Net.IPAddress]::Any), 0; while ($true) { [void]$u.Receive([ref]$from); Write-Output packet }`], { cwd: "/mnt/c", stdio: ["ignore", "pipe", "inherit"] });
let packets = 0;
const udpAddress = await new Promise((done) => listener.stdout.on("data", (data) => { for (const line of data.toString().trim().split(/\r?\n/)) if (line === "packet") packets += 1; else done(line); }));
const strict = await serve({ udpAddress }), control = await serve({ udpAddress, withHeaders: false });
const blockAll = await serve({ udpAddress, extra: { "content-security-policy": `${headers["content-security-policy"]}; webrtc 'block'` } });
let browser = await openBrowser(name, { headless: true, timeoutMs: 100000, keepProfile: true });
const profile = browser.profile;
const state = async (address) => {
  await browser.navigate(address);
  return browser.evaluate("(async () => { for (let i = 0; i < 200 && !window.skeleton; i += 1) await new Promise((r) => setTimeout(r, 50)); return window.skeleton ? { ...skeleton.state, problems: skeleton.problems } : { failed: document.body.innerText.slice(0, 200) }; })()");
};
const works = (s, version, more = {}) => s.version === version && s.songs === 3000 && s.seconds === 70 && s.calls === 1 && s.worklet && s.isolated && !s.problems.length && Object.entries(more).every(([key, value]) => s[key] === value);
const send = async (server) => {
  packets = 0;
  await browser.navigate(`${server.url}/?check`);
  const report = await browser.evaluate("(async () => { for (let i = 0; i < 300 && !window.report; i += 1) await new Promise((r) => setTimeout(r, 50)); return window.report; })()");
  await sleep(500);
  if (packets) report.arrived.push("webrtc");
  return report;
};
try {
  const first = await state(`${strict.url}/`);
  check("1. runs under the headers, no violation", works(first, "one"), first);
  const open = await send(control);
  check("3. control without headers: all seven arrive", open.arrived.length === 7, open.arrived);
  const closed = await send(strict);
  check("3. with the headers: the six earlier ways do not arrive", !closed.arrived.some((way) => way !== "webrtc"), { arrived: closed.arrived, blocked: closed.blocked });
  check("3. with the headers: WebRTC does not arrive", !closed.arrived.includes("webrtc"), closed.results.webrtc);
  const extra = await send(blockAll);
  console.log(`info ${name}: with webrtc 'block' added, arrived: ${JSON.stringify(extra.arrived)}, WebRTC: ${extra.results.webrtc}`);

  // Two ways around the missing rule: removing the feature, and what an empty frame still offers
  const peer = (from) => `(async () => { const Peer = ${from}; if (!Peer) return "no such feature"; const p = new Peer({ iceServers: [{ urls: "stun:${udpAddress}" }] }); p.createDataChannel("x"); await p.setLocalDescription(await p.createOffer()); await new Promise((r) => setTimeout(r, 2000)); p.close(); return "tried"; })()`;
  await state(`${strict.url}/`);
  await browser.evaluate("(delete window.RTCPeerConnection, delete window.webkitRTCPeerConnection, delete window.mozRTCPeerConnection, null)");
  packets = 0;
  const removed = await browser.evaluate(peer("window.RTCPeerConnection"));
  console.log(`info ${name}: after removing the feature: ${removed}, packets ${packets}`);
  const frame = await browser.evaluate(peer("document.body.appendChild(document.createElement('iframe')).contentWindow.RTCPeerConnection")).catch((error) => error.message);
  await sleep(500);
  console.log(`info ${name}: through an empty frame: ${frame}, packets ${packets}`);

  await strict.stop();
  const offline = await state(`${strict.url}/`);
  check("2. starts with the server stopped", works(offline, "one", { controlled: true }), offline.failed ?? "");
  await browser.close();
  browser = await openBrowser(name, { headless: true, timeoutMs: 100000, profile, keepProfile: true });
  const restarted = await state(`${strict.url}/`);
  check("2. the same after a browser restart", works(restarted, "one", { controlled: true }), restarted.failed ?? "");
  strict.state.folder = "dist-two";
  await strict.again();
  const waiting = await browser.evaluate("(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let i = 0; i < 100 && !r.waiting; i += 1) await new Promise((s) => setTimeout(s, 50)); return { waiting: Boolean(r.waiting), later: await window.skeleton.later() }; })()");
  check("2. a new version waits, and the open page keeps its own files", waiting.waiting && waiting.later === "one", waiting);
  const reload = await state(`${strict.url}/`);
  console.log(`info ${name}: a reload while the page is open shows version ${reload.version}`);
  if (name === "edge") await browser.send("Page.navigate", { url: "about:blank" }); else await browser.send("browsingContext.navigate", { context: browser.context, url: "about:blank", wait: "complete" });
  await sleep(1500);
  console.log(`info ${name}: after leaving for an empty page and returning: version ${(await state(`${strict.url}/`)).version}`);
  await browser.close();
  browser = await openBrowser(name, { headless: true, timeoutMs: 100000, profile, keepProfile: true });
  const next = await state(`${strict.url}/`);
  check("2. the next visit has the new version", works(next, "two", { controlled: true }) && (await browser.evaluate("skeleton.later()")) === "two", next.version);
} catch (error) { failures += 1; console.log(`FAIL ${name}: ${error.stack}`); } finally {
  await browser.close().catch(() => {});
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  listener.kill();
  for (const server of [strict, control, blockAll]) server.close();
}
process.exitCode = failures ? 1 : 0;
