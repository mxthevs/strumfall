# ADR-0012: Turn every device into the same timestamped actions

- **Status:** Proposed
- **Date proposed:** 2026-12-26
- **Decided:** pending. Reviewed by the owner on 2026-12-26, who agrees with the direction and keeps it Proposed until Phase 3 proves it
- **Supersedes / superseded by:** None

## Context

Players use a keyboard, a controller, or a guitar. Chromium does not show the owner's guitar through the usual Gamepad API on Windows or macOS, so
the genre's main controller needs other ways in.

| Browser | Keyboard | Standard controller | The owner's guitar |
| --- | --- | --- | --- |
| Chrome and Edge on Windows | Yes | Gamepad API | **WebHID** (verified in Edge) |
| Chrome on macOS | Yes | Not tried | **WebUSB** (verified) |
| Firefox on Windows | Yes | Gamepad API | Gamepad API (verified) |
| Chrome and Firefox on Linux | Yes | Expected | Gamepad API expected, not tested |
| Safari | Yes | Not tried | **No way in** with the guitar's current mode |

## Decision drivers

- FR-010, FR-020: keyboard, controllers, and guitars.
- FR-023, FR-027: the player assigns controls, and uses them in the menus.
- NFR-204: low delay, and FR-011: fair judgment.
- NFR-605: game rules do not know the device.

## Considered options

### A. One stream of actions, with four readers

Keyboard, Gamepad API, WebHID, and WebUSB each produce the same actions with a time. The guitar works in the most used browsers. Four readers to
build and test, and the player must choose the guitar once in a browser list.

### B. Keyboard and Gamepad API only

Much less code, in every browser. The owner's guitar then works only in Firefox, and probably on Linux.

### C. Ask players to change their guitar

The firmware can imitate a standard gamepad. No extra code, but it affects other games, was not tested, and not every guitar can do it.

### D. A helper program outside the browser

It could read any device. It breaks the idea of a game that needs only a browser, and adds something to install and trust.

## Decision

Use option A:

- **An action** has a kind (fret down or up, strum, whammy position, star power, pause, and menu movement), and a time on the
  `performance.now()` clock.
- **The time is the best each device offers:** the event's own time for keyboard and WebHID, the moment of reading for the Gamepad API, and the moment
  of arrival for WebUSB, which has none of its own.
- **The Gamepad API is read about every 4 ms,** not once per frame.
- **WebHID and WebUSB are offered only when the Gamepad API does not show the device,** so that no press counts twice.
- **Nothing is assumed from a device's name or layout.** The player presses each control once to assign it. The layout of the owner's guitar is
  included as a starting point.
- **Safari:** the game explains that such guitars do not work there, and suggests another browser. The owner accepted this limit on 2026-12-26.

## Rationale

B would leave guitars out of the browsers that most people use, against FR-020. The shared stream keeps the extra cost inside `input`: gameplay never
learns which reader was used.

## Consequences

- **Positive:** new devices need a reader or an assignment, not changes to the game.
- **Negative:** WebHID and WebUSB exist only in Chromium, and depend on how each guitar sends its data. Tilt did not work in any test, so star power needs
  a button.
- **Revisit if:** Chromium shows guitars through the Gamepad API, or gets controller events.

## Supporting evidence

[RES-005](../research/findings/RES-005-audio-and-input-timing.md) and [SPK-004](../../prototypes/SPK-004-owner-checks/README.md).

**Unverified,** tested by [SPK-021](../../prototypes/README.md#planned-for-phase-3) unless stated:

- The delay of WebHID and WebUSB. A busy page could make WebUSB and Gamepad readings late. WebHID and WebUSB can also be read in a worker
  according to [browser data](https://github.com/mdn/browser-compat-data) 8.1.14, which would avoid that.
- Whether the browser remembers the chosen guitar after it is unplugged or the browser restarts.
- WebHID and WebUSB on a page with our security headers.
- Other guitar models. Only the owner's was available.
- The guitar on Linux (RQ-039). It was not tested. It stays a **hypothesis** that it works there, and the
  game must not claim it until somebody has tried it on a Linux computer. The owner accepted this
  gap on 2026-12-26.

## References

[ADR-0011](0011-song-clock.md) turns the time of an action into song time. [ADR-0005](0005-component-boundaries.md) places the readers in `src/input`.
