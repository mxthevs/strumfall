# Principles

These explain the reasoning behind the operational rules in [AGENTS.md](../../AGENTS.md).

## Product principles

1. **The player's content belongs to the player.** It is processed locally and never
   transmitted. If a feature needs the network, the feature loses.
2. **We build a player, not a catalog.** We never supply songs or charts.
3. **Timing comes first.** A beautiful game that feels out of sync is a broken rhythm game.
4. **Visual quality is a requirement.** It is designed in from the rendering research onward,
   not added at the end.
5. **Respect the chart.** Play a chart as its author intended. When we cannot, say so
   instead of guessing silently.

## Engineering principles

1. **Evidence over preference.** Requirements, sources, and experiments justify choices.
2. **Retire the largest risk first.** Test what could sink the project before polishing what
   could not.
3. **Clear boundaries.** Domains stay independently understandable and testable.
4. **Simplicity until proven insufficient.** Every abstraction and dependency has to earn
   its place.
5. **Original by default.** Learn from existing projects, credit them, and reuse their code
   only after a deliberate review.
6. **Honest reporting.** An unverified claim costs more than an admitted gap.
7. **Useful documentation only.** A document exists because someone will act on it.
8. **Human judgment at the points that matter.** The owner decides direction and judges the
   feel of the game. Agents handle the reversible work between those points.
