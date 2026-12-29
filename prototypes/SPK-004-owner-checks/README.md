# SPK-004: Checks that need the owner

- **Status:** Complete
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-004-owner-checks). The commands below work only there
- **Questions:** RQ-009, RQ-011, RQ-016
- **Informs:** [RES-004](../../docs/research/findings/RES-004-library-access.md),
  [RES-005](../../docs/research/findings/RES-005-audio-and-input-timing.md)

## Hypothesis

1. In Edge, after the player chooses to allow a dropped folder on every visit, the page can read it
   after a browser restart without asking again. Refuted if Edge never offers that choice, or if
   permission is not "granted" on the second return.
2. Edge and Firefox report every control on the PS3 controller and the Arduino guitar, and at least six
   can be held together. Refuted if any control produces no change, or fewer are reported.

## Environment

The owner's Windows PC and their normal browser profiles. Versions are recorded in each report.

## Implementation

`serve.mjs` serves the pages from WSL2 on a fixed address and saves each report in `results/`, which Git
ignores. Reports hold counts, answers, controller names, and pressed buttons and keys. They never hold
folder, song, or file names.

## Test procedure

Start the server and leave it running. Stop it with Ctrl+C when finished.

```bash
node prototypes/SPK-004-owner-checks/serve.mjs
```

**Folder memory, Edge, about 5 minutes**

1. In File Explorer, create a folder such as `D:\StrumfallTest` and copy two or three song folders
   into it. Keep one more song folder at hand.
2. Open <http://localhost:4180/folder.html> in a normal Edge window, not InPrivate.
3. Follow the page. It asks for a drop, two full restarts of Edge, one added song, one rename, and one
   selection in the folder dialog. It remembers its place between restarts.

**Controllers, Edge and Firefox, about 2 minutes per device and browser**

1. Connect one device at a time, open <http://localhost:4180/input.html>, and press any button on it.
2. Choose the device and follow the page. If the browser does not see it, choose **Not detected**.

**Guitar on other computers, about 2 minutes per browser**

`guitar-check.html` needs no server: it opens as a local file and reads the guitar as a controller, through WebHID,
as a keyboard, or through WebUSB. `hosted/index.html` is a private page of the owner that offers this file, gives the steps, and
stores the pasted reports. The check does not run on that page itself, because hosted pages may not be allowed to
read controllers. On 2026-12-26 the file was tested with a simulated guitar in headless Edge and Firefox. The
owner then ran it on the MacBook: first in both browsers, then again in Chrome after WebUSB was added.

## Results

Run by the owner on 2026-12-25 with Edge 159 and Firefox 162, in their normal profiles.

**Folder memory, Edge**

| Moment | Permission | What the page could read |
| --- | --- | --- |
| After dropping the folder | Granted | 3 charts, no `song.ini` through the handle, 3 through the older interface |
| After the first restart, before any click | Granted | 3 charts |
| After the second restart, before any click | Granted | 3 charts |
| After adding a song | Granted | The new chart appeared; its `song.ini` did not |
| After renaming the folder | Granted | Nothing: `NotFoundError` |
| After choosing it in the folder dialog | Granted | 4 charts, no `song.ini` |

Asked what Edge showed on reconnecting, the owner chose "A different question". They recall it asking
whether the application could save and manage their data, with allow or decline as answers.

**Devices**

| Device | Edge | Firefox |
| --- | --- | --- |
| Keyboard | Works; the chord step recorded nothing | Works; five keys and Enter held together |
| PS3 controller through DsHidMini, which presents it as an Xbox 360 controller | Detected, standard layout | Detected, standard layout, six buttons held together |
| Arduino guitar, an XInput guitar | **Not detected** | Detected, standard layout, five frets and strum held together |

- Guitar layout in Firefox: green 0, red 1, yellow 3, blue 2, orange 4, strum up 12 and down 13, whammy on
  axis 2, start 9, select 8. Strum up was released before it could be recorded, so 12 comes from the
  chord step. Tilt was skipped.
- The median delay between a key press and the page handling it was 0.2 ms in Edge and 9 ms in Firefox,
  with a maximum of 18 ms.
- The owner reported possible mistakes in the Edge controller run. L2 and R1 appear swapped there, so the
  Firefox run is the reference.

### Guitar on the MacBook

Run by the owner on 2026-12-26 on the MacBook Air M1.

| Browser | As a controller | Through WebHID |
| --- | --- | --- |
| Chrome 159 | Not seen | Listed as Ardwiino, but selecting it gave the page no device, three times |
| Safari 26.2 | Not seen | Not available in Safari |

The reasons are in [RES-005](../../docs/research/findings/RES-005-audio-and-input-timing.md#guitars-in-chromium).

**WebUSB in Chrome read every control tried,** except tilt, which did nothing. The guitar sends the usual Xbox 360 layout on interface 1:

| Control | Signal |
| --- | --- |
| Green, red, blue, yellow, orange | Byte 3: 16, 32, 64, 128, 1. All five together: 241, their sum |
| Strum up, strum down, start, select | Byte 2: 1, 2, 16, 32 |
| Whammy bar | Bytes 10 and 11, a signed 16-bit value from -32,768 to 32,767 |

It sent 25,164 updates within 74 seconds or less, so at least 340 per second. The delay was not measured.

### Guitar through WebHID

The Gamepad API in Edge does not see the guitar, so `guitar.html` tried WebHID, which lets a page read a USB
device that the person picks from a list.

- **Edge offered the guitar and read every control tried:** five frets, strum up and down, and the whammy bar.
  Tilt did nothing.
- The guitar took about five seconds to appear in Edge's list, as the owner noticed.
- Each fret is its own bit of one byte, so chords can be told apart. Strumming uses another byte, and the
  whammy bar moves from 0 to 65,535.
- The order of the bits is the same as Firefox's button order: green, red, blue, yellow, orange.

Only single presses were tried. The delay was not measured.

Before the owner's run, the pages were tested in headless Edge with simulated input.

## Limitations

- One PC and one person.
- The page cannot tell whether all of Edge's background processes ended between restarts.
- The fastest press rate measures the device and the player together, so it is not used here.

## Conclusion

1. **Confirmed in effect:** the folder stayed readable across two restarts without asking again. Which
   choice in Edge caused this is unknown.
2. **Refuted in Edge,** which does not see the guitar. **Confirmed in Firefox,** except for tilt, which was
   not tested. WebHID gives Edge another way to read it.

## Follow-up work

- The cause of the missing guitar is in [RES-005](../../docs/research/findings/RES-005-audio-and-input-timing.md#guitars-in-chromium).
