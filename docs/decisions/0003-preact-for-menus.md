# ADR-0003: Build menus and settings with Preact

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner, for menus and settings
- **Supersedes / superseded by:** None

## Context

Around the highway, the game needs ordinary screens: main menu, song list, import progress and problems, control assignment,
calibration, settings, and pause. The owner chose their look from prototypes ([visual direction](../vision/visual-direction.md)). This
decision covers how those screens are built, not the highway or the HUD.

## Decision drivers

- NFR-509: every screen feels like a game.
- FR-027: menus work with a guitar or controller.
- FR-021, FR-022, FR-023: import reports, search and filters, and control assignment are screens with much changing state.
- NFR-201: no cost during play.
- NFR-605: game logic stays independent of the interface.

## Considered options

Measurements are from [SPK-010](../../prototypes/SPK-010-ui-and-build/README.md). **Speed does not separate the options:** all drew the
visible rows of a 5,000 song list in about 1 ms. **Size barely does:** 0.4 to 67.5 KB compressed, loaded once, beside about 141 KB
for Three.js with its effects and the measuring code.

### A. No framework

Nothing to ship or update, and full control. The chosen menus were prototyped this way
([SPK-017](../../prototypes/SPK-017-moving-interface/README.md)), so it is proven for two screens. Each screen must update the page by hand
whenever something changes, and that code grows with settings, dialogs, and import reports.

### B. Preact

Screens are described from their state, in standard TypeScript. It has no dependencies and adds 8.4 KB. In the spike, its Signals
add-on hid a change made elsewhere, which caused a real bug.

### C. Svelte

Short code, and as quick. It uses its own file format, and checking that format with TypeScript 7 needs a package that Svelte's own tool
calls experimental.

### D. React

The most widely documented, with the same way of writing components as Preact. It is the largest, with no measured benefit here.

## Decision

Use Preact for screens outside play, with these limits:

- The highway, the HUD, game rules, audio, and input never import it.
- Signals are not used. Adding them needs a reason and an update of this decision.
- Long lists draw only their visible rows.
- Moving between items with a guitar or controller is our own code, because no option provides it.

## Rationale

The choice is really between A and B. B wins on maintainability: the screens still to be built have far more changing state than the two
prototyped. The advantage is a **judgment**, not a measurement. Because nothing else imports Preact, a wrong choice costs the screens
only.

## Consequences

- **Positive:** less hand-written updating; screens can be tested from their state.
- **Negative:** a dependency shipped to players, and two ways of drawing: Preact for menus, canvas or 3D for play.
- **Revisit if:** animated menus fight against the framework, or guitar navigation needs constant workarounds.

## Supporting evidence

[RES-010](../research/findings/RES-010-application-stack.md), SPK-010, and SPK-017.

[SPK-025](../../prototypes/SPK-025-tool-skeleton/README.md): it runs under the strict security policy in Edge, Firefox, and Safari. A simulated controller alone reaches and chooses every song, and the owner found the list
responsive with the real guitar in Edge and Firefox.

**Unverified:** larger screens.

## References

License: MIT. Shipped to players, so it needs an entry in [third-party notices](../licensing/third-party-notices.md) when it is installed.
