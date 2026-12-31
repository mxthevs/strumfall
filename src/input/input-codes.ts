/** What can go wrong with a device while a song is played (SPEC-009, F-19). */
export const INPUT_CODES = ["guitar-disconnected"] as const;
export type InputCode = (typeof INPUT_CODES)[number];
