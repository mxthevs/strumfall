# Project vision

## What we are building

A rhythm game in the Guitar Hero and Rock Band tradition that runs in a desktop browser and
plays the charts people already have. The player points it at their files, it builds a local
setlist, and they play on a visually rich note highway. Nothing they import leaves their
machine.

"Strumfall" is a working title. [AGENTS.md](../../AGENTS.md#project) says how to write it in
prose and in code.

## Why it exists

Many player-made charts exist for several games, each with its own conventions. We want one
place to play them that needs no native installation, respects the player's privacy, and does
not trade away visual quality or timing accuracy because it runs in a browser.

Whether a browser can deliver that timing and visual quality is the project's central
technical risk. The [roadmap](../development/roadmap.md) tests it before building a product.

## Intended users

- Players who already have a chart library for Clone Hero, YARG, Frets on Fire, FoFiX, or
  similar games.
- Players who want to play their own charts without installing a native game.
- Chart authors who want a quick way to try their work (secondary; no authoring tools).

## Main capabilities

- Import files, song folders, or whole directory trees, and index them into a setlist.
- Interpret charts from several formats with their intended meaning.
- Play in tight sync, with latency calibration.
- Render an attractive highway with shaders, lighting, particles, and themes.
- Remember the library and preferences locally.

Identified requirements are in [requirements.md](requirements.md).

## Product boundaries

The project is a player, not a content source. It never supplies music or charts, and it has
no backend. See [scope.md](scope.md).

## Long-term direction

Broaden chart, instrument, and input support, make visuals customizable, and scale to large
libraries, while keeping the local-first promise intact. Order and extent depend on
research and playtesting.
