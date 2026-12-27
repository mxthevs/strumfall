# General rules

## Engineering

- Solve the stated requirement. Do not add options, layers, or extension points for needs
  nobody has documented.
- Extract an abstraction when at least two real uses need it, or when it isolates
  something already known to vary (such as chart formats).
- Before adding a dependency, state what it replaces, its size and license, and the cost of
  doing without it. Substantial ones need approval (gate G3).
- Keep each change focused on one purpose. Report unrelated problems; do not fix them
  silently.

## Code

- Name things with the terms in `docs/vision/glossary.md`. Add missing domain terms there.
- Name files and folders in `kebab-case`, unless another convention is expected there, such as `README.md`
  (ADR-0004).
- Put braces around every body that takes more than one line, also in arrow functions (ADR-0009). Run
  `pnpm run fix:style` instead of formatting by hand.
- Comments explain why, not what. Link the spec, ADR, or finding behind non-obvious
  behavior.
- Handle malformed user content as an expected case with a useful error. Never swallow
  errors.
- Never log user content: file names, paths, metadata, or chart data.
- Leave no dead code, commented-out code, or untracked TODOs.

## Language

- Write every artifact in English, whatever language the conversation uses.

## No speculation presented as fact

- Cite a source or link evidence for claims about formats, browser behavior, performance,
  or licenses. Otherwise label the claim a hypothesis or assumption.
- Do not write "fast", "supported", or "compatible" without evidence for it.
