# SPEC-007: Local library

- **Status:** In progress
- **Requirements:** FR-001 to FR-004, FR-006, FR-014 to FR-017, FR-021, FR-030, FR-031, NFR-206, NFR-207, NFR-305, NFR-306, NFR-308, NFR-401. In part: FR-005, FR-018 (see [out of scope](#out-of-scope))
- **Related ADRs:** Accepted: [0005](../../decisions/0005-component-boundaries.md), [0013](../../decisions/0013-library-access.md), [0014](../../decisions/0014-local-storage.md), [0018](../../decisions/0018-shared-folder.md)
- **Approved:** 2026-12-30, by the owner (G7), with the recommendations D-1 to D-5 as they are. It continues the early start of Phase 6, limited to this specification. The branch `phase-5-foundation` may be pushed after each increment

## Objective

Players keep their songs in folders on their computer. The game must find the songs there, remember them between sessions, notice what has changed, and explain what it cannot use, without ever changing a file.

This is the first part of the game that shows the player's own songs. They can be listed and checked, but not played yet.

## Scope

- Adding folders and single files, by dropping them or with the browser's own dialog
- Finding songs, and reading their title, artist, parts, and settings in a worker, with progress and a way to stop
- The saved list of songs and folders, and its place in "Delete everything"
- Scanning again: new, changed, moved, missing, and damaged songs
- Duplicates
- Removing songs and folders from the library
- Opening the chart and audio of a song, for the later parts of the game
- A plain page for all of this

## Out of scope

| Topic | Belongs to | How it fits in later |
| --- | --- | --- |
| The designed song list: search, sorting, filters, groups of charts for one song, choosing a part (FR-007, FR-018, FR-022, NFR-509) | The setlist, the next specification | It reads the same list. What it needs to sort and group is saved from the start (F-9) |
| Playing a song | Gameplay | It asks the library for a chart and audio files (F-24) |
| Best scores, and saving settings to a file | Scoring, and the settings menu | Scores belong to the hash of the chart, which is saved here |
| Album pictures, previews, and videos | Nobody yet | They stay unread |
| Menus by guitar or controller (FR-027) | The setlist, with input | |

## Functional requirements

### Adding music

- **F-1:** The player drops folders or files anywhere on the page, or chooses them with a button. Both ways exist in every browser. The page says that nothing leaves the computer and that no file is changed.
- **F-2:** The game searches a folder and all folders below it. **A song is** a folder with a chart, or an `.sng` file. A folder with a `song.ini` or with audio under a
  [reserved name](../../research/findings/RES-003-chart-formats.md#audio-file-names-fact-added-2026-12-26), but without a chart, is reported. Any other folder is ignored, because it may hold ordinary music.
- **F-3:** **Files without a folder** (FR-001) are read as one song if they hold a chart, together with the audio and `song.ini` chosen at the same time. Each `.sng` file is a song of its own. A chart without audio is listed with the request to choose both together (D-3).
- **F-4:** Adding a folder keeps the ones before (FR-030). Whether it is one that the library already has is decided like this:

| What the browser tells | Rule |
| --- | --- |
| Both can be remembered (Chromium) | The browser compares them |
| Only the name, and it is new | A new folder |
| The same name, and at least half of the known songs are in it | The same folder: it is scanned again |
| The same name, and none of the known songs are in it | A new folder |
| The same name, and fewer than half are in it | The player is asked |

  "Half" is an assumption. A mistake would mark songs as unavailable or list them twice, but it never loses any.
- **F-5:** Files that the operating system writes, such as `.DS_Store`, `Thumbs.db`, and `desktop.ini`, are ignored everywhere.

### Reading

- **F-6:** Reading happens in a worker. The page shows the number of songs found and read, and stays usable for its other controls.
- **F-7:** **The import depends only on the files that were chosen.** It never waits for permission to remember the folder, which never came for some folders in [SPK-024](../../../prototypes/SPK-024-library-life-cycle/README.md).
- **F-8:** The player can stop. Then, and also if the page is closed or fails, **the library is exactly as it was before.** Changes are saved together, at the end.
- **F-9:** Saved for each song: folder and path, the files with their size and date, title, artist, album, year, genre, charter, length, parts with their number of notes, every value of `song.ini` that changes how the chart plays, the hash of the chart,
  which files are its audio, and its state. **Never saved:** notes or audio.
- **F-10:** The length is `song_length` if the song has one. Otherwise it is the end of the last note, marked as an estimate, because the import does not read audio.
- **F-11:** Text from a song is only ever shown as text. Marks for color or style in it are removed for display.
- **F-12:** Audio is chosen by the reserved names, as in the [feasibility application](SPEC-001-feasibility-application.md) (F-6). It is only read to compare two songs (F-18).

### Later sessions

- **F-13:** The saved list appears first, and says that it is loading until it is there. An empty library is never shown while the game is still reading.
- **F-14, Chromium:** remembered folders are opened and scanned when the game starts. If the browser wants a click, one button asks for all of them. A folder that the browser cannot remember is marked as such, and works as in the other browsers.
- **F-15, Firefox and Safari:** the list is there, and each folder says that it must be chosen again before its songs can be opened.
- **F-16:** **Only new and changed songs are read again.** A song is unchanged if its files have the same names, sizes, and dates.

| Found while scanning | Result |
| --- | --- |
| New song | Added |
| Changed files | Read again. The song keeps its place in the library |
| Gone, and a new song has the same chart and settings | The same song, which moved |
| Gone | It stays in the list as unavailable, and returns by itself when the files do |
| The whole folder is gone | All its songs are unavailable, and the folder is reported as moved |
| A file that cannot be opened now | What was known stays, with a message |
| Hidden `song.ini` (Chromium on Windows), song known | The saved values count |
| Hidden `song.ini`, new song | **Incomplete:** listed, but it cannot be played until the folder is added again. It is never read with guessed settings |

- **F-17:** After a scan, the page says how many songs were added, changed, moved, are missing, or have a problem. For each folder, the player can also ask to read every song again, because a file that changed but kept its size and date is not noticed otherwise.

### Duplicates

- **F-18:** Songs whose charts have the same hash are compared further. The hash of an `.sng` is the one of the chart inside, so it equals the same song in a folder.

| Compared | Result |
| --- | --- |
| The same audio, and the same settings that change how it plays | One is listed. The other is kept as its copy |
| Anything differs | The player is asked which one to list (D-4) |

- **F-19:** If the listed song becomes unavailable, an available copy takes its place without a question. No file is ever deleted.

### Removing

- **F-20:** The player can remove a song or a folder from the library. The page says that the files stay.
- **F-21:** A removed song stays away when its folder is scanned again (D-5). A list of removed songs lets the player bring them back.
- **F-22:** Removing a folder also forgets the permission for it, and what was removed in it. Adding it again starts anew.
- **F-23:** "Delete everything" ([SPEC-002](SPEC-002-production-foundation.md), F-22) also deletes the library and the remembered folders, and stops an import that is running.

### For the rest of the game

- **F-24:** The library opens a song by its identity. It gives the chart, read with the saved settings, and its audio files, or a code that says why not. **It checks that the files are still the ones that were read.** If not, the song is scanned again first.
- **F-25:** Everything that goes wrong has a code from a fixed list, with a message in `app` that says what the player can do. Messages on the page may name a song or folder. The log holds only codes and numbers.
- **F-26:** After the first import, the game asks the browser to protect the saved data. Whatever the answer is, the game goes on.

### The page

- **F-27:** It has the way to add music, the progress, the folders with their state, the songs with title, artist, and parts, the problems with their reasons, the questions about duplicates, and the removed songs. It works with the keyboard and a screen reader. It is
  plain: the design comes with the setlist (D-2).
- **F-28:** The list stays usable with 5,000 songs. How it does that is settled while building, by measurement.

## Non-functional requirements

- **N-1, size:** libraries of at least 5 GB, and 5,000 songs as a stress case (NFR-206). Adding a folder never reads its audio, except for F-18.
- **N-2, time:** the [budget](../../testing/performance-budgets.md) for a scan is TBD. The results are recorded beside those of SPK-024, and become the proposal for a budget. No pause of the page is longer than 100 ms while it imports 5,000 songs on the typical PC.
  (100 ms is an assumption: the time in which an interface feels immediate.)
- **N-3, files:** only read access is ever requested (NFR-308).
- **N-4, borders:** `storage` opens files and saves records, and knows no songs. `library` holds the rules, and they run without a page. `ui` shows what `library` tells.
- **N-5, updates:** data saved by today's version of the game is kept. The library comes as one more conversion step.
- **N-6, privacy:** nothing leaves the browser, and the log holds no name, path, title, hash, or value of a song.

## User scenarios

1. A player drops a folder with 300 songs. A few seconds later they are listed, two of them with the reason why they cannot be played.
2. The next day in Edge, the list is there, and three songs that were copied in since are found without a click.
3. The same player in Safari sees the list, and is asked for the folder before a song is opened.
4. A player renames the folder. All songs are shown as unavailable, with the advice to add the folder again. After that, everything is as before.
5. A player has the same song twice, one with better audio. The game asks which one to list.
6. A player removes a song. It does not come back with the next scan.

## Acceptance criteria

- **AC-1:** Given a synthetic folder tree with songs at several depths, `.sng` files, ordinary music, and files of the operating system, when it is added by form and by drop, then exactly the expected songs and problems are listed.
- **AC-2:** Given each kind of files without a folder in F-3, then the expected songs are listed, or the request to choose the audio too.
- **AC-3:** Given each row of F-4, then the library decides as written there, and no known song is lost.
- **AC-4:** Given an import that is stopped while it searches, reads, or saves, or whose page is closed, then the library equals the one before. Given two pages that import at the same time, then the songs of both are there afterwards.
- **AC-5:** Given a permission request that never answers, then the import still completes.
- **AC-6:** Given two states of one library with every row of F-16, then each song has the state written by hand for it, only files of new and changed songs were opened, and the numbers of F-17 are right. Given a changed file with its old size and date, then reading the folder completely finds the change.
- **AC-7:** Given a new song whose `song.ini` is hidden, then it is incomplete and cannot be opened, and becomes complete when the folder is added again.
- **AC-8:** Given copies as in F-18, also one in a folder and one as `.sng`, then one is listed or the player is asked, and the answer lasts after a reload. When the listed one disappears, the copy takes its place.
- **AC-9:** Given a removed song and a removed folder, then neither returns by itself, both can be brought back, and no file was changed.
- **AC-10:** Given a saved library, when the page is loaded again, then the list equals the one before. While it loads, the page says so.
- **AC-11:** Given "Delete everything", also during an import, then no song, folder, or permission is left after a reload.
- **AC-12:** Given data saved by the version before, then the settings are still there after the update.
- **AC-13:** Given a song from a folder and one from an `.sng`, when it is opened, then the chart and the bytes of its audio are right. Given changed or missing files, then the result is a code or the new chart, never the wrong song.
- **AC-14:** Given a marker text in every name, path, and value of a library with every kind of problem, then the log does not contain it, and nothing is sent. Given markup in a title, then it is shown as text.
- **AC-15:** Given 5,000 songs with 20,000 files, then N-2 holds in Edge, and the times to import, scan again, and list after a restart are recorded in Edge and Firefox.
- **AC-16:** Given real folder dialogs, a real drop, and a restart of the browser, then adding, listing, and scanning again work in Edge, Chrome, Firefox, and Safari.
- **AC-17:** Given the owner's sample songs, then as many are listed, and with the same parts, as the readers of [SPEC-006](SPEC-006-chart-formats.md#results) gave. Only totals are recorded.
- **AC-18:** Given only the keyboard, then every action of the page can be done, and progress and results are announced.

## Edge cases

| Case | Behavior |
| --- | --- |
| Empty folder, or one without songs | The page says so, and the library stays as it was |
| A folder inside another one that is already there | Its songs are the same files, so they become copies (F-18) |
| Another folder is added while one is read | It waits for its turn |
| Two pages of the game import at the same time | The later one to save sees that the library has changed, and scans again before it saves |
| Two songs trade places | Each keeps its identity through its chart |
| A file changes, but keeps its size and date | Not noticed, until the player asks to read the folder completely (F-17) |
| Thousands of damaged songs | They are listed like the others, and counted in one message |
| No space for the saved list, or the browser refuses to save | The library works until the page is closed, and the player is told (SPEC-002, F-16) |
| The browser threw the data away | An empty library that asks for a folder |
| The computer sleeps, or a drive is unplugged during an import | What cannot be opened is reported. Known songs stay |

## Dependencies

- The accepted ADRs above, SPEC-002 for saved data and messages, and SPEC-006 for charts. **No new package.**
- No decision is missing. ADR-0013 leaves files without a folder to this specification (D-3).

## Testing strategy

| Criterion | Test level or manual check |
| --- | --- |
| AC-1 to AC-3, AC-6 to AC-9 | The rules in Node.js with synthetic files. The way through form and saved data in Chromium |
| AC-4, AC-5, AC-10 to AC-12 | Chromium with the browser's real storage. The interrupted import also as a smoke test in Chromium and Firefox |
| AC-13, AC-14 | Node.js and Chromium, and the smoke test for privacy |
| AC-15 | Agent, in the installed Edge and Firefox on the typical PC, with a generated library |
| AC-16 | **Manual, by the owner,** in the round that is [saved for later](../../development/milestones.md#manual-checks-saved-for-later). Automation cannot use the real dialogs or a real drop, and does not reach Safari |
| AC-17 | Agent, on this computer only, under the [rules for the owner's samples](../../research/sources.md#owner-provided-samples) |
| AC-18 | Chromium for keyboard and announcements. How a screen reader sounds is not tested |

## Open questions

### Decided by the owner

On 2026-12-30, with the approval of this specification:

| | Question | Decision | Why, and the alternative |
| --- | --- | --- | --- |
| D-1 | Build it now, before M5 is complete? | **Yes,** limited to this specification | Only the manual checks keep M5 open, and it is step 2 of the roadmap. Alternative: do the manual round first |
| D-2 | How much of the interface belongs here? | **A plain page.** The designed song list follows in its own specification | Finding songs reliably and presenting them well are two outcomes, and each can be judged by itself. Alternative: one larger specification, and nothing to try until both are done |
| D-3 | How does a single chart file get its audio (FR-001)? | **The player chooses the chart and its audio together** | One step, and the same in all browsers. A page cannot look beside a file by itself. Alternative: ask for the audio in a second step |
| D-4 | When does the game ask about songs with the same chart that differ? | **Never during the import.** The question waits in the library, and until then the song that was there first is listed | An import can run without the player. Alternative: ask at the end of each import |
| D-5 | Does a removed song return with the next scan? | **No.** A list of removed songs brings it back | Otherwise removing would last only until the next start, because the files stay. Alternative: it returns when the folder is added again |

### Technical questions

| Question | Blocks | Who |
| --- | --- | --- |
| How long does a scan take on a slow disk? | Nothing. It is open since [RES-004](../../research/findings/RES-004-library-access.md), and progress and stopping cover it | Agent, if such a disk is at hand |
| Does Safari delete the library after seven days without a visit, as documented? | Nothing. The game then starts empty and asks for the folder | Owner, by chance |

## Implementation plan

The evaluation that the [quality standard](../../development/code-quality.md#bringing-existing-code-to-src) asks for. Paths are below `feasibility/src/library/`.

| Part | Outcome | Reason | Tests that protect its behavior |
| --- | --- | --- | --- |
| `audio-files.ts` | Refactor, then move | Right behavior. It gave sentences instead of facts | `find-songs.test.ts`, `read-song.test.ts` |
| `find-songs.ts` | Refactor, then move | Right behavior. It knew no `.sng` and no saved paths | `find-songs.test.ts` |
| `read-song.ts`, `song.ts`, `chart-words.ts` | Rewrite | They hold the whole chart, and sentences. The library saves facts and codes | New tests |
| `import-songs.ts`, `import.worker.ts`, `library.ts` | Rewrite | They keep one folder for one session. Nothing is saved, compared, or stopped | New tests |
| Library of SPK-024 | Not copied | It is code of a spike. Its list of changes and expected results served as a model for the tests | New tests |

What is rewritten stays in the feasibility application until playing a song moves to the game. That application uses the two moved files.

Order: finding and reading songs; the rules for scans, duplicates, and folders; saving; the worker and access to folders; the page and its messages; measurement; review.

### Deviations

- **Two pages at the same time take turns.** The edge case said that the later one notices the change and scans again before it saves. Now it waits until the first one has finished, which gives the same result with less work (AC-4). The list is shown without waiting.
- **What the player removes or chooses during an import takes effect afterwards.** The page says so. Stopping the import does not undo it.

## Results

From 2026-12-30:

| Criterion | Result |
| --- | --- |
| AC-1 to AC-14, AC-18 | Automated tests pass, in Node.js, in Chromium, and with the built game in Chromium and Firefox. The real drop is tested in Chromium only |
| AC-15 | See below. The longest pause of the page was 52 ms in Edge and 82 ms in Firefox |
| AC-16 | **Open:** [manual check](../../development/milestones.md#manual-checks-saved-for-later) |
| AC-17 | 138 songs, of which 135 can be played, with 341,489 notes, as with the readers of SPEC-006. The other three have no guitar or bass |

**5,000 synthetic songs with 20,000 files,** in the installed browsers on the typical PC, without a visible window, by `node scripts/windows/check-library.mjs`, which had another name then:

| | Edge, by drop | Firefox, by form | [SPK-024](../../../prototypes/SPK-024-library-life-cycle/README.md#results) |
| --- | --- | --- | --- |
| First import | 15.5 s, of which 9.6 s went into listing the files | 6.6 s | 11 to 13 s, and about 4 s |
| The same folder again | 9.3 s | 1.1 s | About 1 s when selected in a form |
| Listed after a restart | 193 and 249 ms | 400 and 417 ms | 135 to 242 ms, and 205 to 1,656 ms |

- **One import of each kind** was measured with this version, and two restarts, so these are not reliable averages. Earlier versions on the same day took 16.4 and 17.7 s for the import in Edge.
- **The import is slower than in the spike.** It also reads the parts of each chart and fingerprints it, and it draws the list. How much each of these costs was not measured.
- **Pauses:** before the records were saved in parts and the list was drawn in steps, the longest ones were 150 ms in Edge and 130 ms in Firefox.
- **Budget:** a proposal needs the minimum tested PC and a slower disk. It stays TBD.

## Change log

| Date | Change | Approval |
| --- | --- | --- |
| 2026-12-30 | Written | |
| 2026-12-30 | Approved | Owner |
| 2026-12-30 | Evaluation, deviations, and results added | |
