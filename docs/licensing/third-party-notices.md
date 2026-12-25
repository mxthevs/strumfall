# Third-party notices

**The project ships no third-party code, assets, or dependencies.** Packages used only by spikes are listed in their own
`package.json` and are not adopted.

Add an entry in the same change that introduces a component, after the
[policy](policy.md) review and approval.

| Component | Type | Version or commit | Source | License | Copyright | Modified | Where used | Approved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pnpm | Development tool | 12.30.1 | [pnpm/pnpm](https://github.com/pnpm/pnpm) | MIT | See its license file | No | Installing packages; not shipped | 2026-12-25, by the owner |

- **Type:** source code, library, asset, or development tool.
- **Modified:** whether we changed it, and how.
- **Approved:** date, with a link to the ADR if there is one.

Include the full license text, where the license requires it, in the form the project adopts
when its own license is chosen. Projects consulted only as references belong in
[sources.md](../research/sources.md), not here.
