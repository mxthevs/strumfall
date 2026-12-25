# Licensing rules

The full process is in `docs/licensing/policy.md`.

- Do not copy, port, or closely translate third-party code without completing the review and
  getting owner approval (gates G4 and G9). This includes snippets from websites and code
  reproduced from memory.
- Before relying on a project's license, read the license file at the exact version you
  would use, not a badge or a summary. Check for per-file and per-asset exceptions.
- When a third-party project informs an implementation, cite the repository, commit, and
  file in the related finding, and implement from the described behavior.
- Before adding a dependency, check its license and its transitive dependencies' licenses.
  Stop if one is missing, unclear, or not yet assessed.
- Record every adopted component in `docs/licensing/third-party-notices.md` in the same
  change that introduces it.
- Fonts, shaders, textures, models, and sounds are third-party works too.
- Never commit commercial or community-made songs, charts, or audio.
- Do not state that the project's licensing is legally validated.
