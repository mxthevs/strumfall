// Tries to send data out, and saves what arrived. Also runs in Safari, where nothing can be automated
type Way = () => unknown;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
export async function attempts(other: string, udp: string) {
	const hidden = document.createElement("iframe");
	hidden.name = "hidden";
	hidden.hidden = true;
	document.body.append(hidden); // After naming it: Chromium ignores a later name
	const ways: Record<string, Way> = {
		fetch: () => fetch(`${other}/fetch`, { method: "POST", mode: "no-cors", body: "x" }),
		xhr: () =>
			new Promise((done, failed) => {
				const request = new XMLHttpRequest();
				request.open("POST", `${other}/xhr`);
				request.onload = done;
				request.onerror = () => failed(new Error("refused"));
				request.send("x");
			}),
		beacon: () => navigator.sendBeacon(`${other}/beacon`, "x"),
		socket: () =>
			new Promise((done, failed) => {
				const socket = new WebSocket(`${other.replace("http", "ws")}/socket`);
				socket.onopen = done;
				socket.onerror = () => failed(new Error("refused"));
			}),
		picture: () =>
			new Promise((done, failed) => {
				const picture = new Image();
				picture.onload = done;
				picture.onerror = () => failed(new Error("refused"));
				picture.src = `${other}/picture?x`;
			}),
		form: () => {
			const form = document.body.appendChild(document.createElement("form"));
			form.action = `${other}/form`;
			form.target = "hidden";
			form.submit();
		},
		webrtc: async () => {
			const peer = new RTCPeerConnection({
				iceServers: [{ urls: `stun:${udp}` }, { urls: `turn:${udp}?transport=udp`, username: "x", credential: "x" }],
			});
			peer.createDataChannel("x");
			await peer.setLocalDescription(await peer.createOffer());
			await wait(2500);
			peer.close();
		},
	};
	const results: Record<string, string> = {};
	await Promise.all(
		Object.entries(ways).map(async ([name, way]) => {
			try {
				await Promise.race([way(), wait(3000)]);
				results[name] = "no error";
			} catch (error) {
				results[name] = (error as Error).name;
			}
		}),
	);
	return results;
}
export async function check(state: object, problems: string[]) {
	const before = [...problems];
	const { other, udp, headers, next } = await (await fetch("/check.json")).json();
	const results = await attempts(other, udp);
	const arrived = await (await fetch("/arrived")).json();
	const name = `${/Firefox/.test(navigator.userAgent) ? "firefox" : /Edg/.test(navigator.userAgent) ? "edge" : /Chrome/.test(navigator.userAgent) ? "chrome" : "safari"}-${headers}`;
	const report = { state, problems: before, results, arrived, blocked: problems.slice(before.length) };
	Object.assign(window, { report });
	await fetch(`/report/${name}`, { method: "PUT", body: JSON.stringify(report) });
	const text = document.getElementById("state");
	if (text) text.textContent = next ? "Part 1 saved. Continuing..." : "Finished. You can close this page.";
	if (next) location.href = next;
}
