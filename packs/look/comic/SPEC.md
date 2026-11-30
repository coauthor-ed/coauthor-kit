# Comic look: reference

## 1. Engine

- `registry/looks.json` `comic`: modes `["story"]`, fonts app-fonts + story-fonts, Quill reactor and brand, gamification on, scene profile `kit/looks/quill.js` (no comic profile yet).
- Tokens: `src/ui/theme.css` block "Q-106 COMIC STORY LOOK TOKENS" (light and dark). `src/looks/comic/look.css` points app tokens at them (page, surface, text, border, bubble fill/ink/text, caption overlay).
- Panels: `src/core/comic/comicPanels.js` (pure). Drawing: `src/plugins/blocks/content-block/comicLook.js`.

## 2. Shape

- Panel: 3 px ink rim, offset print shadow, tone fill, halftone in one corner. Gutter 14 px.
- Caption box: square, gold fill, ink rule right and bottom, at the panel's top left.
- Bubble: paper, round, 2.5 px ink line, tail toward the speaker's art. Think: cloud with two puffs. Shout: heavier line, -1 deg tilt, burst behind the panel.
- Speaker tag: dark chip on the bubble's top edge, uppercase, name only. Screen readers hear "Kabir says".
- Lettering: Dela Gothic One, a bold line alone.

## 3. Type

Dela Gothic One for titles, lettering, SFX. Fredoka for bubble text. Manrope for captions and UI. All vendored, SIL OFL 1.1. Phone text 16 px and up.

## 4. Layout

- Wide (story mode): the whole page from beat 1, fitting the view; 4 columns (2 under 900 px); rows of up to three panels. Panels not reached: art in place under a veil (`--comic-ahead-veil`), no words. Words reveal beat by beat in their panel, over the art's top left. Lettering steps down to 90% to fit; only then may the page scroll. Under 600 px wide without Focus: one column, reached panels only.
- Simulation beats: the story theatre, window framed as the Lens panel; the beats' panels in the story column; earlier beats under "The story so far". Their panels also sit muted on the 4-column page before the scene starts.
- Focus portrait: one panel, words on top, art below; text scrolls inside the panel, never the page.
- Focus landscape (height up to 500): words column beside the art inside the panel.
- Focus simulation beat, upright phone: the line at the Lens panel's top left, between its head strip and the scene (caption box or bubble). Short landscape phone: the side column (caption overlay), since a row inside the window breaks the railed layout.

## 4a. Art defaults (no `comic` hint)

Focus rect crop, else the whole image (first picture panel), else the speaker's cutout or pose, else an unused part of the image (left, right, middle), else the nearest speaker's other pose. No crop (over 55% overlap) or cast picture twice on a page.

## 4b. What an author adds for the full look

1. `story/cast.json`: per character `cutouts` { name: transparent WebP }, e.g. kabir chin, count, matchstick, triumph, puzzled; ajji explain.
2. Prop cutouts (e.g. `media/cast/cut/prop-diya.webp`) for `art.props`.
3. Per story slide, a `comic` hint: one panel per moment, `art` (crop or cutout or props, all different), `tone`, `span`, `sfx` with `at`, `burst`, `glow`, `silence`. Example: SHOWCASE.md.

## 5. Motion

Panel springs in, bubble pops: transform and opacity only, then rest. None under reduced motion.

## 6. Contrast

All text pairs 4.5:1 and up in both themes (measured live, minimum 5.07); lettering 3:1 and up.
