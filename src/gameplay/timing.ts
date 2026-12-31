// The times that decide about hits (SPEC-001, F-21 to F-23, and SPEC-009, F-11). In seconds.

export const WINDOW = 0.07; // To each side of a note
export const STRUM_WAIT = 0.05; // For the right frets after a strum
export const STRUM_WAIT_BEFORE_WINDOW = 0.025;
export const EXTRA_STRUM_ALLOWED = 0.08; // After a HOPO or tap that was hit without a strum
export const SUSTAIN_WAIT = 0.025; // For the right frets after they were let go
/** Presses may reach the game this late. The longest delay seen was about 20 ms (SPK-021). */
export const LATEST_ARRIVAL = 0.05;
export const ROUNDING = 1e-6; // Exactly 70 ms must hit, although 10.07 - 10 is a little more than 0.07
