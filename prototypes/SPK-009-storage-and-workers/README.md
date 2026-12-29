# SPK-009: Library index storage and workers

- **Status:** Complete
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-009-storage-and-workers). The commands below work only there
- **Questions:** RQ-023, RQ-024
- **Informs:** [RES-009](../../docs/research/findings/RES-009-storage-and-workers.md)

## Hypothesis

Written before the first run. With an index of 5,000 synthetic songs, in Edge and Firefox on the owner's PC:

1. Reading the whole index from IndexedDB takes less than 500 ms.
2. Reading 500 synthetic charts in a worker never blocks the page for more than 16.7 ms, while the same work on the
   page does.
3. Moving a 16 MB buffer to a worker by transfer takes less than 1 ms, and less than copying it.

## Environment

2026-12-25: Windows 11, Ryzen 5 5600X. Edge 159 and Firefox 162.0.2, with new temporary profiles.

## Implementation

`work.mjs` makes a synthetic index of 5,000 songs (3.6 MB as JSON) and synthetic charts of 1,500 notes. `index.html` stores
and reads the index in several ways, and gives work to `worker.mjs`. The page's longest pause is found with messages it
sends to itself.

## Test procedure

```bash
node prototypes/SPK-009-storage-and-workers/run.mjs edge
```

Use `firefox` for the other browser. Each figure is the median of 5 runs, or 10 for buffers. Reading and writing happened
in one session.

## Results

| | Edge | Firefox |
| --- | --- | --- |
| Write 5,000 records to IndexedDB | 495 ms | 273 ms |
| Read them all | 42 ms | 47 ms |
| Write the index as one record | 19 ms | 43 ms |
| Read it | 16 ms | 41 ms |
| Change one record | 0.4 ms | Under 1 ms |
| Page paused while reading all records | 17 ms | 37 ms |
| Write, read a JSON file in the private file system, in a worker | 30, 13 ms | 18, 11 ms |
| Send the index to a worker and get an answer | 38 ms | 29 ms |
| Page paused to send 16 MB to a worker: copied, transferred | 20, 0 ms | 5, 0 ms |
| Read 500 charts on the page: total, longest pause | 100, 101 ms | 66, 70 ms |
| Read 500 charts in a worker: total, longest pause | 137, **0.6** ms | 125, **1** ms |
| Reported quota | 10.7 GB | 10.7 GB |
| Storage protected from automatic removal | No | No |

One transfer in Edge took 2.8 ms, the longest of ten.

## Limitations

- The browser had just written the data, so reading after a restart may take longer.
- Firefox reports times in steps of about 1 ms here.
- Synthetic charts are simpler than real ones. The chart reader is not the one from SPK-007.
- Safari was not tested.

## Conclusion

1. **Confirmed.** Reading took under 50 ms.
2. **Confirmed.**
3. **Confirmed at the median.** One Edge transfer took longer than 1 ms.

## Follow-up work

- Measure reading after a browser restart when the real index exists. The code can then be deleted.
