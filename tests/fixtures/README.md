# Fixtures

Synthetic test data only. **Never commit real songs, charts, or audio, even briefly:** git
history keeps them.

Read the [fixture rules](../../docs/testing/test-fixtures.md) before adding anything. Group
fixtures by format or domain, and document each group's purpose and expected interpretation.

| Group | Purpose and expected interpretation |
| --- | --- |
| `audio/` | Six short files in the formats and rates of real songs, made by [`scripts/make-audio.mjs`](../../scripts/make-audio.mjs). Each holds short pulses over a quiet hum. `files.ts` says when each pulse is heard, whatever silence the encoder and the browser's decoder add |
