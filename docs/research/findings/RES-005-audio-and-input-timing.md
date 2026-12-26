# RES-005: Audio synchronization and input timing

- **Status:** Complete
- **Questions:** RQ-014; partly RQ-013, RQ-015, RQ-016, RQ-017, RQ-034, and RQ-039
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
- **Hiding the window does not stop the song** (Verified, [SPK-014](../../../prototypes/SPK-014-interruptions/README.md)). The
  audio clock keeps running while drawing stops, so the game must pause itself. Pausing on `visibilitychange` kept the
  position exactly, and audio ran again about 40 ms after returning.
- Moving a running song to another output cost Edge at most 9 ms of clock time. Firefox cannot do this from a page.
- **Unplugging the only headphones is not reported** (Verified in Edge and Firefox on Windows,
  [SPK-020](../../../prototypes/SPK-020-playable-timing/README.md)). The audio clock lost 57 and 49 ms, then ran on in silence. Plugging them in again cost another 32 and 63 ms, and the
  sound came back by itself.
- **With speakers, the song goes on through them** (Verified in Chrome and Safari on the MacBook, SPK-020). The clock was off by up to 70 ms, no event came, and the reported delay changed for good.
- **A sudden loss of 12 ms or more means a changed device** (Verified in Edge and Firefox on the Windows PC with simulated changes, SPK-020). Blocked frames, busy frames, and busy processors stayed below it.

### Calibration

- **One test of 24 strums is not repeatable enough** (Verified with one player in four setups, SPK-020). Three in a row differed by 20 to 44 ms. With sound and pictures together, the player was still judged
  within 10 ms of zero on average in three setups, and within 13 ms in Safari.
- **The result with pictures was always earlier than with sound,** by 11 to 44 ms, so the difference is not simply the delay of the display.
- `outputLatency` is only an estimate, and the display and the controller add delays that no browser reports.
- Clone Hero has two values. The audio offset shifts notes against the sound, and the video offset shifts the hit window. Its
  tool averages the player's strums to sounds and pictures, and its guide warns against trusting the reported hardware
  latency as it is [S11].
- Its guide suggests 0 to 5 ms for monitors and 30 to 100 ms or more for televisions [S11]. We have not measured either.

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
| WebUSB, on macOS in Chrome | Choose the guitar in a browser list. **Verified** in Chrome |
| Change the firmware mode to a keyboard or plain controller | Reconfigure the guitar, which affects other games; not tested |
| Present it as a virtual gamepad, for example through Steam | Run another program; not tested |

**Linux should not have this gap** (from source, not tested). The kernel's Xbox controller driver names the guitar's
exact USB ID, 1209:2882, as "Ardwiino Controller" [S12], and Chromium accepts any input device that Linux marks as a joystick [S13].

**macOS has the same gap, and WebHID does not close it.** **Verified** by the owner on the MacBook on 2026-12-26: neither Chrome 159 nor
Safari 26.2 reported a controller, and Chrome listed the guitar for WebHID but gave the page no device after it was selected, three times.

- Chromium's list shows such a device, but Chromium then removes every keyboard and mouse part, and drops a device that has nothing left [S15].
- In its Xbox mode, the firmware's game controls use a vendor-specific interface, and its standard input interface is only a keyboard and a
  mouse [S16]. The branch read is the closest one found to version 9.31, not that exact version.
- On Windows, WebHID works because Windows itself presents the Xbox interface as a gamepad. **Hypothesis:** macOS has no driver that does so.
- Chromium reads Xbox-type devices on macOS through Apple's controller framework and only accepts full gamepads [S14].

**WebUSB in Chrome closes the gap.** Chromium does not protect vendor-specific interfaces [S17], so a page can read the Xbox interface directly.
**Verified** by the owner in Chrome 159: all five frets, alone and together, strum up and down, start, select, and the whammy bar. Tilt did nothing,
as in Edge. The player must choose the guitar in a browser list once. The guitar sent at least 340 updates per second; the delay was not measured. The report:
[SPK-004](../../../prototypes/SPK-004-owner-checks/README.md#guitar-on-the-macbook).

For Safari, one way remains. The firmware's **PlayStation 3 mode** presents a standard gamepad [S16], which should work in
Safari too, but it needs reconfiguring and is not tested. Safari has neither WebHID nor WebUSB, so without such a mode it cannot read this guitar.

**Speed and memory** (Verified, [SPK-021](../../../prototypes/SPK-021-guitar-readers/README.md)): WebHID and WebUSB deliver about 520 readings per second. On a busy page they arrive up to
12 ms late, and in a worker they do not. WebHID gives no time of its own. Chrome on macOS remembered the guitar after a restart, and Edge did not, because Chromium remembers a WebHID device only if it
has a serial number [S18].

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
- Does the limit of 12 ms on clock jumps also hold on the MacBook and the minimum tested PC? (RQ-017)

## Recommendation

As input for Phase 2:

1. Make the audio clock the authority, and draw notes from a smoothed version of it.
2. Judge input by its own time, not by the frame in which it is processed.
3. Start from `outputLatency`, and let the player calibrate on top (supports FR-019). Keep two values: one for audio, found by
   playing along with sound only, and one for display and input, found by playing along with pictures only. Use the median
   and show the spread, so that one bad strum does not spoil the result and an unreliable attempt is visible.
4. Check controllers more often than once per frame, and never assume a standard layout means a gamepad:
   Firefox reports the guitar with the same name and layout as the PS3 controller. Let the player assign
   controls (supports FR-023).
5. Prefer option B. Real multitrack songs were measured in [RES-008](RES-008-whole-game-load.md).
6. Read guitars through WebHID on Windows and WebUSB on macOS, in Chromium, when the Gamepad API does not show them, and tell the player to
   wait a few seconds for the guitar to appear in the list.
7. Serve the game with isolation headers, because they sharpen timing. Nothing we need prevents it
   ([RES-012](RES-012-serving-and-security-headers.md)).
8. Pause when the page is hidden, and return through a pause menu with a short countdown.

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
| S11 | [Clone Hero Wiki: calibrating audio and video](https://wiki.clonehero.net/books/guides-and-tutorials/page/calibrating-audio-and-video) | Secondary | Revision 3 | 2026-12-25 | Calibration in practice |
| S12 | [Linux, `xpad.c`](https://github.com/torvalds/linux/blob/v6.18/drivers/input/joystick/xpad.c) | Primary | v6.18 | 2026-12-25 | Guitar on Linux |
| S13 | [Chromium, `udev_gamepad_linux.cc`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/udev_gamepad_linux.cc) | Primary | `b7e5840` | 2026-12-25 | Linux backend |
| S14 | [Chromium, `game_controller_data_fetcher_mac.mm`](https://chromium.googlesource.com/chromium/src/+/b7e58405c91b6dd58c98eea6dedf4d654906b719/device/gamepad/game_controller_data_fetcher_mac.mm) | Primary | `b7e5840` | 2026-12-25 | macOS backend |
| S15 | [Chromium, `hid_service.cc`](https://chromium.googlesource.com/chromium/src/+/9c61ad8c7e409719294a1ee754c40c9c8db186b1/content/browser/hid/hid_service.cc) | Primary | `9c61ad8` | 2026-12-26 | Protected parts removed after the choice |
| S16 | [Ardwiino firmware, `descriptors.c`](https://github.com/Santroller/Santroller/blob/ff4f1b5e9214812226c5657e15af267154f44c7d/src/shared/output/descriptors.c) and [`defines.h`](https://github.com/Santroller/Santroller/blob/ff4f1b5e9214812226c5657e15af267154f44c7d/src/shared/config/defines.h) | Primary | `ff4f1b5` | 2026-12-26 | Interfaces and modes; read to learn behavior, no code copied |
| S17 | [Chromium, `web_usb_service_impl.cc`](https://chromium.googlesource.com/chromium/src/+/9c61ad8c7e409719294a1ee754c40c9c8db186b1/content/browser/usb/web_usb_service_impl.cc) | Primary | `9c61ad8` | 2026-12-26 | Interface classes that WebUSB protects |
| S18 | [Chromium, `hid_chooser_context.cc`](https://chromium.googlesource.com/chromium/src/+/9c61ad8c7e409719294a1ee754c40c9c8db186b1/chrome/browser/hid/hid_chooser_context.cc) | Primary | `9c61ad8` | 2026-12-26 | Remembered devices |
