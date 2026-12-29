# SPK-024: Library life cycle

- **Status:** Complete. Part 1 is refuted in Firefox; the rest is confirmed
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-024-library-life-cycle). The commands below work only there
- **Questions:** RQ-010, RQ-011, RQ-041
- **Informs:** checks [ADR-0013](../../docs/decisions/0013-library-access.md) and [ADR-0014](../../docs/decisions/0014-local-storage.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code. With a generated library, in every target browser as far as it allows:

1. After a browser restart, 5,000 songs are listed in under one second.
2. Added, changed, removed, duplicated, and moved songs are all recognized, none is lost, and each problem is explained.
3. Selecting the same folder again reads only changed songs.
4. On Windows, new songs whose `song.ini` is hidden are marked incomplete, never imported with guessed rules.

### How each part is judged

Written before the first run.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | In each of 5 restarts, the first rows are in the page less than 1,000 ms after the navigation began, with all 5,000 songs read from storage | One restart takes longer, or a song is missing |
| 2 | After the folder changes, every song has the state that was written by hand for it, every song known before is still in the list, and every damaged song has a message for the player | A song has another state, is gone, or has no message |
| 3 | No file is opened if nothing changed, and only the files of changed, new, and moved songs otherwise. Audio is opened only for songs with identical charts | Another file is opened |
| 4 | New songs found through a remembered folder are incomplete and hold no rules, and become complete when the folder is added again | One can be played, or holds rules that nobody read |

- **Changes tested:** new songs, a changed chart, `song.ini`, or audio file, removed songs, an exact copy, a copy with other audio, a moved and a renamed song, two songs that trade places, and damaged songs of
  several kinds. Also stopping in the middle of an import, and a remembered folder that is gone.
- **How folders reach the page:** in Edge, by an artificial drop, by the form, and through the remembered folder. In Firefox, file by file, because automation cannot choose a folder there. The real dialog in Firefox,
  and Safari, need the owner.
- **A browser restart** is a new process with the same profile. The computer is not restarted, so Windows may still hold the files in memory.
- **Known limit, not judged:** a changed `song.ini` cannot be noticed through a remembered folder on Windows, as ADR-0013 says.

## Environment

2026-12-26: Edge 159 and Firefox 162 on the Windows PC, headless, controlled from WSL2. Synthetic libraries on the Windows disk: 203 songs with 803 files, and 5,000 songs with 20,000 files.

## Implementation

| File | Contents |
| --- | --- |
| `library.mjs`, `library.test.mjs` | The rules of ADR-0013 without a browser, and their tests |
| `store.mjs`, `import.worker.mjs` | IndexedDB as in ADR-0014, and reading in a worker |
| `make-library.mjs` | Writes two states of one library, and what must be recognized between them, written by hand |
| `index.html`, `page.mjs`, `run.mjs` | The automated runs |
| `owner.html`, `owner.mjs`, `start.mjs`, `pack.mjs` | The guided check with the real folder dialog, one command that starts it, and its package for the MacBook |

The chart readers come from [SPK-023](../SPK-023-format-coverage/README.md). No packages.

## Test procedure

```bash
node --test prototypes/SPK-024-library-life-cycle/library.test.mjs
```

```bash
node prototypes/SPK-024-library-life-cycle/run.mjs edge
```

The same with `firefox`. For the owner: `make-library.mjs results/library`, the build of [SPK-025](../SPK-025-tool-skeleton/README.md), then `pack.mjs`.

## Results

| Part | Edge | Firefox, file by file |
| --- | --- | --- |
| 1. 5,000 songs listed after a restart | 135 to 242 ms, 10 of 10 under the limit | 205 to 619 ms in 27 of 30, but **1,233, 1,262, and 1,656 ms** in the others |
| 2. All changes between the two states | As expected, by form, drop, and remembered folder | As expected |
| 2. Stopped while reading, and while writing | The old library stays whole | The same |
| 2. A file that vanished before it was read | The song stays, with a message | The same |
| 2. The remembered folder is gone, then back | All songs stay as unavailable, then return without opening a file | Cannot remember folders |
| 3. Same folder again | 0 of 803 and 0 of 20,000 files opened | The same |
| 3. Changed folder | 37 of 820, and 6 of 20,000 files opened, exactly the expected ones | The same |
| 4. New songs through the remembered folder | 6 of 6 incomplete, without rules, and complete after a new drop | Not applicable |

- **Slow restarts in Firefox:** the 30 restarts come from four runs. In two runs of five, all were fast. In the third, one was slow while the Edge test used the same disk. So it was repeated with 15 restarts and nothing else running, and there the first two after the
  import were slow. In those, the page itself had started after 0.2 s, so more than 1 s went into opening and reading the storage. Firefox may still be tidying up after the import. That is a **hypothesis**.
- **First import of 5,000 songs:** 11 to 13 s in Edge (6 to 8 s to list the files of a drop, 5 s to read) and about 4 s in Firefox after the files had arrived. Selecting them again took about 1 s or less in the worker.
- **The tests notice mistakes:** seven rules were broken on purpose, one at a time, such as recognizing moves, dates, and hidden settings. All were noticed.

**The real folder dialog,** one run by the owner in Firefox 162 on Windows and in Safari 26.2 on the MacBook, with 203 songs:

| Step | Firefox | Safari |
| --- | --- | --- |
| First import | 203 songs, 0.5 s | 203 songs, 0.3 s |
| Same folder again | No file opened | No file opened |
| Changed folder | Every change as expected, 37 files opened | The same |
| 5,000 stored songs after a restart | 132 ms | 54 ms |

The first run in Safari listed no songs after the restart. The page emptied the library by itself whenever it was opened without `?again`, which also happens when a browser restores its windows. After that was fixed, the owner repeated the whole check in Safari: the three imports
gave the same results, and after quitting Safari all 5,000 songs were there. The time comes from that one restart.

Found on the way:

- **Chromium does not remember every folder.** For a folder inside `AppData`, reading the dropped files works, but the request for the remembered folder got no answer in headless Edge. The same folder in the player's own folder worked. So an
  import must never wait for it. The game should say that this folder cannot be remembered. What a visible Edge shows was not tested.
- **Files that the operating system writes,** such as `.DS_Store` on macOS, made a song count as changed. The rules now ignore them. A test covers it.
- **Moved songs** are recognized by an identical chart. Their settings can even be kept when `song.ini` is hidden. If the settings changed in the same move, that stays unnoticed until the folder is added again.

Failures along the way: two tests of the runner waited forever, first because Firefox sends no event when the same files are chosen again, then because of the `AppData` folder. One expected result was wrong, because a "changed" chart in the
library of 5,000 was identical to another song's.

## Limitations

- Safari was restarted only once with 5,000 songs, not the five times that part 1 asks for.
- Not tested: a slow disk, and the minimum tested PC. The times above do not include the browsers' own dialogs.
- Files had just been written, so Windows probably held them in memory.
- A file that changes but keeps its size and date is not noticed.
- Grouping several charts of one song (RQ-041) was not part of the hypothesis.

## Conclusion

1. **Confirmed** in Edge, **refuted** in Firefox, where 3 of 30 restarts took 1.2 to 1.7 s. A list that sometimes needs 1.7 s does not call the storage design into question, but the game must show that it is loading. In Safari, the only restart passed, which is too few to confirm it.
2. **Confirmed** in Edge, Firefox, and Safari.
3. **Confirmed** in Edge, Firefox, and Safari.
4. **Confirmed** in Edge, the only tested browser on Windows that can remember a folder.

## Follow-up work

- Optional: keep a small record with only the first rows of the list, if the wait in Firefox bothers players.
