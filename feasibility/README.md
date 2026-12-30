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
| `pnpm run dev` | Development server. It has the isolation headers, but not the security policy |
| `pnpm run serve` | Serves the build at `http://localhost:4300/` with all headers. `/check` also tries every way to send data out |

Playwright needs its browsers once: `pnpm exec playwright install chromium firefox`. On Linux, its Firefox also needs the system package `libpulse0` for sound. Without it, the tests of the sound itself are skipped in Firefox, and those of whole songs get an imitated sound output. Its WebGL 2 needs a display. Without one, use `xvfb-run pnpm run smoke`, or every test with the highway fails there.

**The audio check** moved to the check pages of the game: `/checks/audio/` on [its server](../docs/development/automation.md#commands-of-the-game). From WSL2, `node scripts/windows-audio-check.mjs edge` (or `firefox`) runs it in the installed browsers on Windows and takes about seven minutes. It needs both builds.
A second number, such as `30`, shortens the long song. It must be at least 12, because parts of 10 seconds are compared. `60 96000` plays only the long song, as on a sound device with that rate.
The script ends with `/audio-check/calibration.html`, where a made-up player with known delays calibrates the game. With `0` as the second number, only that runs, in about two minutes.

**The memory check:** `node scripts/windows-memory-check.mjs edge 20 75` (or `firefox`) plays 20 synthetic songs of 75 seconds in one session, with eight files each, and reads the memory of all processes of the browser. It takes about half an hour.

**The play check:** `node scripts/windows-play-check.mjs edge` (or `firefox`) plays a short synthetic song in the installed browser on Windows, with its real sound output, and prints the report.

**The measurement page:** `/audio-check/whole-game.html` on the same server plays a dense synthetic song with eight files in the real game, by itself, and judges the report by the limits of SPEC-001. It uses the calibration and the resolution that this browser keeps for the game, and sets the resolution to its own choice.

**The catalog of notes:** `/audio-check/catalog/index.html` on the same server shows every kind of note in every state, still or in a made-up song, drawn by the highway itself. It compares the notes of this application with [those that the owner chose](../docs/vision/visual-direction.md#the-chosen-notes)
and measures what both cost. It is for development only.

**The picture check:** `node scripts/windows-picture-check.mjs edge 20 1080` (or `firefox`) does this in the installed browser on Windows, for 20 seconds. Instead of `1080`, `automatic` lets the game choose. A fourth value, such as `30`, keeps every frame busy for that many milliseconds, and `once` does it for four seconds.
The window is hidden, unless `visible` follows as the fifth. Click on that window at once, because Windows can open it behind the others, and it then draws slowly. `hosted` as the sixth uses the hosted copy, without our headers. Run one browser at a time.
`node scripts/windows-picture-page.mjs edge 20` presses the buttons of the game's own picture check, `/checks/picture/`, in the same way.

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
| `../src/audio/` | The sound is production code already, and this application uses it ([SPEC-003](../docs/specifications/features/SPEC-003-audio-subsystem.md), D-4) |
| `src/app/player.ts` | Loads and plays the chosen song with its notes, and says why it paused |
| `tests/scripted-player.ts` | The scripted player of whole songs, and the imitated sound output |
| `src/settings/calibration.ts` | The arithmetic of calibration. `src/app/calibrator.ts` leads through the songs |
| `src/settings/preferences.ts` | Volume, Optional Strumming, and the resolution. `src/app/preferences.ts` keeps them, and `src/app/resolution-memory.ts` the step that was measured |
| `src/storage/settings-store.ts` | Keeps the values in this browser |
| `src/rendering/plain-view.ts` | The plain picture of notes, for calibration |
| `../src/rendering/` | The picture itself, from the game: resolution, preparing, and the steps after the scene ([SPEC-004](../docs/specifications/features/SPEC-004-rendering-subsystem.md)) |
| `src/rendering/highway-state.ts` | What the highway shows at a moment, without drawing it. `highway/` draws it with Three.js ([ADR-0017](../docs/decisions/0017-rendering.md)) |
| `src/rendering/rehearsal.ts` | A made-up moment with every kind of note and effect, drawn before a song to prepare and measure |
| `tests/graphics.ts` | Leaves the drawing out where a test is about something else: test computers have no graphics chip |
| `checks/` | The pages of the calibration check, of the measurement, and of the catalog of notes. They are built apart, into `dist-checks/`, and are not part of the game |
| `src/app/report.ts` | The text of the diagnostic report. It takes only numbers and fixed words, never a browser's error message |
| `../src/app/no-direct-connections.ts` | Removes WebRTC. It must stay the first import of `main.ts` |
| `../scripts/borders.mjs` | The import table of ADR-0005. It writes `biome.json`: change the script, not the file |
| `../headers.json` | The one copy of the security headers ([ADR-0015](../docs/decisions/0015-serving-and-privacy.md)) |
| `../scripts/attempts.mjs` | The seven ways to send data out. Only the test server offers it; the build never contains it |
