# Source

The production code of the game. One folder per domain, and what each may import, are in
[ADR-0005](../docs/decisions/0005-component-boundaries.md) and [ADR-0018](../docs/decisions/0018-shared-folder.md). A folder is created with its first content.

| File | Purpose |
| --- | --- |
| `app/main.ts` | Starts the game |
| `app/no-direct-connections.ts` | Removes WebRTC. It must stay the first import of `main.ts` ([ADR-0015](../docs/decisions/0015-serving-and-privacy.md)) |
| `biome.json` | Written by [`scripts/borders.mjs`](../scripts/borders.mjs), which holds the import tables: change the script, not the file |

- **Standard** for this code: [code quality](../docs/development/code-quality.md)
- **Commands:** [automation](../docs/development/automation.md#commands-of-the-game)
- **Experiments** belong in [prototypes/](../prototypes/README.md).
