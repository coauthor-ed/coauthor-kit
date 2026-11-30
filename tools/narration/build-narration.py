#!/usr/bin/env python3
"""Build narration audio + sidecar (coauthor-narration@1) for one lesson.

Beats and speakable text come from beats.mjs, which imports the engine's own
splitSteps() (vendor/splitSteps.js), so beats match the reader's.
TTS approach follows epid_video_prototype5/coauthor-lesson-recipe/
coauthor_video_lessons.py: edge-tts WordBoundary events + ffmpeg loudnorm.

  build-narration.py <bundleDir> <lessonFile>... [--all | --narrated] [--out DIR] [--voice V]
                     [--rate -2%] [--pitch -2Hz] [--voices id,id] [--force] [--only blockId]
                     [--voices-file F] [--device auto|cuda|cpu] [--dtype float32|bfloat16|float16] [--try VOICE]

Engines: edge-tts (default, network) or qwen-clone (local Qwen3-TTS voice clone, GPU or CPU; see
qwen_clone.py and docs/narration.md "Engines"). A voice is qwen-clone when its script entry or its entry in
the LOCAL voices file (--voices-file, env NARRATION_VOICES, else ~/.config/coauthor/voices.local.json) says
"engine": "qwen-clone". The reference clip and its transcript live only in that local file, never in a repo.

Voices (Q-43): a script `voices: [{id, label, name, rate, pitch}]` (first = default)
builds every beat in each voice. The default voice keeps the segment's top-level
audio/words/cues (a one-voice sidecar shape, so older engines play it); the others go
to segment.voices[id] with audio under <lessonId>/<id>/. --voices builds only those ids.
<out>/lexicon.<id>.json adds respellings for one voice only.

If <out>/<lessonId>.script.json exists (coauthor-narration-script@1) its teacher-voice
`say` text is spoken instead of the slide text, `[[cue-id]]` marks become cue entries,
and its `voice` {name, rate, pitch} is used (CLI flags override). A lexicon
(tools/narration/lexicon.default.json, then <out>/lexicon.json) respells words for the
TTS input only: captions, word offsets and cues keep the original text.
"""
import argparse, asyncio, hashlib, json, os, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
FORMAT = "coauthor-narration@1"
DEFAULT_VOICE = {"name": "en-US-AndrewMultilingualNeural", "rate": "-2%", "pitch": "-2Hz"}  # showcase settings


def ffmpeg_exe() -> str:
    exe = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if exe:
        return exe
    try:  # fallback: static binary shipped by the imageio-ffmpeg pip package
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit("ffmpeg not found (install it, set FFMPEG=, or pip install imageio-ffmpeg)")


def duration_ms(ff: str, path: Path) -> int:
    err = subprocess.run([ff, "-hide_banner", "-i", str(path)], capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", err)
    return round((int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])) * 1000) if m else 0


def load_beats(bundle: str, lesson: str, narr: str) -> dict:
    r = subprocess.run(["node", str(HERE / "beats.mjs"), bundle, lesson, f"--narr={narr}"], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"beats.mjs failed:\n{r.stderr}")
    return json.loads(r.stdout)


async def synth(edge_tts, text: str, voice: str, rate: str, pitch: str = "+0Hz", tries: int = 6, waits=(2, 4, 8, 16, 32)):
    """Returns (mp3 bytes, [(text, start_s, end_s)]) from WordBoundary events."""
    for attempt in range(1, tries + 1):
        try:
            com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
            audio, words = bytearray(), []
            async for ch in com.stream():
                if ch["type"] == "audio":
                    audio.extend(ch["data"])
                elif ch["type"] == "WordBoundary":
                    s = ch["offset"] / 1e7
                    words.append((ch["text"], s, s + ch["duration"] / 1e7))
            if not audio or not words:
                raise RuntimeError("no audio or word timings returned")
            return bytes(audio), words
        except Exception as e:
            if attempt == tries:
                raise
            print(f"  retry {attempt}: {e}", file=sys.stderr)
            await asyncio.sleep(waits[min(attempt, len(waits)) - 1])  # transient (NoAudioReceived etc.): 2,4,8,16,32 s


def align(text: str, words):
    """[start_ms, end_ms, charOffset] per word; charOffset indexes `text`."""
    out, cur = [], 0
    for w, s, e in words:
        i = text.find(w, cur)
        if i < 0:  # service normalised the token; keep time, reuse cursor
            i = cur
        else:
            cur = i + len(w)
        out.append([round(s * 1000), round(e * 1000), i])
    return out


LEX_WORD = re.compile(r"\S+")
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def num_words(n: int) -> str:
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("-" + ONES[n % 10] if n % 10 else "")
    if n < 1000: return ONES[n // 100] + " hundred" + (" and " + num_words(n % 100) if n % 100 else "")
    if n < 1000000: return num_words(n // 1000) + " thousand" + (" " + num_words(n % 1000) if n % 1000 else "")
    return str(n)


def spell_number(tok: str) -> str:
    """'1,250' / '35' / '3.5' / '1961' / '30%' / '30-40' -> words. Years 1100-2099 read as pairs."""
    def one(m):
        raw = m.group(0).replace(",", "")
        if "." in raw:
            a, b = raw.split(".", 1)
            return num_words(int(a or 0)) + " point " + " ".join(ONES[int(d)] for d in b)
        n = int(raw)
        if 1100 <= n <= 2099 and n % 100 and len(raw) == 4:
            return num_words(n // 100) + " " + (("oh " + ONES[n % 100]) if n % 100 < 10 else num_words(n % 100))
        return num_words(n)
    t = re.sub(r"(?<=\d)\s*[-\u2013]\s*(?=\d)", " to ", tok)
    t = re.sub(r"\d[\d,]*(?:\.\d+)?", one, t)
    return t.replace("%", " percent")


# Unit abbreviations that are only units after a number. Elsewhere they are symbols: "m g" (weight) is
# mass times gravity, so it must not become "m grams" / "m milligrams".
UNIT_NEEDS_NUMBER = {"g": "gee", "mg": "m gee"}


def load_lexicon(*paths) -> dict:
    lex = {}
    for p in paths:
        if p and Path(p).exists():
            lex.update({k.lower(): v for k, v in json.loads(Path(p).read_text()).items() if not k.startswith("_")})
    return lex


def tts_prepare(text: str, lex: dict):
    """Respell `text` for the TTS only. Returns (tts_text, spans); spans[i] =
    (tts_start, tts_end, orig_start) for each whitespace word of `text`, so word timings
    from the service can be mapped back onto the ORIGINAL words (captions never change)."""
    out, spans, pos = [], [], 0
    prev_num = False  # was the previous word a number? ("5 g" = grams, but "m g" = mass times gravity)
    for m in LEX_WORD.finditer(text):
        w = m.group(0)
        lead = re.match(r"^[^\w%]*", w).group(0)
        tail = re.search(r"[^\w%]*$", w).group(0)
        core = w[len(lead):len(w) - len(tail)] if len(lead) + len(tail) < len(w) else w
        rep = lex.get(core.lower())
        if core.lower() in UNIT_NEEDS_NUMBER and not prev_num:
            rep = UNIT_NEEDS_NUMBER[core.lower()]
        prev_num = bool(re.search(r"\d", core)) or core.lower() in ONES
        if rep is None and w.lower().rstrip(",;:!?") in lex:  # keys with their own dots: "e.g."
            key = w.lower().rstrip(",;:!?"); rep = lex[key]; lead, tail = "", w[len(key):]
        if rep is None and re.search(r"\d", core):
            rep = spell_number(core)
        new = (lead + rep + tail) if rep is not None else w
        start = sum(len(x) + 1 for x in out)
        out.append(new)
        spans.append((start, start + len(new), m.start()))
    return " ".join(out), spans


def align_orig(tts_text: str, spans, words):
    """Service word timings (over tts_text) -> [start_ms, end_ms, origCharOffset] per ORIGINAL word.
    Several service words inside one original word (a multi-word respelling) merge to one entry."""
    cur, hits = 0, {}
    for w, s, e in words:
        i = tts_text.find(w, cur)
        if i < 0: i = cur
        else: cur = i + len(w)
        k = next((j for j, sp in enumerate(spans) if sp[0] <= i < sp[1] + 1), len(spans) - 1)
        a, b = hits.get(k, (s, e))
        hits[k] = (min(a, s), max(b, e))
    return [[round(a * 1000), round(b * 1000), spans[k][2]] for k, (a, b) in sorted(hits.items())]


def master(ff: str, raw: Path, dst: Path, extra: str = ""):
    # mono, 48 kbps, loudness-normalised (I=-16 LUFS, TP=-1.5); written to a temp name, then renamed (no torn mp3)
    tmp = dst.with_name(dst.stem + ".part" + dst.suffix)
    subprocess.run([ff, "-y", "-hide_banner", "-loglevel", "error", "-i", str(raw),
                    "-af", (extra + "," if extra else "") + "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9",
                    "-ac", "1", "-ar", "24000", "-b:a", "48k", str(tmp)], check=True)
    os.replace(tmp, dst)


def save_sidecar(side_path: Path, lid: str, voice: str, segs: list, voices: list = None):
    """Atomic write (temp file + rename) so a crash never leaves a torn or lost sidecar."""
    side = {"format": FORMAT, "lessonId": lid, "voice": voice}
    if voices and len(voices) > 1:  # Q-43: the learner's picker; first = default (top-level segment fields)
        side["voices"] = [{k: v[k] for k in ("id", "label", "name", "rate", "pitch") if v.get(k)} for v in voices]
    side.update({"generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "segments": segs})
    tmp = side_path.with_name(side_path.name + ".tmp")
    tmp.write_text(json.dumps(side, ensure_ascii=False, indent=1))
    os.replace(tmp, side_path)


VOICE_KEYS = ("audio", "durationMs", "voice", "rate", "pitch", "ttsHash", "words", "cues", "engine", "qa")
CLONE_KEYS = ("engine", "seed", "speed", "post", "hardTerms")  # optional, non-personal qwen-clone settings in a script voice


def script_voices(data: dict, a) -> list:
    """[{id, label, name, rate, pitch}], first = default. A script `voices` list (Q-43), else its single
    `voice` (or the CLI / showcase default) as one voice with id "default"."""
    vs = data.get("voices")
    if vs:
        if a.voice or a.rate or a.pitch:
            print("note: the script lists voices; --voice/--rate/--pitch are ignored", file=sys.stderr)
        out, seen = [], set()
        for i, v in enumerate(vs):
            if v.get("engine") == "qwen-clone" and not v.get("name"):
                v = {**v, "name": v.get("id")}
            if not v.get("id") or not v.get("name") or not re.fullmatch(r"[A-Za-z0-9_-]+", v["id"]) or v["id"] in seen:
                sys.exit(f"script voices[{i}] needs a unique id ([A-Za-z0-9_-]) and a name")
            seen.add(v["id"])
            out.append({"id": v["id"], "label": v.get("label") or v["id"], "name": v["name"],
                        "rate": v.get("rate") or DEFAULT_VOICE["rate"], "pitch": v.get("pitch") or DEFAULT_VOICE["pitch"],
                        **{k: v[k] for k in CLONE_KEYS + ("ref", "refText", "refTextFile") if k in v}})
        return out
    sv = data.get("voice") or {}
    one = {"id": "default", "label": "", "name": a.voice or sv.get("name") or DEFAULT_VOICE["name"],
           "rate": a.rate or sv.get("rate") or DEFAULT_VOICE["rate"], "pitch": a.pitch or sv.get("pitch") or DEFAULT_VOICE["pitch"]}
    if not a.voice or a.voice == sv.get("name"):
        one.update({k: sv[k] for k in CLONE_KEYS + ("ref", "refText", "refTextFile") if k in sv})
    return [one]


SKIPPED = []  # beats with no usable audio this run (qwen-clone NaN / silence after every retry)


def lesson_files(bundle: Path, lessons: list, every: bool, narrated: bool, out_arg) -> list:
    """Lesson files to build: the ones named, or all of <bundle>/lessons/*.json (--all / --narrated).
    --narrated keeps only lessons with a narrationRef or a <narration dir>/<lessonId>.script.json."""
    files = list(lessons)
    if every or narrated:
        files += sorted(str(p.relative_to(bundle)) for p in (bundle / "lessons").glob("*.json") if str(p.relative_to(bundle)) not in files)
    if narrated:
        out = Path(out_arg or bundle / "narration")
        keep = []
        for f in files:
            try:
                d = json.loads((bundle / f).read_text())
            except Exception:
                continue
            lid = d.get("lessonId") or d.get("id")
            if d.get("narrationRef") or (lid and (out / f"{lid}.script.json").exists()):
                keep.append(f)
        files = keep
    return files


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("bundle", nargs="?"); ap.add_argument("lesson", nargs="*", help="lesson file(s), relative to the bundle")
    ap.add_argument("--all", action="store_true", help="every lessons/*.json of the bundle")
    ap.add_argument("--narrated", action="store_true", help="every lesson of the bundle with a narrationRef or a script")
    ap.add_argument("--out", help="narration dir (default <bundle>/narration)")
    ap.add_argument("--voice", help="one-voice scripts: default the script's voice, else en-US-AndrewMultilingualNeural")
    ap.add_argument("--rate", help="one-voice scripts: default the script's, else -2%%")
    ap.add_argument("--pitch", help="one-voice scripts: default the script's, else -2Hz")
    ap.add_argument("--voices", help="comma list of script voice ids to build (default: all); the others are kept as they are")
    ap.add_argument("--dry", action="store_true", help="list beats, voice and respelled TTS text; synthesise and write nothing")
    ap.add_argument("--force", action="store_true", help="resynthesise unchanged beats too (of the voices being built)")
    ap.add_argument("--only", help="only blocks whose id contains this text (comma list: any of them)")
    g = ap.add_argument_group("qwen-clone engine (local voice clone)")
    g.add_argument("--voices-file", help="LOCAL voices file with ref/refText (default env NARRATION_VOICES, else ~/.config/coauthor/voices.local.json)")
    g.add_argument("--device", default="auto", choices=["auto", "cuda", "cpu"])
    g.add_argument("--dtype", default="float32", choices=["float32", "bfloat16", "float16"], help="float32 (default; about 5 GB GPU memory, fits a 6 GB card); bfloat16 = the checkpoint's own precision, about 1.7 GB less, fallback if float32 runs out of memory; float16 can give NaN on GTX 16xx")
    g.add_argument("--model", help="Qwen3-TTS Base repo id or local dir (default Qwen/Qwen3-TTS-12Hz-0.6B-Base, pinned revision)")
    g.add_argument("--threads", type=int, help="CPU threads for torch / ASR (default: torch's choice)")
    g.add_argument("--batch", type=int, default=1, help="sentences per generate call on first try (GPU speed-up; 1 = lowest memory)")
    g.add_argument("--asr", default="cpu", choices=["cpu", "cuda", "off"], help="quality-gate ASR device (default cpu, int8)")
    g.add_argument("--max-wer", type=float, default=0.1, help="gate: a sentence fails above this WER (and 2+ word errors)")
    g.add_argument("--retries", type=int, default=3, help="gate: re-seed a failed sentence up to N times (seed+1..seed+N)")
    g.add_argument("--seed-offset", type=int, default=0, help="with --force --only BLOCK: re-roll those beats with seed+N (keeps their ttsHash, so later runs skip them)")
    g.add_argument("--hard-terms", help="comma list of words the gate requires to be heard (adds to the voice's hardTerms)")
    g.add_argument("--log-dir", help="per-sentence gate log (default ~/.cache/coauthor-narration/logs; never in the repo)")
    g.add_argument("--try", dest="try_voice", metavar="VOICE", help="check a local voice: ASR of its reference vs refText, then one test sentence")
    g.add_argument("--try-text", default="Hello. This is a short test of the narration voice, with word timings and a quality check.")
    g.add_argument("--try-out", default="/tmp/narration-try.mp3")
    g.add_argument("--prefetch", action="store_true", help="download the qwen-clone models once (Qwen, aligner, whisper) and exit")
    a = ap.parse_args()

    ff = ffmpeg_exe()
    sys.dont_write_bytecode = True  # no __pycache__ inside course repos
    try:
        import qwen_clone as qc_mod  # stdlib-only at import; torch etc. load on first qwen-clone synthesis
    except ImportError:
        qc_mod = None
    voices_file = a.voices_file or (qc_mod.default_voices_file() if qc_mod else None)
    local = qc_mod.load_local_voices(voices_file) if qc_mod else {}
    engine_box = {}

    def engine():
        if "e" not in engine_box:
            log_dir = Path(a.log_dir or Path.home() / ".cache" / "coauthor-narration" / "logs").expanduser()
            engine_box["e"] = qc_mod.QwenClone(ff, device=a.device, dtype=a.dtype, model=a.model, threads=a.threads, asr=a.asr,
                                               max_wer=a.max_wer, retries=a.retries, batch=a.batch, spell_number=spell_number,
                                               log_path=log_dir / time.strftime("narration-%Y%m%d-%H%M%S.jsonl"))
        return engine_box["e"]

    if a.prefetch:
        engine().prefetch(); return
    if a.try_voice:
        spec = qc_mod.resolve_spec(a.try_voice, {"engine": "qwen-clone"}, local, voices_file)
        if a.hard_terms: spec["hardTerms"] = list(spec.get("hardTerms") or []) + [x.strip() for x in a.hard_terms.split(",")]
        engine().try_voice(spec, a.try_text, a.try_out, master); return
    if not a.bundle:
        ap.error("give a bundle dir and lesson file(s), or --try / --prefetch")
    bundle = Path(a.bundle)
    files = lesson_files(bundle, a.lesson, a.all, a.narrated, a.out)
    if not files:
        sys.exit("no lessons to build (name lesson files, or --all / --narrated)")
    t0 = time.time()
    for f in files:
        build_lesson(a, ff, str(bundle), f, local, voices_file, qc_mod, engine)
    if "e" in engine_box:
        print(engine_box["e"].summary())
        print(f"gate log: {engine_box['e'].log_path}")
    if len(files) > 1:
        print(f"{len(files)} lessons in {time.time() - t0:.0f}s")
    if SKIPPED:
        print(f"SKIPPED {len(SKIPPED)} beat(s), no usable audio: " + "; ".join(SKIPPED))
        sys.exit(1)


def build_lesson(a, ff, bundle, lesson, local, voices_file, qc_mod, engine):
    out = Path(a.out or Path(bundle) / "narration")
    data = load_beats(bundle, lesson, str(out))
    lid = data["lessonId"]
    voices = script_voices(data, a)
    default = voices[0]
    build_ids = set(x.strip() for x in a.voices.split(",")) if a.voices else {v["id"] for v in voices}
    unknown = build_ids - {v["id"] for v in voices}
    if unknown:
        sys.exit(f"--voices names voices the script does not list: {', '.join(sorted(unknown))}")
    # engine per voice: qwen-clone spec (ref/refText from the LOCAL voices file only), else edge-tts
    specs = {}
    for v in voices:
        if v["id"] not in build_ids:
            continue
        wants_clone = v.get("engine") == "qwen-clone" or (local.get(v["name"]) or {}).get("engine") == "qwen-clone"
        if wants_clone and qc_mod is None:
            sys.exit("qwen_clone.py missing next to build-narration.py")
        spec = qc_mod.resolve_spec(v["name"], v, local, voices_file) if wants_clone else None
        if spec is not None:
            spec["seedOffset"] = a.seed_offset
        if spec is not None and a.hard_terms:
            spec["hardTerms"] = list(spec.get("hardTerms") or []) + [x.strip() for x in a.hard_terms.split(",") if x.strip()]
        specs[v["id"]] = spec
    edge_tts = None
    if not a.dry and any(s is None for s in specs.values()):
        try:
            import edge_tts
        except ImportError:
            sys.exit("edge-tts missing: pip install edge-tts (in a venv)")
    base_lex = load_lexicon(HERE / "lexicon.default.json", out / "lexicon.json")
    # voice-specific respellings (Q-43): <narration dir>/lexicon.<voice id>.json over the course lexicon, that voice only
    lexes = {v["id"]: (load_lexicon(HERE / "lexicon.default.json", out / "lexicon.json", out / f"lexicon.{v['id']}.json")
                       if (out / f"lexicon.{v['id']}.json").exists() else base_lex) for v in voices}
    adir = out / lid
    adir.mkdir(parents=True, exist_ok=True)
    side_path = out / f"{lid}.narration.json"
    old = {}
    if side_path.exists():
        for s in json.loads(side_path.read_text()).get("segments", []):
            old[(s["block"], s["step"])] = s

    def prev_record(prev, v):
        if not prev: return None
        if v is default:
            return {**{k: prev[k] for k in VOICE_KEYS if k in prev}, "textHash": prev.get("textHash")} if prev.get("audio") else None
        return (prev.get("voices") or {}).get(v["id"])

    segs, built, reused, kept = [], 0, 0, 0
    if a.dry: print(f"{lid}: {len(data['beats'])} beats, {data.get('scripted', 0)} scripted, voices {[v['id'] for v in voices]}")
    beats = data["beats"]
    for bi, b in enumerate(beats):
        prev = old.get((b["block"], b["step"]))
        if a.only and not any(x.strip() and x.strip() in b["block"] for x in a.only.split(",")):
            if prev: segs.append(prev)
            continue
        seg = {"block": b["block"], "step": b["step"], "beat": b["beat"], "text": b["text"], "textHash": b["textHash"],
               "source": b.get("source", "slide")}
        for k in ("await", "hint", "free", "closed"):
            if k in b: seg[k] = b[k]
        alts = {}
        for v in voices:
            pr = prev_record(prev, v)
            if v["id"] not in build_ids:
                if pr: alts[v["id"]] = pr; kept += 1  # not built this run: kept as it is (check-narration reports it if stale)
                continue
            spec = specs.get(v["id"])
            name = f"{b['block']}-{b['beat']}.mp3"
            rel = f"{lid}/{name}" if v is default else f"{lid}/{v['id']}/{name}"
            dst = out / rel
            tts_text, spans = tts_prepare(b["text"], lexes[v["id"]])
            if a.dry:
                eng = f"qwen-clone seed {spec['seed']} speed {spec['speed']}" if spec else f"{v['name']} {v['rate']} {v['pitch']}"
                print(f"{b['block']}#{b['step']} [{b.get('source', 'slide')}] {v['id']} {len(b['text'].split())}w cues={[c['id'] for c in b['cues']]} await={b.get('await')} {eng}")
                if tts_text != b['text']: print(f"   tts: {tts_text[:160]}")
                continue
            tts_hash = qc_mod.tts_hash(spec, tts_text, qc_mod.model_revision(a.model)) if spec else hashlib.sha256(tts_text.encode()).hexdigest()
            if (pr and not a.force and pr.get("textHash") == b["textHash"] and pr.get("voice") == v["name"]
                    and pr.get("rate") == v["rate"] and pr.get("pitch", "+0Hz") == v["pitch"]
                    and pr.get("ttsHash", tts_hash if tts_text == b["text"] and not spec else None) == tts_hash and dst.exists()):
                # same words and audio: refresh the cue marks the script may have changed, without new audio
                rec = dict(pr); reused += 1
                rec["cues"] = [{"id": c["id"], "char": c["char"],
                                "t": next((w[0] for w in pr.get("words", []) if w[2] >= c["char"]), pr.get("durationMs", 0))}
                               for c in b["cues"]]
            else:
                print(f"synth {rel} ({len(b['text'].split())} words{', qwen-clone' if spec else ''})", flush=True)
                dst.parent.mkdir(parents=True, exist_ok=True)
                qa = None
                with tempfile.TemporaryDirectory() as td:
                    if spec:
                        import soundfile as sf
                        def orig_words(x, y, _sp=spans, _t=b["text"]):
                            ws = [m.group(0) for o in (sp[2] for sp in _sp if x <= sp[0] < y) for m in [re.compile(r"\S+").match(_t, o)] if m]
                            return " ".join(ws)
                        try:
                            audio, words, qa = engine().synth_beat(tts_text, orig_words, spec, label=f"{lid} {b['block']}#{b['step']}")
                        except qc_mod.SkipBeat as e:
                            print(f"  SKIPPED: {e}. Re-run later with --force --only {b['block']} --seed-offset 10", flush=True)
                            SKIPPED.append(f"{lid} {b['block']}#{b['step']} ({v['id']})")
                            if pr: alts[v["id"]] = pr
                            continue
                        raw = Path(td) / "raw.wav"; sf.write(str(raw), audio, qc_mod.SR)
                        master(ff, raw, dst, spec["post"].get("filter") or "")
                    else:
                        audio, words = asyncio.run(synth(edge_tts, tts_text, v["name"], v["rate"], v["pitch"]))
                        raw = Path(td) / "raw.mp3"; raw.write_bytes(audio)
                        master(ff, raw, dst)
                wt = align_orig(tts_text, spans, words)
                cues = [{"id": c["id"], "char": c["char"], "t": next((w[0] for w in wt if w[2] >= c["char"]), wt[-1][1] if wt else 0)}
                        for c in b["cues"]]
                rec = {"audio": rel, "durationMs": duration_ms(ff, dst), "voice": v["name"], "rate": v["rate"], "pitch": v["pitch"],
                       "ttsHash": tts_hash, "textHash": b["textHash"], "words": wt, "cues": cues}
                if spec:
                    rec["engine"] = "qwen-clone"; rec["qa"] = qa
                built += 1
            alts[v["id"]] = rec
        if a.dry: continue
        d = alts.pop(default["id"], None)
        if d:
            seg.update({k: d[k] for k in VOICE_KEYS if k in d})
        others = {k: {kk: vv for kk, vv in r.items()} for k, r in alts.items()}
        if others:
            seg["voices"] = others
        # key order as before (block .. text, textHash, voice .. words, cues, await ..)
        segs.append(seg)
        # incremental save: finished beats + not-yet-visited old segments, so a later failure loses nothing
        rest = [old[k] for k in ((x["block"], x["step"]) for x in beats[bi + 1:]) if k in old]
        save_sidecar(side_path, lid, default["name"], segs + rest, voices)

    if a.dry: return
    save_sidecar(side_path, lid, default["name"], segs, voices)
    total = sum(s.get("durationMs", 0) for s in segs) / 1000
    print(f"{lid}: {len(segs)} beats x {len(voices)} voice(s) ({built} built, {reused} reused, {kept} kept), {total:.1f}s audio (default voice) -> {side_path}")


if __name__ == "__main__":
    main()
