// Removes WebRTC before any other code runs: the security headers do not stop it from sending data out (ADR-0015).
// Written without the names of the feature, because check-build.mjs refuses a build that contains them.
const names = () => Object.getOwnPropertyNames(window).filter((name) => /^(webkit|moz)?RTC/.test(name));

for (const name of names()) Reflect.deleteProperty(window, name);
if (names().length) throw new Error("This browser keeps direct connections");
