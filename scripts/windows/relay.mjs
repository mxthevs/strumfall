// The way from WSL2 to a port that only Windows itself can reach (SPK-001).
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { POWERSHELL, toWindows } from "./powershell.mjs";

/**
 * Each connection gets its own PowerShell process, the only way in under WSL's NAT networking. The relay listens on
 * another port than the browser: WSL forwards its ports to Windows, so the same one would connect the relay to itself.
 */
export async function openRelay(port) {
  const script = toWindows(fileURLToPath(new URL("relay.ps1", import.meta.url)));
  const connections = new Set();
  const server = createServer((socket) => {
    const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Port", port];
    const child = spawn(POWERSHELL, args, { cwd: "/mnt/c", stdio: ["pipe", "pipe", "ignore"] });
    connections.add(child);
    socket.once("data", (first) => {
      // Firefox only accepts requests whose Host header names its own port
      const text = first.toString("latin1").replace(/^(host: 127\.0\.0\.1):\d+/im, `$1:${port}`);
      child.stdin.write(Buffer.from(text, "latin1"));
      socket.pipe(child.stdin);
    });
    child.stdin.on("error", () => {});
    child.stdout.pipe(socket).on("error", () => {});
    socket
      .on("close", () => {
        connections.delete(child);
        child.kill();
      })
      .on("error", () => {});
  });
  await new Promise((ready, failed) => server.once("error", failed).listen(0, "127.0.0.1", ready));
  return {
    port: server.address().port,
    close() {
      for (const child of connections) child.kill();
      server.close();
    },
  };
}
