# SPK-016: Interface mockups

- **Status:** Completed (2026-12-25)
- **Last result:** 2026-12-25
- **Code:** [at the tag `spikes-final`](https://github.com/mxthevs/strumfall/tree/spikes-final/prototypes/SPK-016-interface-mockups). The commands below work only there
- **Questions:** RQ-043
- **Informs:** The specifications of the HUD and menus

## Hypothesis

Comparing several still options with the same content lets the owner rule out weak directions before any interface is built. It is
confirmed if the owner can pick two options of each kind for moving prototypes, or say what is missing.

## Environment

Edge and Firefox on the owner's Windows PC, without a visible window. Pictures were taken in Edge at 1280×720, one of them at 2560×1440.

## Implementation

`draw.js` draws everything in code on a canvas. `index.html` shows the options side by side and one of them large, with switches for the
note style, the moment in the song, and three kinds of color vision. No artwork, font, or library was added: the text uses fonts that
are already on the computer, so it looks different on each system. The songs and scores are made up.

| Option | Playing | Main menu and song list |
| --- | --- | --- |
| A | **Amp rig:** multiplier on an amplifier to the left, rock meter to the right, star power as six valves | **Big type:** large slanted words over stage lights |
| B | **On the neck:** rock meter and star power along the edges, multiplier at the base | **Backstage:** flight cases, and a paper setlist taped to the floor |
| C | **Stage show:** spotlights are star power, the crowd is the rock meter, and screens show the numbers | **Neck menu:** the entries arrive on the highway |

## Test procedure

Open the mockups at `http://localhost:4181`:

```bash
node prototypes/SPK-016-interface-mockups/serve.mjs
```

Save pictures of every option from Edge: add `--shots <folder>`.

## Results

- All options draw in Edge, and one of each kind was checked in Firefox. The page does not scroll sideways at 400, 720, or 1440 pixels.
- **With simulated deuteranopia, green and red notes look almost the same,** and so do the ends of the rock meter. Position and labels still tell them apart. NFR-403
  therefore needs another set of colors or marks on the notes, whichever option wins.
- **With star power on, every note turns the same blue,** as in the original games, so only the position tells them apart.

The owner chose on 2026-12-25: **B, on the neck,** for playing, with changes, and **A, big type,** for the main menu and the song list. The changes are in
[SPK-017](../SPK-017-moving-interface/README.md).

## Limitations

- Still pictures say nothing about readability in motion, frame time, or effort to build.
- The highway is a drawing, not the renderer from SPK-006.
- Safari was not tested, and color vision was only simulated, with published matrices
  ([Machado, Oliveira, and Fernandes, 2009](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html), accessed 2026-12-25).

## Conclusion

Confirmed: the owner chose one option of each kind and named what to change.

## Follow-up work

[SPK-017](../SPK-017-moving-interface/README.md) builds the moving prototypes. Still to do: choose the typefaces, which need a license review (G4).
