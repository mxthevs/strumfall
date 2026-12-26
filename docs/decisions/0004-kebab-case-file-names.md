# ADR-0004: Name files in kebab-case

- **Status:** Accepted
- **Date proposed:** 2026-12-26
- **Decided:** 2026-12-26, accepted by the owner, who widened the exception to every expected convention
- **Supersedes / superseded by:** None

## Context

The owner asked for one file name casing, chosen together with the stack. It is cheap to set now and tedious to change later.

## Decision drivers

- Work happens on Windows, macOS, and Linux. By default, Windows and macOS treat `Song.ts` and `song.ts` as the same file, and Linux does
  not. A name with the wrong case can therefore work on one computer and fail on another.
- A tool should be able to check the rule.

## Considered options

### A. `kebab-case` everywhere

`tempo-map.ts`, `song-list.tsx`. No capitals, so names that differ only in case cannot occur. Documents and spikes already use it. File
names do not match the identifiers inside them.

### B. PascalCase for components and classes, camelCase for the rest

`SongList.tsx`, `tempoMap.ts`. Names match the code, and it is common in component-based projects. It needs a rule about which file
gets which style, and allows the case mistakes above.

### C. camelCase everywhere

One rule, but still with capitals.

## Decision

Name all files and folders in `kebab-case`. Test files add a suffix: `tempo-map.test.ts`. **Where another convention is expected, that
convention wins,** for example `README.md`, `SKILL.md`, GitHub templates, and the ID prefixes of findings and spikes.
Identifiers inside the code keep the usual TypeScript style.

## Rationale

It is the only option that removes the difference between operating systems, and it needs no renaming.

## Consequences

- **Positive:** one rule without cases to discuss.
- **Negative:** `song-list.tsx` exports `SongList`, so searching by identifier does not find the file name.
- **Revisit if:** a tool we depend on requires another style.

## Supporting evidence

A listing of the repository's files on 2026-12-26. No unverified assumption that needs a spike. Which tool checks the rule belongs to
ADR-0009, which is planned.

## References

The rule for daily work is in [general.md](../../.claude/rules/general.md).
