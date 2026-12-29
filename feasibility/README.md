# Feasibility application

The minimal application of Phase 4, described in [SPEC-001](../docs/specifications/features/SPEC-001-feasibility-application.md). It is a proof, not the game: nothing here moves to
`src/` without the owner's decision. The folders in `src/` follow [ADR-0005](../docs/decisions/0005-component-boundaries.md).

**So far:** a start page with the diagnostic report, the checks, and the privacy protections (increment 1), the readers for `.chart` and MIDI (increment 2), the rules for hits and combo (increment 3), the keyboard and guitar (increment 4), choosing a folder and a song (increment 5), playing whole audio files with the song clock and pauses (increment 6), calibration with a plain picture and saved values (increment 7), playing whole songs in that picture, with hits, results, and the complete report (increment 8), audio in pieces (increment 9), and the highway with its effects and adaptive resolution (increment 10).

## Commands

Run them in this folder, after `pnpm install`.

| Command | Does |
| --- | --- |
| `pnpm run verify` | Everything below that must pass before a commit, side by side: `check`, `test`, `build`, and `smoke` |
| `pnpm run check` | Format, lint, file names, borders between folders, and types |
| `pnpm run test` | Tests in Node.js and in Chromium, with Vitest |
| `pnpm run build` | Builds into `dist/`, and refuses a build that mentions WebRTC |
| `pnpm run build:hosted` | Builds only the measurement page into `dist-hosted/`, for a private hosted copy |
| `pnpm run smoke` | Tests the build in Playwright's Chromium and Firefox. Needs a build, also of the hosted copy |
| `pnpm run prove` | Makes deliberate mistakes in a copy, to prove that the checks and protections notice them. For changes to the checks |
| `pnpm run dev` | Development server. It has the isolation headers, but not the security policy |
| `pnpm run serve` | Serves the build at `http://localhost:4300/` with all headers. `/check` also tries every way to send data out |

Playwright needs its browsers once: `pnpm exec playwright install chromium firefox`. On Linux, its Firefox also needs the system package `libpulse0` for sound. Without it, the tests of the sound itself are skipped in Firefox, and those of whole songs get an imitated sound output. Its WebGL 2 needs a display. Without one, use `xvfb-run pnpm run smoke`, or every test with the highway fails there.

**The audio check:** `/audio-check/` on the same server plays test sounds with the game's own code and judges them: positions, interruptions, a busy page, and a song of five minutes. From WSL2,
`node scripts/windows-audio-check.mjs edge` (or `firefox`) does this in the installed browsers on Windows and takes about seven minutes. A second number, such as `30`, shortens the long song. It must be at least 12, because parts of 10 seconds are compared.
The script ends with `/audio-check/calibration.html`, where a made-up player with known delays calibrates the game. With `0` as the second number, only that runs, in about two minutes.

**The memory check:** `node scripts/windows-memory-check.mjs edge 20 75` (or `firefox`) plays 20 synthetic songs of 75 seconds in one session, with eight files each, and reads the memory of all processes of the browser. It takes about half an hour.

**The play check:** `node scripts/windows-play-check.mjs edge` (or `firefox`) plays a short synthetic song in the installed browser on Windows, with its real sound output, and prints the report.

**The measurement page:** `/audio-check/whole-game.html` on the same server plays a dense synthetic song with eight files in the real game, by itself, and judges the report by the limits of SPEC-001. It uses the calibration and the resolution that this browser keeps for the game, and sets the resolution to its own choice.

**The picture check:** `node scripts/windows-picture-check.mjs edge 20 1080` (or `firefox`) does this in the installed browser on Windows, for 20 seconds. Instead of `1080`, `automatic` lets the game choose. A fourth value, such as `30`, keeps every frame busy for that many milliseconds, and `once` does it for four seconds.
The window is hidden, unless `visible` follows as the fifth. Click on that window at once, because Windows can open it behind the others, and it then draws slowly. `hosted` as the sixth uses the hosted copy, without our headers. Run one browser at a time.

## Where things are

| Path | Holds |
| --- | --- |
| `src/chart/` | The chart model of [ADR-0006](../docs/decisions/0006-chart-model.md), and the conversion of ticks to seconds |
| `src/formats/read-chart.ts` | Finds the chart of a song and reads it. `chart-file.ts` and `midi-file.ts` hold the rules of each format, and `build-chart.ts` what they share |
| `tests/formats/cases.ts` | One synthetic chart per documented feature, with the expected result written by hand |
| `src/gameplay/judge.ts` | Decides which notes are hit: every rule of F-21 to F-25 |
| `src/gameplay/attempt.ts` | One attempt at a song: turns what is heard into the time of the notes, with the song's delay and the calibration |
| `src/input/` | Keyboard and guitar, turned into the same actions. `layout.ts` holds how the owner's guitar sends its controls, and `guitar.worker.ts` reads WebHID and WebUSB |
| `src/input/check.ts` | The guided check of the guitar, started from the page |
| `src/library/` | Finds and reads the songs of the chosen folder, in a worker. `read-song.ts` turns every problem into a message for the player |
| `tests/library/song-folders.ts` | The synthetic folder tree, with the expected list written by hand |
| `src/audio/` | Loads and plays the sound, measures the decoder delays with two known sounds, and keeps the song clock. `playback.ts` plays until the song pauses |
| `src/audio/sound.ts` | Chooses for each file: in pieces (`pieces.ts`, its worker, and its worklet), or as a whole (`stems.ts`) |
| `src/app/player.ts` | Loads and plays the chosen song with its notes, and says why it paused |
| `tests/scripted-player.ts` | The scripted player of whole songs, and the imitated sound output |
| `src/settings/calibration.ts` | The arithmetic of calibration. `src/app/calibrator.ts` leads through the songs |
| `src/settings/preferences.ts` | Volume, Optional Strumming, and the resolution. `src/app/preferences.ts` keeps them, and `src/app/resolution-memory.ts` the step that was measured |
| `src/storage/settings-store.ts` | Keeps the values in this browser |
| `src/rendering/plain-view.ts` | The plain picture of notes, for calibration |
| `src/rendering/picture.ts` | The picture of a song: prepares the effects, draws each frame, and lowers the resolution. `resolution.ts` holds the rules for that |
| `src/rendering/highway-state.ts` | What the highway shows at a moment, without drawing it. `highway/` draws it with Three.js ([ADR-0017](../docs/decisions/0017-rendering.md)) |
| `src/rendering/rehearsal.ts` | A made-up moment with every kind of note and effect, drawn before a song to prepare and measure |
| `types/three.d.ts` | Our own types for the parts of Three.js that are used, because it brings none |
| `tests/graphics.ts` | Leaves the drawing out where a test is about something else: test computers have no graphics chip |
| `checks/` | The pages of the audio and calibration checks. They are built apart, into `dist-checks/`, and are not part of the game |
| `scripts/make-audio.mjs` | Makes the two known sounds and the test audio. Needs ffmpeg, so the results are committed |
| `src/app/report.ts` | The text of the diagnostic report. It takes only numbers and fixed words, never a browser's error message |
| `../src/app/no-direct-connections.ts` | Removes WebRTC. It must stay the first import of `main.ts` |
| `../scripts/borders.mjs` | The import table of ADR-0005. It writes `biome.json`: change the script, not the file. All other rules come from `biome.jsonc` in the root |
| `../headers.json` | The one copy of the security headers ([ADR-0015](../docs/decisions/0015-serving-and-privacy.md)) |
| `../scripts/attempts.mjs` | The seven ways to send data out. Only the test server offers it; the build never contains it |
