# SPK-025: Tool skeleton

- **Status:** Running
- **Questions:** RQ-026, RQ-027, RQ-034
- **Informs:** checks [ADR-0002](../../docs/decisions/0002-vite.md), [ADR-0003](../../docs/decisions/0003-preact-for-menus.md), [ADR-0005](../../docs/decisions/0005-component-boundaries.md),
  [ADR-0008](../../docs/decisions/0008-test-tools.md), [ADR-0009](../../docs/decisions/0009-biome.md), and [ADR-0015](../../docs/decisions/0015-serving-and-privacy.md)

## Hypothesis

Approved by the owner on 2026-12-26, before any code. A small build with every accepted tool:

1. runs under the headers of [ADR-0015](../../docs/decisions/0015-serving-and-privacy.md) without a policy violation, with a worker, a worklet, and the chosen song list in Preact,
2. starts without a network after the first visit, and a new version waits for the next visit,
3. lets none of the six earlier ways nor WebRTC send data out,
4. fails for each deliberate violation of a border, a file name, or a type,
5. passes the same smoke test 20 times in a row in Playwright's Chromium and Firefox,
6. lets the song list be used with a guitar or controller alone.

### How each part is judged

Written before the first run.

| Part | Confirmed if | Refuted if |
| --- | --- | --- |
| 1 | The production build shows the list, gets an answer from the worker and from the worklet, draws with Three.js, and reports no violation and no error, in Edge and Firefox | Any violation or error, or a part that needs a looser policy |
| 2 | With the server stopped, a new page starts and shows the list. With a new version on the server, the open page keeps all its files from the old one, and the next visit has the new one | It does not start, versions mix, or the new one takes over an open page |
| 3 | A second server, and a listening UDP port for WebRTC, receive nothing. Without the headers, the same attempts arrive | Something arrives with the headers |
| 4 | One command fails for each violation, naming the file, and passes without them | A violation passes |
| 5 | 20 of 20 runs in each browser, without a repeated attempt | One run fails |
| 6 | With a simulated controller, every song can be reached and chosen, and the owner can do it with the real guitar in Edge and Firefox without help | An action needs another device |

- **Browsers:** Edge and Firefox on Windows for parts 1 to 3, Playwright's own browsers for part 5. **Safari and the real guitar need the owner.**
- **"The next visit"** means after every page of the game was closed. A reload while a page is open may keep the old version, and that is reported, not judged.
- **Violations for part 4:** a forbidden import for each folder of ADR-0005, Preact outside `ui`, a circle of imports, a browser feature in a pure folder, a wrong file name, a wrong type, and a forgotten promise.
- **Opening another address** with data in it is not blocked by any header (SPK-015) and is not part of this test.
