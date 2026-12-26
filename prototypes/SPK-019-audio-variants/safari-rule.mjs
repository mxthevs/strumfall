// Imitates Safari's rule in Edge: sound starts only shortly after a click, and otherwise resume() stays pending without an error
// (WebKit 30370f3, Source/WebCore/Modules/webaudio/AudioContext.cpp, lines 98-106 and 337-340).
let clicked = -Infinity;
const allowed = new WeakSet();
const { resume } = AudioContext.prototype;
addEventListener("click", () => { clicked = performance.now(); }, { capture: true });
const recent = () => performance.now() - clicked < 5000;
const Original = AudioContext;
globalThis.AudioContext = class extends Original { constructor(options) { super(options); if (recent()) allowed.add(this); else super.suspend(); } };
Original.prototype.resume = function () { if (recent()) allowed.add(this); return allowed.has(this) ? resume.call(this) : new Promise(() => {}); };
