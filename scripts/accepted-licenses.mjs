// The licenses that the owner accepted (docs/licensing/policy.md, "Dependencies"). A change needs their approval (G9).
export const forPlayers = ["MIT", "Apache-2.0"];
export const forFonts = ["OFL-1.1"];
export const forTools = [...forPlayers, "ISC", "BSD-3-Clause", "MPL-2.0"];

// "MIT OR Apache-2.0" leaves us the choice. Any other combination is refused until somebody has looked at it
export const isAccepted = (license, accepted) => license.split(" OR ").some((choice) => accepted.includes(choice));
