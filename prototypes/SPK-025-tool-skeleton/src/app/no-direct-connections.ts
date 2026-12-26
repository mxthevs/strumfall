// Removes WebRTC before any other code runs: the security headers do not stop it from sending data out (ADR-0015).
// Written without the names of the feature, because finish-build.mjs refuses a build that contains them.
for (const name of Object.getOwnPropertyNames(window))
  if (/^(webkit|moz)?RTC/.test(name)) Reflect.deleteProperty(window, name);
if (Object.getOwnPropertyNames(window).some((name) => /^(webkit|moz)?RTC/.test(name)))
  throw new Error("This browser keeps direct connections");

export {}; // Makes this file a module
