# RES-005: Audio synchronization and input timing

- **Status:** Complete
- **Questions:** RQ-014; partly RQ-013, RQ-015, RQ-016, RQ-017, and RQ-034
- **Date:** 2026-12-25
- **Confidence:** High for the browser's internal clocks and scheduling, on one PC. Low for the delay a
  player actually hears, which has not been measured.

## Summary

**Nothing found so far threatens audio sync.** Both browsers start sounds on the exact sample requested,
even when the page is busy. The audio clock is too coarse to move notes directly, but a simple smoothed
clock kept the error below 1.5 ms. The larger problem is **output delay**: the browsers report 40 to 48 ms
between playing a sound and hearing it, so compensation and calibration are required.

**Chromium on Windows does not see the owner's guitar controller**, although Firefox does. That affects the
genre's main controller in the most common browsers. Controllers are read every 4 ms at best in both. Decoding a whole song into memory is quick, but
songs with many separate tracks could use hundreds of megabytes.

## Research question

How should audio be scheduled and tied to visuals, how precisely can input be timed, and what does
decoding cost? This informs FR-008, FR-011, FR-019, FR-020, and NFR-203 to NFR-205.

## Scope

Edge and Firefox on the owner's Windows PC. Safari was checked only in documentation.

## Findings

### Clocks and scheduling (Verified)

From [SPK-005](../../../prototypes/SPK-005-audio-timing/README.md):

- All 46 scheduled sounds in each browser's run started on the requested sample, with the main thread
  blocked for part of the time.
- `currentTime` advances in steps, so reading it directly is off by up to 6 ms at the 99th percentile.
- A clock that follows `performance.now()` and slowly corrects towards `currentTime` was off by 0.34 ms in
  Edge and 1.32 ms in Firefox.
- The two clocks drift by up to about 12 parts per million. **Extrapolated**, that is about 4 ms over a
  5 minute song, so correction must be continuous. Edge's clock can also jump by about 7 ms
  at once after 30 seconds of silence ([RES-008](RES-008-whole-game-load.md)).
- `getOutputTimestamp()` is precise in Edge, but in Firefox it is coarse and sometimes goes backwards.

### Output delay

- `outputLatency` estimates the time until a sound is heard, and can change while playing [S1]. Edge
  reported 48 ms and Firefox 40 ms.
- The estimate was not checked against reality, and cannot be from inside the browser.

### Interruptions

- Pausing the audio context stops its clock, and resuming took about 20 ms (Verified).
- The specification adds an "interrupted" state for when the system takes over audio [S1]. Chrome, Edge,
  and Safari have it; Firefox does not [S2].

### Input

- **Keyboard:** events carry the time they occurred, so a press can be judged by when it happened instead
  of when a frame was drawn. That time is rounded to 0.1 ms in Edge and 1 ms in Firefox, or 0.005 ms and
  0.02 ms when the page is served with isolation headers (measured on `performance.now()`).
- **Controllers:** there are no button events in the standard, so the page must check repeatedly. On
  Windows, Chromium and Firefox both refresh the data every 4 ms [S3], [S4].
- Checking only once per frame adds up to 16.7 ms at 60 FPS. Checking more often than the display
  refreshes avoids most of that.
- Microsoft proposes controller events for Chromium [S5]. We should not depend on them.
- The owner's keyboard and PS3 controller work in both browsers. The guitar works in Firefox only
  ([SPK-004](../../../prototypes/SPK-004-owner-checks/README.md)).
- Firefox handled key presses a median of 9 ms after they happened, and Edge 0.2 ms. Judging by the
  event's own time removes this difference.

### Guitars in Chromium

Edge did not detect the owner's guitar, which Windows and Steam recognize as an XInput guitar. Chromium's
source explains it, and Chrome should behave the same:

- Its main Windows backend listens only for devices that Windows classes as a gamepad [S7]. **Verified:**
  Windows reports the guitar as XInput type 7, "alternate guitar" [S9], and does not offer it as a gamepad.
- Its fallback backend skips every XInput device, expecting the main one to handle it [S8].
- A newer backend, off by default, also asks for gamepads only [S10].

The guitar runs Ardwiino firmware (USB ID 1209:2882, version 9.31). Besides XInput, the same cable carries a
keyboard, a mouse, a MIDI device, and a configuration channel. Which board is inside cannot be told from this.

Ways around it:

| Option | What the player must do |
| --- | --- |
| Use Firefox | Nothing else; verified |
| WebHID, a separate Chromium API for USB controls | Choose the guitar in a browser list, where it can take about five seconds to appear. **Verified** in Edge for frets, strum, and whammy: [SPK-004](../../../prototypes/SPK-004-owner-checks/README.md#guitar-through-webhid) |
| Change the firmware mode to a keyboard or plain controller | Reconfigure the guitar, which affects other games; not tested |
| Present it as a virtual gamepad, for example through Steam | Run another program; not tested |

WebHID exists only in Chromium, and Firefox does not need it here. Each guitar model may send its data in its own
layout, so the player must be able to assign controls. Because this affects guitars, the genre's main controller, in the most common browsers,
it matters for FR-020.

### Decoding

- Edge and Firefox decoded one Ogg Vorbis, one Ogg Opus, and one MP3 sample, each in under a second.
- Safari supports Ogg Vorbis and Ogg Opus since 18.4 on macOS 15.4 [S6].
- Decoded stereo audio takes about 23 MB per minute at 48 kHz. A 5 minute song with six stereo tracks
  would need about **690 MB** (calculated, not measured), which conflicts with NFR-205.

## Alternatives

| Playback approach | Benefit | Cost |
| --- | --- | --- |
| A. Decode everything before playing | Exact scheduling, simple | High memory with many tracks |
| B. Decode in pieces while playing | Low memory, exact scheduling | More code; must never run late |
| C. Media elements | Low memory, browser does the work | Start time and sync between tracks are not exact; not measured |

## Unanswered questions

- How far is reported latency from what the player hears and sees? (RQ-015, RQ-017)
- Do Linux and macOS also hide XInput guitars, and how quick is WebHID? (RQ-039)

## Recommendation

As input for Phase 2:

1. Make the audio clock the authority, and draw notes from a smoothed version of it.
2. Judge input by its own time, not by the frame in which it is processed.
3. Start from `outputLatency`, and let the player calibrate on top (supports FR-019).
4. Check controllers more often than once per frame, and never assume a standard layout means a gamepad:
   Firefox reports the guitar with the same name and layout as the PS3 controller. Let the player assign
   controls (supports FR-023).
5. Prefer option B. Real multitrack songs were measured in [RES-008](RES-008-whole-game-load.md).
6. Read guitars through WebHID in Chromium when the Gamepad API does not show them, and tell the player to
   wait a few seconds for the guitar to appear in the list.
7. Serve the game with isolation headers if nothing else prevents it, because they sharpen timing.

## Sources

| ID | Source | Type | Version or commit | Accessed | Used for |
| --- | --- | --- | --- | --- | --- |
| S1 | [Web Audio API, editor's draft](https://webaudio.github.io/web-audio-api/) | Primary | As served on the access date | 2026-12-25 | Latency, clock, and state definitions |
| S2 | [MDN browser-compat-data](https://github.com/mdn/browser-compat-data) | Secondary | 8.1.14, 2026-12-17 | 2026-12-25 | "interrupted" support |
| S3 | [Chromium, `gamepad_provider.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/gamepad_provider.cc) | Primary | `b7e5840` | 2026-12-25 | 4 ms refresh |
| S4 | [Firefox, `WindowsGamepad.cpp`](https://hg.mozilla.org/mozilla-central/file/4042a8d8d8c6c4bc62f3118c11f783bb54a0137c/dom/gamepad/windows/WindowsGamepad.cpp) | Primary | `4042a8d` | 2026-12-25 | 4 ms refresh |
| S5 | [Microsoft Edge: event-driven gamepad input](https://microsoftedge.github.io/MSEdgeExplainers/GamepadEventDrivenInputAPI/explainer.html) | Primary | As served on the access date | 2026-12-25 | Proposed controller events |
| S6 | [WebKit features in Safari 18.4](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/) | Primary | Safari 18.4 | 2026-12-25 | Ogg support |
| S7 | [Chromium, `wgi_data_fetcher_win.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/wgi_data_fetcher_win.cc) | Primary | `b7e5840` | 2026-12-25 | Main backend |
| S8 | [Chromium, `raw_input_data_fetcher_win.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/raw_input_data_fetcher_win.cc) | Primary | `b7e5840` | 2026-12-25 | Fallback backend |
| S9 | [Microsoft: XInput controller subtypes](https://learn.microsoft.com/en-us/windows/win32/xinput/xinput-and-controller-subtypes) | Primary | As served on the access date | 2026-12-25 | Guitar types |
| S10 | [Chromium, `gameinput_data_fetcher.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/gameinput_data_fetcher.cc) | Primary | `b7e5840` | 2026-12-25 | Newer backend |
