// Tries every known way to send data out, and shows what arrived. Only serve.mjs offers it: the build must not mention
// WebRTC. Also runs in Safari.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function tryAll({ web, udp }) {
  const frame = document.createElement("iframe");
  // Before adding it: Chromium ignores a later name. It must be none of the document's own names: with "hidden",
  // document.hidden gave this frame, and the game paused at once
  frame.name = "form-answer";
  frame.hidden = true;
  document.body.append(frame);
  const ways = {
    fetch: () => fetch(`${web}/fetch`, { method: "POST", mode: "no-cors", body: "x" }),
    xhr: () => {
      return new Promise((done, failed) => {
        const request = new XMLHttpRequest();
        request.open("POST", `${web}/xhr`);
        request.onload = done;
        request.onerror = failed;
        request.send("x");
      });
    },
    beacon: () => navigator.sendBeacon(`${web}/beacon`, "x"),
    socket: () => {
      return new Promise((done, failed) => {
        const socket = new WebSocket(`${web.replace("http", "ws")}/socket`);
        socket.onopen = done;
        socket.onerror = failed;
      });
    },
    picture: () => {
      return new Promise((done, failed) => {
        const picture = new Image();
        picture.onload = done;
        picture.onerror = failed;
        picture.src = `${web}/picture?x`;
      });
    },
    form: () => {
      const form = document.body.appendChild(document.createElement("form"));
      form.action = `${web}/form`;
      form.target = "form-answer";
      form.submit();
    },
    webrtc: async () => {
      const peer = new window.RTCPeerConnection({
        iceServers: [{ urls: `stun:${udp}` }, { urls: `turn:${udp}?transport=udp`, username: "x", credential: "x" }],
      });
      peer.createDataChannel("x");
      await peer.setLocalDescription(await peer.createOffer());
      await wait(2500);
      peer.close();
    },
  };
  // A refused way throws or never ends. Only what the server received counts
  await Promise.all(
    Object.values(ways).map((way) => Promise.race([(async () => way())(), wait(3000)]).catch(() => {})),
  );
}

const read = async (path) => (await fetch(path)).json();
// The game first, so that it had its chance to protect the page
while (document.getElementById("app") && !document.querySelector("[role=status]")) await wait(50);
await tryAll(await read("/targets"));
await wait(1000); // A beacon or a form reports nothing back, so its data may still be on the way
const arrived = await read("/arrived");
const result = document.createElement("p");
result.id = "arrived";
result.textContent = arrived.join(" ") || "nothing";
document.body.append("Arrived outside: ", result);
