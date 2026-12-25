# Contributing

The project is in its foundation phase, led by one owner working with AI agents. Outside code
contributions cannot be accepted until a [project license](docs/licensing/policy.md) is
selected. Issues and suggestions are welcome.

## Before you start

1. Check the current phase in [milestones.md](docs/development/milestones.md).
2. Follow the [workflow](docs/development/workflow.md). Meaningful features need an approved
   specification; trivial changes do not.
3. Read the engineering standards and approval gates in [AGENTS.md](AGENTS.md). They apply to
   people as well as agents.

## Essential rules

- Write all artifacts in English.
- Never commit or attach real songs, charts, or audio, including in issues. Describe the
  problem, or reproduce it with a
  [synthetic fixture](docs/testing/test-fixtures.md).
- Do not submit code copied or translated from another project without the
  [licensing review](docs/licensing/policy.md).
- Report test results as they happened, including what you did not run.

## Checks

With Node.js installed, run:

```bash
node scripts/check-docs.mjs
```

More checks will arrive with the stack. See the
[automation plan](docs/development/automation.md).
