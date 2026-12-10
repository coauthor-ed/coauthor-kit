# START REMOTE - authoring on a cloud / remote computer

Use this entry point when authoring inside a browser-based cloud agent with its own Linux VM (Gemini Tasks, ChatGPT Agent, Claude Cowork, etc.) and NO local CLI operator (`orchestrate.mjs`, `preview.mjs`).

This file does NOT duplicate authoring rules, schemas or stage briefs: it runs the exact same `START-HERE.md`, `AGENTS.md`, `briefs/` and `validators/`, paced for one continuous chat with a non-technical human.

## 0. VM pre-flight and guardrails

1. **Outbound internet required for full kit + validators:** Never click through GitHub in a separate cloud browser to read kit files. Clone `coauthor-kit` on the remote VM. If outbound network access is off, STOP immediately and tell the human:
   - In Gemini Tasks: open `Settings -> Task settings -> Network access for remote computer` and turn it ON (or attach `coauthor-kit.zip`).
2. **VM realities & one-time browser setup:** Assume Node 18+ (no Node 20-only syntax) and `/tmp` mounted `noexec` (put scripts/binaries under `$HOME` or the repo directory). Immediately after unzipping/cloning the kit, run:
   ```bash
   node tools/operator/setup-remote-browser.mjs
   ```
   This installs `playwright-core` into `$HOME/.coauthor-pw` (~2 seconds, reuses system `/usr/bin/chromium` with zero browser download) so full `check-scene.mjs`, `shoot.mjs` (Day + Night contact sheets), `sim-layout.mjs`, `motion-probe.mjs` and `3-look` visual self-inspection work natively on the VM.
3. **Source PDF & copyright (`docs/copyright-and-sourcing.md`):** Place the attached chapter PDF under `courses/<bundle>/source/`. Use it strictly for curriculum alignment: write original explanations, figures, simulations and questions. Never copy textbook text or artwork verbatim. Never include `source/` or any `.pdf` in a preview or publish archive.
4. **Operator-tool allowlist (narrow exception to `AGENTS.md` rule 0):** Remote runs MAY run:
   - `node tools/operator/setup-remote-browser.mjs` (one-time headless Chromium setup in `$HOME/.coauthor-pw`)
   - `node tools/operator/canvas-preview.mjs` (live browser preview via Canvas)
   - `node tools/operator/publish-bundle.mjs` (final publish ZIP, only after explicit human approval)
   - `node tools/operator/slide-shots.mjs` (when verifying slides)
   Never run `tools/operator/preview.mjs` (inbound localhost servers are unreachable from the human's browser).

## 1. Paced workflow (never one-shot the whole chapter)

Do NOT jump from a PDF straight to a 5-lesson dump in one turn. Follow these five checkpoints so the human steers early and quality stays high:

### Checkpoint 1 - Source scan (Stage 1a) + Interactive outline (Stage 1b)
1. Confirm `audience` (`school` default), `look` (`quill` default) and `subject` (`maths`, `physics`, `chemistry`, `biology`, `social-studies`, etc. -- write `subject` into `courses/<bundle>/bundle.json` so CoAuthor applies the right paper/theme, e.g. graph paper for `maths`).
2. Follow `briefs/stage1a-source-scan.md`: inspect PDF pages visually, write `courses/<bundle>/FIGURES.md`, and pass `node tools/staged-generation/figures-lint.mjs <bundle> --stage 1a`.
3. Follow `briefs/stage1b-outline.md` in **interactive mode**: present 3 course plan options (A/B/C) and short choices, then **STOP and wait for the human** before writing `OUTLINE.md` and `COURSE-BRIEF.md`.

### Checkpoint 2 - Anchor visual & pedagogy bar, build Lesson 1 ONLY + Early Live Preview
1. **Anchor to a live reference module BEFORE writing L01 (saves 3+ review rounds):** When network access is on, shallow-clone or inspect one published reference module in the same subject to match CoAuthor's visual craft and concrete-first voice:
   - Maths: `https://github.com/coauthor-ed/cbse-grade9-maths` (`linear-polynomials`)
   - Science: `https://github.com/coauthor-ed/cbse-grade9-science` (`sound`, `reproduction`, `energy-matter-life`)
2. Run Stage 2 (`briefs/stage2-lesson.md`) for `L01` only, passing `node tools/staged-generation/lesson-check.mjs <bundle> L01` (0 FAIL) and `node validators/mw-lint.mjs --bundle <bundle>` (for maths):
   - Keep mysteries/puzzles open on slide 1 (never spoil the resolution upfront).
   - **Concrete-first, bite-sized beats:** Open each `##` beat with one concrete example before naming the general rule; short conversational sentences; 1 micro-idea per beat; end each lesson with a bridge slide setting up the next lesson.
   - Use desktop split-screen (`"position": "right"`) on visual content blocks so prose and scene sit side by side.
   - Use the thinking layer (`poe-predict@1` with reasons/confidence, two-tier MCQ `reasons` + `probe`, inline asks, evidence/reasoning checks) where the outline calls for it.
   - `math-workspace@1` traps: use `"answer"` (never `"expected"`), plain LaTeX strings for `slots[].label` (never `{ "en": "..." }`), and coached `moves` choices at every step on `step-chain` items.
3. Run Stage 3 (`briefs/stage3-simulation.md` + `briefs/stage3/INDEX.md`) for every `L01` scene and mini-game:
   - **One shared visual kit across lessons AND mini-games:** Create a shared helper under `simulations/kit/` and use the exact same visual grammar, typography, palette and controls in BOTH lesson scenes and mini-games (never style mini-games as mismatched generic cards).
   - Every beat's text must visibly change or animate the scene (`enter(step)` on `SvgScene`, `draw(ctx, c)` on `SimScene` -- never dead `onStepChange()` or `render()` hooks; never pass `chip(...)` object to `head:`). For tall coordinate planes (`SimPlaneSvg`), pass `unitRatio: 'fill'` to `planeFrame(...)` so graphs use the full stage width.
   - Validate EVERY scene with full browser checks: `node tools/sim-test/check-scene.mjs <L01/Scene> --bundle <bundle>` (uses the headless Chromium enabled by `setup-remote-browser.mjs` -- do NOT skip `check-scene.mjs` or pass `--no-browser` unless `setup-remote-browser.mjs` itself failed).
   - Render and visually inspect Day + Night contact sheets (`node tools/sim-test/shoot.mjs <L01/Scene> --bundle <bundle>`, following `briefs/stage3-look.md`) to catch clipped labels, narrow graphs, blank scenes or mismatched aesthetics BEFORE showing Canvas preview to the human.
   - If the host platform supports image generation, only generate original images where an illustration genuinely beats an interactive simulation; compress images under ~150 KB each.
4. Run `node tools/polish-audit.mjs <bundle> L01` (fix all FAIL items).
5. Generate the live L01 Canvas preview:
   ```bash
   node tools/operator/canvas-preview.mjs --bundle <bundle> --lesson L01 --out preview-L01.html
   ```
6. Open `preview-L01.html` directly in the **Canvas side panel** (without streaming the HTML bytes through model text). If the host platform has no Canvas panel, run with `--zip-out <bundle>-L01.zip`, attach the `.zip`, and tell the human to drop it onto `https://coauthor-ed.github.io/coauthor/#/review`.
7. **STOP and ask the human to play L01** (clicking **Start Preview**), add slide notes with **+ Note**, and paste **Copy for AI** back into chat before you build `L02` onward.

### Checkpoint 3 - Revise L01, then build remaining lessons one by one
1. Apply every human note from L01 and re-verify L01.
2. Build each remaining lesson (`L02`, `L03`, ...) **one lesson at a time** through the exact same Stage 2 -> Stage 3 -> `3-look` -> `polish-audit` gates. Carry forward the exact tone, pacing and visual standard approved on L01.

### Checkpoint 4 - Stage 4 assembly + Full-Chapter Live Preview
1. Follow `briefs/stage4-module.md`: write `modules/*.json`, `glossary.json` and `manifest.json`.
2. Run full chapter checks and fix every FAIL:
   - `node validators/validate.mjs courses/<bundle>`
   - `node validators/flow-lint.mjs courses/<bundle>`
   - `node tools/glossary-lint.mjs courses/<bundle>`
   - `node validators/thinking-lint.mjs courses/<bundle>`
   - `node validators/prose-lint.mjs courses/<bundle>`
   - `node tools/polish-audit.mjs <bundle>`
3. If the human also requested `decision-problem@1` items or a practice bank (`--bank`), build and blind-verify them (`dp-dump.mjs`, `blind-solve.mjs`, `bank-lint.mjs`).
4. Generate the full-chapter Canvas preview and open it directly in Canvas:
   ```bash
   node tools/operator/canvas-preview.mjs --bundle <bundle> --out preview-full.html
   ```
5. Loop on any review notes the human copies from the preview bar until they explicitly approve the course.

### Checkpoint 5 - Zero-CLI Publish Package (only after explicit human approval)
1. Never mark files `human-approved` until the human explicitly approves the reviewed chapter in chat.
2. Once approved, build the clean publish-ready package (passing `--subject` if not already set in `bundle.json`):
   ```bash
   node tools/operator/publish-bundle.mjs --bundle <bundle> --approve --out-zip <bundle>-publish.zip
   ```
   This validates the bundle, strips all source PDFs and authoring notes, marks runtime files `human-approved`, regenerates `manifest.json`, and includes CORS `_headers` + an auto-detecting CoAuthor `index.html` landing page (working **Open in CoAuthor** and **Try a sample** links on any HTTPS host).
3. Attach `<bundle>-publish.zip` in chat and give the human the two zero-CLI hosting options:
   - **Fastest (10 seconds, zero unzip):** Drag `<bundle>-publish.zip` directly onto `https://app.netlify.com/drop` for a live landing page with working **Try a Sample** and **Add to CoAuthor** buttons (sign in to a free Netlify account to keep the link permanently).
   - **Permanent free hosting (GitHub Pages):** Create a public repo on `github.com`, upload the unzipped files in the browser (`Add file -> Upload files`), and enable `Settings -> Pages -> Deploy from a branch -> main / (root)`.

---

## 2. Starter prompt for human volunteers (copy and paste)

Before pasting: in Gemini Tasks, turn ON **Settings -> Task settings -> Network access for remote computer**, and attach your chapter PDF.

```text
Please create an interactive e-learning chapter for the CoAuthor platform using the kit at https://github.com/coauthor-ed/coauthor-kit.

1. Clone https://github.com/coauthor-ed/coauthor-kit directly on your remote computer (do not browse GitHub in the cloud browser).
2. Read and follow START-REMOTE.md (and the stage briefs it links to).
3. Use my attached PDF strictly for curriculum alignment -- write original explanations, simulations and questions, and never copy textbook text or artwork.
4. Audience: school, Look: quill.
5. Start with Checkpoint 1 (Stage 1a source scan + interactive Stage 1b outline) and wait for me to pick the course plan before building Lesson 1.
```
