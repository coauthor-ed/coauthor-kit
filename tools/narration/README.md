# Narration tools (kit copy)

Runs from the course repo root; no engine repo needed. Synced by hand from
the engine's tools/narration. vendor/ is the ONE vendored copy of the engine
files for the whole kit (splitSteps, mathMask, castData, narrationModel, marked), hand-synced; only
import paths and non-ASCII glyphs differ. Re-copy them when the engine changes.

Setup once: `pip install edge-tts imageio-ffmpeg` (or `node tools/operator/doctor.mjs --narration --install`).

    python3 tools/narration/build-narration.py courses/<Bundle> lessons/les-01.json [--force] [--only blockId] [--voice NAME] [--rate=-2%] [--pitch=-2Hz]
    node tools/narration/check-narration.mjs courses/<Bundle> lessons/les-01.json [--verbose]
    node tools/narration/beats.mjs courses/<Bundle> lessons/les-01.json

Output: <bundle>/narration/<lessonId>.narration.json + <lessonId>/<block>-<beat>.mp3.
check-narration exit 0 = fresh, 1 = stale/missing. lexicon.default.json = TTS respellings.
listen-server.py = local audio preview server (dev only). Full spec: docs/narration.md.

Cloned voices (qwen-clone, local GPU/CPU): `bash tools/narration/setup-qwen.sh`, then
`build-narration.py ... --voices lecturer` or `--voice quill`. Engine notes: docs/narration.md sec 1a.
