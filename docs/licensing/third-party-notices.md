# Third-party notices

**No build has been published yet.** The game contains Preact, and the [feasibility application](../../feasibility/README.md) also Three.js. Every build carries the license texts
of its packages and typefaces in `licenses.txt`, with that of Vite. Packages used only by spikes were never adopted, and left with the [code of the spikes](../../prototypes/README.md).

Add an entry in the same change that introduces a component, after the
[policy](policy.md) review and approval.

| Component | Type | Version or commit | Source | License | Copyright | Modified | Where used | Approved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pnpm | Development tool | 12.30.1 | [pnpm/pnpm](https://github.com/pnpm/pnpm) | MIT | See its license file | No | Installing packages; not shipped | 2026-12-25, by the owner |
| `actions/checkout` | GitHub action | 7.0.1, `3d3c42e` | [actions/checkout](https://github.com/actions/checkout/tree/3d3c42e5aac5ba805825da76410c181273ba90b1) | MIT | 2018 GitHub, Inc. and contributors | No | [CI](../development/automation.md#ci); not shipped | 2026-12-27, by the owner |
| `pnpm/setup` | GitHub action | 3.2.0, `731dfb6` | [pnpm/setup](https://github.com/pnpm/setup/tree/731dfb6463bbd11c11fd0ee11fe00ed0e36d48a1) | MIT | See its license file | No | [CI](../development/automation.md#ci); not shipped | 2026-12-27, by the owner |
| Preact | Library | 11.3.0 | [preactjs/preact](https://github.com/preactjs/preact) | MIT | 2015-present Jason Miller | No | Menus of the game and of the feasibility application | 2026-12-26, [ADR-0003](../decisions/0003-preact-for-menus.md) |
| Three.js | Library | 0.188.0 | [mrdoob/three.js](https://github.com/mrdoob/three.js) | MIT | 2010-2026 three.js authors | No | The picture of the game (`src/rendering`), and the highway of the feasibility application | 2026-12-28, [ADR-0017](../decisions/0017-rendering.md) |
| League Gothic | Asset | [google/fonts](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/leaguegothic) `d50d12f`, from [googlefonts/league-gothic](https://github.com/googlefonts/league-gothic) `f1d4a1c` | [googlefonts/league-gothic](https://github.com/googlefonts/league-gothic) | OFL-1.1 | 2010 The League Gothic Project Authors | No | Titles of the game (`src/ui/fonts`) | 2026-12-31, by the owner |
| Sofia Sans Condensed | Asset | [google/fonts](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/sofiasanscondensed) `d50d12f`, from [googlefonts/Sofia-Sans](https://github.com/googlefonts/Sofia-Sans) `185877d` | [googlefonts/Sofia-Sans](https://github.com/googlefonts/Sofia-Sans) | OFL-1.1 | 2019 The Sofia Sans Project Authors | No | All other text of the game (`src/ui/fonts`) | 2026-12-31, by the owner |
| JetBrains Mono | Asset | [google/fonts](https://github.com/google/fonts/tree/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl/jetbrainsmono) `d50d12f`, from [googlefonts/JetBrainsMono](https://github.com/googlefonts/JetBrainsMono) `1937130` | [googlefonts/JetBrainsMono](https://github.com/googlefonts/JetBrainsMono) | OFL-1.1 | 2020 The JetBrains Mono Project Authors | No | Names of keys (`src/ui/fonts`) | 2026-12-31, by the owner |
| TypeScript | Development tool | 7.1.2 | [microsoft/TypeScript](https://github.com/microsoft/TypeScript) | Apache-2.0 | See its license file | No | Type checking; not shipped | 2026-12-26, [ADR-0001](../decisions/0001-typescript.md) |
| Vite | Development tool | 8.4.6 | [vitejs/vite](https://github.com/vitejs/vite) | MIT | See its license file | No | Build; a little of its helper code may be shipped | 2026-12-26, [ADR-0002](../decisions/0002-vite.md) |
| Vitest and `@vitest/browser-playwright` | Development tool | 5.1.2 | [vitest-dev/vitest](https://github.com/vitest-dev/vitest) | MIT | See its license file | No | Tests; not shipped | 2026-12-26, [ADR-0008](../decisions/0008-test-tools.md) |
| Playwright | Development tool | 1.66.1 | [microsoft/playwright](https://github.com/microsoft/playwright) | Apache-2.0 | See its license file | No | Tests; not shipped | 2026-12-26, [ADR-0008](../decisions/0008-test-tools.md) |
| Biome | Development tool | 2.6.12 | [biomejs/biome](https://github.com/biomejs/biome) | MIT or Apache-2.0 | See its license file | No | Checks; not shipped | 2026-12-26, [ADR-0009](../decisions/0009-biome.md) |
| `@types/node` | Development tool | 26.6.12 | [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) | MIT | See its license file | No | Type definitions; not shipped | 2026-12-26, [SPEC-001](../specifications/features/SPEC-001-feasibility-application.md#dependencies) |

- **Type:** source code, library, asset, development tool, or GitHub action.
- **Modified:** whether we changed it, and how.
- **Approved:** date, with a link to the ADR if there is one.

Include the full license text where the license requires it. Projects consulted only as references belong in
[sources.md](../research/sources.md), not here.
