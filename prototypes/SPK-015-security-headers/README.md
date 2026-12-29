# SPK-015: Security headers that enforce local-only content

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-015-security-headers). The commands below work only there
- **Questions:** RQ-034
- **Informs:** [RES-012](../../docs/research/findings/RES-012-serving-and-security-headers.md)

## Hypothesis

Written before the first run. In Edge and Firefox on the owner's PC:

1. A page can be served with isolation headers and a strict content security policy while everything the game needs still works:
   module workers, audio worklets, WebAssembly, WebGL 2, browser storage, and pictures made from local files.
2. That policy stops the page from sending anything to another server with `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSocket,
   pictures, and forms.
3. On a host that cannot set headers, a service worker can add them, so isolation works from the second load on.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X, RTX 5060, about 180 Hz. Edge 159 and Firefox 162.0.2, visible windows.
Node.js 26.15.1 on WSL2.

## Implementation

One local server sends the page with or without the headers. A second one stands for "somewhere else" and records every request
that reaches it. `page.mjs` first tries what the game needs, then tries to send data out in six ways. The same attempts without
headers are the control.

## Test procedure

```bash
node prototypes/SPK-015-security-headers/run.mjs edge
```

Use `firefox` for the other browser.

## Results

Both browsers gave the same answers.

| | With the headers | Without |
| --- | --- | --- |
| Cross-origin isolated, shared memory | Yes | No |
| Module worker, audio worklet, WebAssembly, WebGL 2, local pictures, private files, database | All work | Not repeated |
| `fetch`, `XMLHttpRequest`, `sendBeacon`, WebSocket, picture, form | **0 of 6 arrived** | 6 of 6 arrived |
| Going to another address with data in it | **Arrived** | Not repeated |

With a service worker adding the isolation headers, the page was isolated from its second load, and everything still worked.

Edge's `sendBeacon` returned `true` although nothing was sent, so its answer proves nothing. The other server's record does.

## Limitations

- WebRTC, a further way to send data, was not tried.
- WebCodecs, the folder picker, WebHID, WebGPU, and controllers were only checked for presence.
- Safari was not tested.

## Conclusion

1. **Confirmed.**
2. **Confirmed** for the six ways named. Navigation is not covered by the policy.
3. **Confirmed.**

## Follow-up work

- Keep the "six ways" check as an automated test of the privacy promise in the real application.
