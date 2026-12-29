# SPK-003: Import a large library lazily

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-003-library-import). The commands below work only there
- **Questions:** RQ-009, RQ-010, RQ-011
- **Informs:** [RES-004](../../docs/research/findings/RES-004-library-access.md)

## Hypothesis

A browser can import a 5 GB library while reading only the files it needs. Refuted if selecting or
indexing the library reads the audio, or if memory grows with the library's size on disk.

The question came from the owner before the work began, but these criteria were written down after the
first run. No time limit was set in advance.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, 32 GB RAM, libraries on drive C. Edge 159 and
Firefox 162.0.2, both headless and controlled through [`shared/`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/shared).
Node.js 26.15.1 on WSL2.

## Implementation

- `make-library.ps1` generates a library of random audio bytes and a synthetic chart.
- `import.html` groups files into songs, then reads metadata, charts, slices, and one whole song.
- `run.mjs` runs those steps and records how much the browser's processes read from disk.
- `names.mjs` compares which file names each kind of access shows.

| Library | Songs | Files | Size |
| --- | --- | --- | --- |
| `lib-5gb` | 400 | 1,600 | 4.96 GB |
| `lib-many` | 5,000 | 20,000 | 0.54 GB; charts are full size, audio is tiny |

## Test procedure

In PowerShell, from this directory:

```powershell
.\make-library.ps1 -Root C:\some\folder\lib-5gb -Songs 400 -AudioBytes 12000000
.\make-library.ps1 -Root C:\some\folder\lib-many -Songs 5000 -AudioBytes 1000 -ImageBytes 1000
```

Then in WSL2, using `input` or `handle` with Edge and `files` with Firefox:

```bash
node prototypes/SPK-003-library-import/run.mjs edge handle 'C:\some\folder\lib-5gb'
```

## Results

Times in milliseconds. "Read" is what the browser read from disk during the step.

**4.96 GB, 400 songs**

| Step | Edge, form | Edge, handle | Firefox, files |
| --- | --- | --- | --- |
| List all files | 391 to 421 | 259 | 544 to 571 |
| Read all `song.ini` | 112 to 123 | 178 | 21 to 26 |
| Read all `song.ini` and charts (42 MB) | 250 to 291 | 425 | 105 to 110 |
| 64 KB from each of 50 songs | 40, read 4 MB | Not run | 14, read 3 MB |
| Open one 12 MB song | 8 to 9, read 12 MB | 11, read 12 MB | 13 to 14, read 12 MB |
| Browser memory at the end | 443 to 457 MB | 454 MB | 989 to 1,027 MB |

**5,000 songs**, one run each

| Step | Edge, form | Edge, handle | Firefox, files |
| --- | --- | --- | --- |
| List all files | 5,436 | 3,270 | 6,291 |
| Read all `song.ini` | 1,764 | 2,315 | 253 |
| Read all `song.ini` and charts (530 MB) | 3,275 | 4,659 | 1,303 |
| Longest main-thread block | 144 | 14 | 13 |
| Browser memory at the end | 644 MB | 777 MB | 1,685 MB |

**File names on Windows.** Of 20 test names, the form and the older drop interface showed all 20 in Edge.
The handle hid 8: `song.ini`, `SONG2.INI`, `other.ini`, `thumbs.db`, names ending in `.dll`, `.lnk`, and
`.url`, and a name ending in a dot. Asking for them by name failed.

**After a reload,** the stored handle was still there, and its permission was "prompt".

Failures along the way:

- The first handle run crashed because `song.ini` was missing. That led to the file name test and to
  reading `song.ini` through the older interface.
- The first note count was wrong because parallel reads overwrote each other's total. Only runs after
  the fix, which count exactly 6,000 notes per song, check chart reading.
- Firefox cannot select a folder under automation, so its runs select every file one by one.

## Limitations

- **Files had just been written**, so Windows probably served many from memory. A slow or cold disk will
  take longer.
- One to three runs per case, on one fast PC. Treat times as an order of magnitude.
- Headless browsers, and an artificial drop event. No real folder dialog or permission prompt was used.
- The Firefox figures do not cover its folder picker.
- Memory includes the whole browser, about 415 MB for Edge and 850 MB for Firefox after listing the
  400 songs.

## Conclusion

**Confirmed.** Neither browser read the audio until it was requested, and memory followed the number of
files and the charts read, not the library's size on disk.

## Follow-up work

- Test the real folder picker and "Allow on every visit" with the owner.
- Repeat on a slow disk and on the owner's laptops.
- Keep the code to repeat these runs.
