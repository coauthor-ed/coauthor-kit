# Comic look: showcase

Anchors for judging a comic slide against `CARD.md`. Pending owner approval (Q-106, 2026-11-16).

Reference slide: Flame-and-Seed L00-01-01 s01 (`blk-l00-01-01-s01`): an image with three focus rects, a think SAY, a shout SAY, then DiyaClaimsScene from beat 5.

Its `comic` hint (the full look; the engine default without it is shown in the Q-106 build shots):

```json
"comic": { "panels": [
  { "steps": ["the-first-night"], "span": 2, "tone": "night", "art": { "image": "focus:full" }, "sfx": [{ "en": "TAK TAK TAK", "at": "top" }] },
  { "steps": ["then-the-power"], "tone": "night", "art": { "image": "focus:then-the-power" }, "sfx": [{ "en": "SKRTCH!", "at": "bottom" }] },
  { "steps": ["kabir-your-eight", "say-kabir-think"], "tone": "night", "glow": true, "art": { "cast": "kabir/chin", "at": "center" } },
  { "steps": ["you-laugh-of", "say-kabir-why"], "span": 2, "tone": "sage", "burst": true, "art": { "cast": "kabir/count", "at": "right" } },
  { "steps": ["he-holds-a", "say-kabir-proud"], "tone": "gold", "art": { "cast": "kabir/matchstick", "at": "center" }, "sfx": [{ "en": "FWOOSH!", "at": "bottom" }] },
  { "steps": ["you-open-your"], "tone": "rose", "silence": true, "art": { "cast": "kabir/triumph", "at": "right" } }
] }
```

| State | What to see |
|---|---|
| wide, beat 1 | six panels drawn: the whole picture with TAK TAK TAK and its caption; five muted panels (crop, Kabir chin, count, matchstick, triumph), no words |
| wide, beat 5 | four panels lit with words; the think cloud over Kabir's cutout; the last two still muted |
| wide, beat 9 | the Lens theatre right; the shout bubble over speed lines, FWOOSH, the silent "..." bubble |
| 768x1024 | two columns, picture panels only, no scroll |
| Focus 390x844, beat 4 | one panel: caption box top left, the picture under it |
| Focus 390x844, simulation beat | the line at the Lens panel's top left, the scene under it |
| Focus 844x390, simulation beat | the scene left, the line in the side column |
