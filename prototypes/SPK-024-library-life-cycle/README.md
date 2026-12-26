# SPK-024: Library life cycle

- **Status:** Running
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
