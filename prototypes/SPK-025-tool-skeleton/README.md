# SPK-025: Tool skeleton

- **Status:** Complete. Part 3 is refuted, and the owner approved a change that closes the gap
- **Last result:** 2026-12-26
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-025-tool-skeleton). The commands below work only there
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

## Environment

2026-12-26: Edge 159 and Firefox 162 on the Windows PC, headless. Playwright 1.66.1 with its own Chromium and Firefox 162.0.1 on WSL2, without a graphics card. Node.js 26.15.1, and the versions in `package.json`. The owner ran the check in Safari 26.2 on the MacBook Air M1, and used the song list with the real guitar in Edge and Firefox.

## Implementation

| File | Contents |
| --- | --- |
| `src/` | The folders of ADR-0005, each with a small real part |
| `borders.mjs` | The table of ADR-0005, which writes `biome.json` |
| `checks.mjs`, `violations.mjs` | All checks in one command, and the deliberate mistakes |
| `finish-build.mjs`, `src/app/service-worker.ts` | Offline play, without a Vite plugin |
| `headers.json`, `serve.mjs` | The one copy of the headers, and a server that also listens for data that should not arrive |
| `tests/` | Tests in Node.js, in Vitest's browser, and smoke tests |
| `run.mjs` | Parts 1 to 3 in the installed browsers |
| `attempts.mjs`, `src/app/no-direct-connections.ts`, `protections.mjs` | The seven ways to send data, the removal of WebRTC, and proof that each protection is needed |

## Test procedure

In `prototypes/SPK-025-tool-skeleton`, after `pnpm install`:

```bash
pnpm run build && OUT=dist-two VITE_VERSION=two pnpm run build
```

```bash
node run.mjs edge
```

```bash
node violations.mjs
```

```bash
pnpm exec playwright test -g "starts, chooses" --repeat-each=20
```

`node checks.mjs`, `pnpm exec vitest run`, and `pnpm exec playwright test` run the rest.

## Results

| Part | Edge | Firefox |
| --- | --- | --- |
| 1. Build under the headers: worker, worklet, Three.js, song list, storage | Works, no violation | The same |
| 2. Starts with the server stopped, also after a browser restart | Yes | Yes |
| 2. New version | Waits. The open page still loads its own files. The next visit has it | The same |
| 3. The six earlier ways | Nothing arrives | Nothing arrives |
| 3. **WebRTC** | **Arrives** | **Arrives** |
| 3. Control without headers | All seven arrive | All seven arrive |

- **WebRTC gets around the headers.** A few lines of code can contact any address over UDP. The policy has a rule for it, `webrtc 'block'`, but adding it changed nothing in either browser. Playwright's two browsers behave the same.
- **With the protections that the owner approved,** nothing arrives in Edge, Firefox, and Playwright's browsers: the game removes the feature first, a build that mentions it fails, and the smoke test tries it every time. `node protections.mjs` takes each away: without the
  removal the test fails, and code that uses the feature is refused by the build.
- **Removing the feature when the game starts works, but not completely.** Without `RTCPeerConnection`, the attempt fails. An empty frame still offers it. So this stops a mistake or a careless dependency, not an attack.
- **Part 4:** 107 of 107 mistakes noticed, each with its file named: 89 forbidden imports between folders and 18 others. Without a mistake, all checks pass.
- **Part 5:** 20 of 20 runs passed in Playwright's Chromium and 20 of 20 in its Firefox, 40 runs in 21 s, without a repeated attempt.
- **Part 6, simulated:** every one of 60 songs can be reached and chosen with the controls of a guitar alone. In the smoke test, a simulated controller moves, jumps to the next letter, chooses, and goes back.
- **Part 6, the owner:** used the list with the guitar alone in Edge and Firefox, and called it "completely fine in both browsers", with choosing and going back "pretty instant and responsive". In Edge, the guitar had to be connected with the mouse first, as SPK-021 found.
- **A reload shows the old version** while a new one waits. In Firefox, even leaving for an empty page and returning did; only closing the page was enough. This fits ADR-0015, but the game should say that a new version is ready.

Failures along the way: the first control runs did not let every way through, because a frame was named too late, and because Firefox sends nothing to the network address of WSL. Only the runs after both fixes are reported.

**Safari 26.2,** one run by the owner, before the protections existed:

- The build ran under the headers without a violation or an error, with isolation, worker, and worklet.
- Of the seven ways, only WebRTC arrived. Without the headers, six arrived. The WebSocket did not, so its attempt proves nothing there, although Safari reported it as blocked by the policy.
- After the owner stopped the server with Ctrl+C, the page still opened and showed the song list. That the server had really ended was not checked separately.

**Safari 26.2 again,** one run by the owner with the protections:

- Nothing arrived. WebRTC no longer existed on the page, and the headers blocked the other ways.
- The new build had replaced the one of the first run, and came from the service worker. When exactly it took over was not recorded.
- The control without headers, which should follow by itself, left no report this time. That the server notices WebRTC from Safari rests on the first run.

## Limitations

- **Not tested in Safari:** that a new version waits while a page is open, and the song list with a guitar, which Safari cannot read.
- The development server of Vite was not tested under the headers.
- One build is about 141 KB of compressed code, almost all of it Three.js. It is not a size estimate for the game.
- The song list has the controls and colors of the chosen design, but not its moving list ([SPK-017](../SPK-017-moving-interface/README.md)). Larger screens were not tested.
- Biome's rule for forgotten promises is still in its trial group.

## Conclusion

1. **Confirmed** in Edge, Firefox, and Safari.
2. **Confirmed** in Edge and Firefox. Safari starts offline and received a new version, but its waiting was not checked there.
3. **Refuted,** because of WebRTC. The six earlier ways are blocked. With the change to ADR-0015, nothing arrives in Edge, Firefox, and Safari.
4. **Confirmed.**
5. **Confirmed.**
6. **Confirmed** in Edge and Firefox, by simulation and by the owner.

## Follow-up work

- The game should say that a new version is ready.
