# Quality attributes

**Status: proposed ranking.** The brief names these qualities but does not rank them against
each other. The owner needs to confirm the order.

| Rank | Attribute | What it means here | Requirements |
| --- | --- | --- | --- |
| 1 | Privacy | User content never leaves the browser; not negotiable | NFR-301 to NFR-308 |
| 2 | Timing accuracy | Audio, visuals, and judgment agree throughout a song | NFR-203, NFR-204 |
| 3 | Performance consistency | Steady frame times matter more than a high average | NFR-201, NFR-202 |
| 4 | Compatibility | Charts play as their authors intended | FR-101 to FR-108 |
| 5 | Visual quality | The game looks polished, not merely functional | NFR-501 to NFR-509 |
| 6 | Maintainability | People and agents can change it safely | NFR-601 to NFR-605 |
| 7 | Usability | Import and play are understandable, and failures are explained | NFR-401 to NFR-403 |
| 8 | Scalability | Large libraries remain manageable | NFR-206, NFR-207 |

## Resolving conflicts

A lower rank does not mean optional. The ranking applies when two attributes cannot both be
met:

- **Timing against visuals:** reduce effects before accepting missed frames or worse sync.
- **Compatibility against simplicity:** absorb format quirks in the adapter, not in gameplay.
- **Performance against maintainability:** write clear code first; accept complex code only
  where a profile shows it is needed.
- **Privacy against anything:** privacy wins.

An ADR that departs from this order must say so.
