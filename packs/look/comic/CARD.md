# Comic look: the card

Briefs quote this card. Holds on top of `docs/look-base.md`. Reference: `SPEC.md`; anchors: `SHOWCASE.md`.

Comic draws a story course as a comic book: ink-rimmed panels with print shadows, halftone tone, the narrator in caption boxes, the cast in speech bubbles. Story mode only. Owner decisions D44, D46.

Keys: manifest or `bundle.json` `"look": "comic"`; the course has a story cast (`story/cast.json`). Nothing else is required: panels are derived from the slide data.

1. Write the story as for any story course. Every cast line gets a SAY marker (`<!-- SAY kabir -->`); the narrator's text has none. The engine puts a SAY in a bubble near its speaker and narration in a caption box at the panel's top left.
2. One beat, one thought. A beat is one panel's words in Focus: keep it under 50 words; split longer beats.
3. Give each picture slide `reveal.focus` rects for its key beats: each rect becomes a panel crop. No rects: the first panel shows the whole picture.
4. Cutouts make SAY panels: add `cutouts` to `cast.json` (transparent WebP, about 560 px). Without them the pose portrait is used.
5. `shout` only for a real shout (`<!-- SAY kabir shout -->`), at most one per slide.
6. A key line alone in bold becomes lettering: use it once per slide at most.
7. The `comic` field on a block is polish, not structure: add it to fix a panel grouping, pick art (a cutout per panel, never the same picture twice), set a tone, add a sound word, speed lines (`burst`), `glow`, or a `silence` bubble. The engine default is decent; hint the slides a learner sees first.
8. Sound words (`sfx`) are decoration and hidden from screen readers: never carry a fact in one. Up to 3 per panel, short, uppercase.
9. Simulations stay as they are: the scene is the Lens panel; scenes are not restyled per look.
10. Colours are tokens only (`--comic-*` in `src/ui/theme.css`); bubbles stay paper in the dark theme.

Thinking components (Q-135a, Q-135c): use the shared stake chip, jar, compass, route map, tool belt, teach-Quill, world lever, break-it card, predict-grid (table/showdown), evidence-board (case/council), skill stamps and museum shelf as built; tokens only, no verdict colours, no XP. See docs/thinking-layer.md.
