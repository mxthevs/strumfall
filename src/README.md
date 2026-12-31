# Source

The production code of the game. One folder per domain, and what each may import, are in
[ADR-0005](../docs/decisions/0005-component-boundaries.md) and [ADR-0018](../docs/decisions/0018-shared-folder.md). A folder is created with its first content.

| File | Purpose |
| --- | --- |
| `app/main.ts` | Starts the game |
| `app/no-direct-connections.ts` | Removes WebRTC. It must stay the first import of `main.ts` ([ADR-0015](../docs/decisions/0015-serving-and-privacy.md)) |
| `app/watch-page.ts`, `app/problems.ts`, `app/messages.ts` | From an unexpected error or a problem code to a message for the player |
| `app/log.ts` | The log of the session, and the list of all codes. It takes only codes and numbers |
| `app/kept-settings.ts` | Settings in use, and their saved copies |
| `storage/saved-data.ts` | The one interface for saved data, and its problem codes |
| `storage/in-browser.ts`, `storage/database.ts` | Saved data in IndexedDB. **A new version adds a step** to `STEPS`, and never changes one that was published |
| `storage/chosen-files.ts`, `storage/remembered-folder.ts`, `storage/folder-files.ts` | Files that the player dropped or chose, and folders that the browser can open again. They are only ever read |
| `storage/turns.ts`, `storage/protection.ts` | One page after the other changes the library, and the browser is asked to keep the saved data |
| `storage/in-memory.ts` | The same interface for tests, and for browsers that refuse to save |
| `audio/song-sound.ts` | **The way into the audio:** starts, plays, pauses, and ends the sound of a song ([SPEC-003](../docs/specifications/features/SPEC-003-audio-subsystem.md)). Whoever uses it gets positions and codes, never errors |
| `audio/menu-sound.ts` | The other way in, for the menus: plays a part of a song again and again, or a whole song once. It has no song clock and says nothing about problems |
| `audio/audio-codes.ts` | Every problem of the audio |
| `audio/playback.ts`, `audio/song-clock.ts`, `audio/clock-jumps.ts`, `audio/output-delay.ts` | Song time, and the pauses that a song makes by itself ([ADR-0011](../docs/decisions/0011-song-clock.md)) |
| `audio/sound.ts` | Chooses for each file: in pieces (`pieces.ts`, its worker, and its worklet), or as a whole (`whole-stems.ts`) ([ADR-0010](../docs/decisions/0010-audio-playback.md)) |
| `audio/ogg-stem.ts`, `audio/mp3-stem.ts`, `audio/stem-info.ts` | Read audio files |
| `audio/decoder-delays.ts`, `audio/known-sound.*` | Measure what this browser's decoders add. [`scripts/make-audio.mjs`](../scripts/make-audio.mjs) makes the two sounds |
| `rendering/picture.ts` | **The only way into the picture:** draws any view, chooses and lowers its resolution, and prepares it before a song ([SPEC-004](../docs/specifications/features/SPEC-004-rendering-subsystem.md)). |
| `rendering/view.ts` | What a view, such as the highway, has to offer |
| `rendering/measurement.ts`, `rendering/resolution.ts` | Find the resolution that this computer can keep up with ([ADR-0017](../docs/decisions/0017-rendering.md)) |
| `rendering/renderer.ts`, `rendering/screen.ts` | Open Three.js, and finish each frame with glow, colors, and smooth edges |
| `rendering/picture-codes.ts` | Every problem of the picture |
| `rendering/highway/highway.ts` | **The view of a song:** places neck, frets, notes, sustains, flames, sparks, and stage ([SPEC-005](../docs/specifications/features/SPEC-005-note-highway.md)). |
| `rendering/highway/highway-state.ts` | What of a song is visible at a moment, without drawing it. `lanes.ts` says where each lane is |
| `rendering/highway/notes.ts` | The notes as lists of parts, with their shapes and paints in `note-shapes.ts` and `note-paints.ts` |
| `rendering/highway/rehearsal.ts` | A made-up moment with every kind of note and effect. **Whatever a song can show must be in it,** or its shaders are built during the song |
| `chart/chart.ts` | The chart model of [ADR-0006](../docs/decisions/0006-chart-model.md) |
| `chart/tempo-map.ts`, `chart/beats.ts` | From ticks to seconds, and the lines across the neck |
| `formats/read-chart.ts` | **The way into a chart:** which file of a song is its chart, and reading it ([SPEC-006](../docs/specifications/features/SPEC-006-chart-formats.md)). Gives a chart or a code, never an error. The library uses it |
| `formats/sng.ts` | The way into an `.sng` container. It reads parts of the file when they are asked for |
| `formats/format-codes.ts` | Why a chart cannot be read, and what of it was not used |
| `formats/chart-file.ts`, `chart-sections.ts`, `chart-track.ts` | The rules of `.chart` |
| `formats/midi-file.ts`, `midi-events.ts`, `midi-part.ts` | The rules of MIDI charts |
| `formats/build-chart.ts`, `spans.ts`, `song-ini.ts`, `text.ts` | What both formats share |
| `library/library.ts` | **The only way into the library:** adds, scans, and removes songs and folders, one thing after the other, and opens a song ([SPEC-007](../docs/specifications/features/SPEC-007-local-library.md)). Whoever uses it gets a state and codes, never errors |
| `library/song.ts`, `library/library-codes.ts` | What is saved of a song and a folder, and what can go wrong |
| `library/scan-folder.ts` | The way of one folder into the library. It uses the rules in `same-folder.ts`, `scan.ts` (new, changed, moved, missing), and `copies.ts` (duplicates) |
| `library/reader.ts`, `library/reader.worker.ts`, `library/song-reader.ts` | Reading in a worker, with `find-songs.ts`, `read-song.ts`, `song-contents.ts`, `titles.ts`, and `audio-files.ts` |
| `library/folder-access.ts`, `library/open-song.ts`, `library/compare-audio.ts` | Files of songs that are known already |
| `library/library-store.ts`, `library/work-queue.ts`, `library/sources.ts` | Saves only what has changed, does one thing after the other, and turns what the player added into folders and songs |
| `gameplay/attempt.ts` | **The way into judging:** one try at a song, from the place that is heard to hits, misses, and sustains that were let go ([SPEC-009](../docs/specifications/features/SPEC-009-playing-a-song.md)). It knows no device, sound, or picture |
| `gameplay/judge.ts`, `gameplay/frets.ts`, `gameplay/sustains.ts`, `gameplay/timing.ts` | Its rules: which press hits which note, how long a sustain is held, and all times in one place |
| `gameplay/resuming.ts` | Where a song goes on after a pause |
| `gameplay/calibration.ts` | The arithmetic of the calibration |
| `input/keyboard.ts`, `input/guitar.ts` | From keys and from guitars and controllers to presses of the same controls, with a time ([ADR-0012](../docs/decisions/0012-input.md)). `guitar.worker.ts` reads the guitar beside the page, `pad-signals.ts` turns what it sends into numbers of buttons, and `pad-presses.ts` gives these their meaning |
| `input/action.ts`, `input/join-devices.ts`, `input/capture-key.ts`, `input/capture-pad.ts` | What a song understands, several devices at once, and the next press for an assignment |
| `settings/controls.ts`, `settings/pad-inputs.ts` | The controls of the game, and what is assigned to them on each device ([SPEC-010](../docs/specifications/features/SPEC-010-controls-and-calibration.md)) |
| `settings/resolution-steps.ts`, `settings/graphics-levels.ts`, `settings/play-settings.ts` | The heights that a picture can have, the levels of its quality, and what can be set for playing |
| `shared/median.ts` | The middle value of a list |
| `app/game-library.ts` | Connects the library with the browser, the messages, and the page |
| `app/playing.ts` | **The song that is played now,** for the page. `song-session.ts` joins its sound, picture, and judging, and `highway-picture.ts` draws it |
| `app/devices.ts` | **Everything that is pressed:** gives it to the song, to the menus (`menu-presses.ts`), or to the list of controls |
| `app/calibrator.ts`, `app/calibration-song.ts`, `ui/calibration-screen.tsx` | The steps of the calibration, one of its songs, and its screen |
| `app/keep-display-on.ts` | Asks the browser to keep the display on during a song |
| `app/kept-play-settings.ts`, `app/kept-value.ts`, `app/resolution-memory.ts` | What is remembered for the next song, and the controls |
| `ui/song-screen.tsx`, `ui/song-result.tsx`, `ui/play-step.tsx`, `ui/play-options.tsx` | The screens of a song: preparing, playing, pause, problem, and result, and the step before it |
| `ui/page.tsx`, `ui/use-screens.ts`, `ui/menu-actions.ts` | **The screens of the game,** the way between them, and what each key does ([guide to the menus](../docs/vision/menu-guide.md)) |
| `ui/pad-menu.ts`, `ui/move-focus.ts`, `ui/key-note.tsx` | Guitar and controller in the menus: they press the keys that a player would press |
| `ui/settings-screen.tsx`, `ui/controls-panel.tsx` | The settings, with the list of controls |
| `ui/choice.tsx` | Our own control for one of several names. Use it instead of `select`, and `Switch` in `ui/song-options.tsx` for on and off |
| `ui/use-song-lines.ts`, `ui/song-options.tsx` | What the song list and the library share: the lines to show, and the bar with search, order, and filters |
| `ui/setlist-screen.tsx`, `ui/song-rows.tsx`, `ui/song-details.tsx`, `ui/song-backdrop.tsx`, `ui/blurred-picture.tsx` | The song list, its moving rows, and everything about the chosen song ([SPEC-008](../docs/specifications/features/SPEC-008-setlist.md)) |
| `ui/use-wheel.ts` | The mouse wheel as single steps, for every list that moves its choice |
| `ui/part-choice.tsx`, `ui/pick-list.tsx`, `ui/song-check.tsx`, `app/check-song.ts`, `app/notice-words.ts` | Choosing chart, instrument, and difficulty, and checking its files |
| `ui/music-player.tsx`, `app/menu-music.ts`, `library/random-song.ts` | The music in the main menu. Its sound, and that of the previews, comes from `audio/menu-sound.ts` |
| `ui/use-song-preview.ts`, `app/song-previews.ts`, `library/open-preview.ts` | When the preview of a song plays, and which part of which files |
| `ui/library-panel.tsx`, `ui/song-table.tsx`, `ui/log-panel.tsx`, `ui/delete-panel.tsx`, `ui/messages.tsx` | Adding and removing songs, the log, "Delete everything", and the messages above every screen |
| `library/setlist.ts`, `library/list-sections.ts`, `library/song-lines.ts`, `library/setlist-view.ts`, `library/plain-text.ts` | The rules of the song list: search, order, filters, groups, and sections. `list-facts.ts`, `open-picture.ts`, and `named-files.ts` read what only the list needs |
| `rendering/menu-background.ts`, `app/move-background.ts`, `app/setlist-settings.ts`, `app/song-pictures.ts` | The background of the menus, the album pictures that stay ready, and what the game remembers of the song list |
| `biome.json` | Written by [`scripts/borders.mjs`](../scripts/borders.mjs), which holds the import tables: change the script, not the file |

- **Standard** for this code: [code quality](../docs/development/code-quality.md)
- **Commands:** [automation](../docs/development/automation.md#commands-of-the-game)
- **Experiments** belong in [prototypes/](../prototypes/README.md).
