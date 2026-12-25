# Prototypes

Disposable technical spikes. Each one answers a specific question. They begin in Phase 3,
or earlier if a research question needs a small experiment.

## Rules

- One directory per spike: `prototypes/SPK-NNN-short-slug/`, with a `README.md` report.
- Write the hypothesis and success criteria before the code.
- Keep spikes isolated. They do not import from each other or from `src/`, and `src/` never
  imports from here.
- Spike-only dependencies stay in the spike's directory. The licensing rules still apply.
- Use synthetic content only.
- Code is disposable. Reusing it in production needs an explicit owner decision and the normal
  quality bar.
- Keep the report after the code is no longer useful. Negative results count.

## Report template

```markdown
# SPK-NNN: Title

- **Status:** Planned, Running, or Complete
- **Questions:** RQ-NNN
- **Informs:** ADR-NNNN

## Hypothesis
A falsifiable statement and the measurable result that would confirm or refute it.

## Environment
Hardware, operating system, browser and version, display, and tool versions.

## Implementation
What was built, and what was simplified.

## Test procedure
Steps and commands that let someone else repeat it.

## Results
Actual output and measurements, including failures.

## Limitations
What the results do not show.

## Conclusion
Confirmed, refuted, or inconclusive, and why.

## Follow-up work
New questions, ADR updates, and whether to keep the code.
```

## Index

| ID | Title | Questions | Conclusion |
| --- | --- | --- | --- |
| None yet | | | |
