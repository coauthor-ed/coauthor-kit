"""qwen-clone narration engine for build-narration.py (D59 lecturer clone, D60 Quill girl voice).

Local voice cloning with Qwen3-TTS-12Hz-0.6B-Base (Apache-2.0), run on the operator's own GPU or CPU.
Nothing is uploaded. Per beat:
  1. split the TTS text into sentences; per sentence: torch.manual_seed(seed), generate (in-context clone of a
     reference clip + its transcript), trim silence, tempo change (ffmpeg rubberband, pitch kept; atempo fallback)
  2. quality gate per sentence: faster-whisper small.en ASR vs the text. WER over the limit, a hard term
     missing, a bad pace, NaN or silence -> retry with seed+1 .. seed+N; after N the best try is kept and flagged
  3. join with fixed gaps; word timings by wav2vec2 CTC forced alignment (torchaudio WAV2VEC2_ASR_BASE_960H)
     inside each sentence window, on the tempo-changed audio, so timings match what is played
The caller maps the timings onto the original words (align_orig) and masters the audio (master()).

The reference clip and its transcript come ONLY from a local voices file outside every repo
(--voices-file / NARRATION_VOICES / ~/.config/coauthor/voices.local.json). Only the clip's sha256 is used
in ttsHash; its path and words are never written to a sidecar, log or page.
"""
import difflib, hashlib, json, os, re, shutil, subprocess, sys, time, unicodedata
from pathlib import Path

# Before torch loads: lets the CUDA allocator grow segments instead of fragmenting. On a 6 GB card (GTX 1660 SUPER)
# float32 fits only with this (2026-11-17: without it, OOM with 383 MB reserved-but-unused; with it, runs fine).
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

ENGINE = "qwen-clone"
PIPELINE = "qwen-clone/1"  # bump when the synthesis / gate / alignment recipe changes output (forces a rebuild)
MODEL_REPO = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
MODEL_REV = "5d83992436eae1d760afd27aff78a71d676296fc"  # tested snapshot (2026-11-16)
ASR_MODEL = "small.en"
SR = 24000
LEAD = 0.068  # CTC onsets lag ~68 ms (measured against native word timings)
DEFAULTS = {"seed": 1234, "speed": 1.0, "post": {}, "hardTerms": []}
POST_DEFAULTS = {"gapMs": 350, "padMs": 100, "trimDb": 40, "filter": ""}
LOCAL_ONLY = ("ref", "refText", "refTextFile")  # personal data: only ever read from the local voices file
SPEC_KEYS = ("engine", "seed", "speed", "post", "hardTerms")
ABBREV = {"dr.", "mr.", "mrs.", "ms.", "st.", "vs.", "no.", "fig.", "approx.", "etc."}


def default_voices_file():
    return os.environ.get("NARRATION_VOICES") or str(Path.home() / ".config" / "coauthor" / "voices.local.json")


def load_local_voices(path):
    p = Path(path).expanduser() if path else None
    if not p or not p.exists():
        return {}
    d = json.loads(p.read_text())
    return {k: v for k, v in d.items() if not k.startswith("_") and isinstance(v, dict)}


def resolve_spec(name, script_entry, local, voices_file):
    """Engine spec for one voice. local[name] gives ref/refText (+ optional defaults), the script entry may set
    engine/seed/speed/post/hardTerms (never ref/refText: a script is committed). None = not a qwen-clone voice."""
    script_entry = script_entry or {}
    bad = [k for k in LOCAL_ONLY if k in script_entry]
    if bad:
        sys.exit(f"voice {name}: {', '.join(bad)} must not be in a committed script; put them in the local voices file")
    loc = local.get(name) or {}
    engine = script_entry.get("engine") or loc.get("engine")
    if engine != ENGINE:
        if engine and engine != "edge-tts":
            sys.exit(f"voice {name}: unknown engine {engine!r} (edge-tts or {ENGINE})")
        return None
    if not loc.get("refText") and loc.get("refTextFile"):
        rtf = Path(loc["refTextFile"]).expanduser()
        if not rtf.exists():
            sys.exit(f"voice {name}: refTextFile named in the local voices file does not exist")
        loc = {**loc, "refText": rtf.read_text()}
    if not loc.get("ref") or not loc.get("refText"):
        sys.exit(f"voice {name} uses {ENGINE} but the local voices file ({voices_file}) has no {name!r} entry with ref and refText (or refTextFile)")
    ref = Path(loc["ref"]).expanduser()
    if not ref.exists():
        sys.exit(f"voice {name}: the reference clip named in the local voices file does not exist")
    spec = {**DEFAULTS, **{k: loc[k] for k in SPEC_KEYS if k in loc}, **{k: script_entry[k] for k in SPEC_KEYS if k in script_entry}}
    spec["post"] = {**POST_DEFAULTS, **(spec.get("post") or {})}
    spec.update(engine=ENGINE, name=name, ref=str(ref), refText=loc["refText"].strip(),
                refHash=hashlib.sha256(ref.read_bytes()).hexdigest())
    spec["speed"] = float(spec["speed"]); spec["seed"] = int(spec["seed"])
    if not 0.5 <= spec["speed"] <= 2.0:
        sys.exit(f"voice {name}: speed must be 0.5..2.0")
    return spec


def model_revision(model_arg):
    if model_arg and Path(model_arg).is_dir():
        cfg = Path(model_arg) / "config.json"
        return "local:" + hashlib.sha256(cfg.read_bytes()).hexdigest()[:16]
    return f"{model_arg or MODEL_REPO}@{MODEL_REV if (model_arg or MODEL_REPO) == MODEL_REPO else 'main'}"


def tts_hash(spec, tts_text, model_rev):
    """Everything that changes the audio: engine, pipeline, model revision, ref clip + transcript, seed, speed, post, text.
    The CONFIGURED seed, not a retry seed, so a rebuilt-after-retry beat still matches next run."""
    key = {"engine": ENGINE, "pipeline": PIPELINE, "model": model_rev, "ref": spec["refHash"],
           "refText": hashlib.sha256(spec["refText"].encode()).hexdigest(), "seed": spec["seed"], "speed": spec["speed"],
           "post": spec["post"], "text": tts_text}
    return hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()


# ---------- text: sentence units, normalisation, WER ----------

def sentence_units(tts_text, max_words=40, min_words=3):
    """[(a, b)] char ranges of tts_text: one sentence each; fragments under min_words join the next,
    sentences over max_words split at a comma / semicolon / colon near the middle."""
    toks = [(m.start(), m.end()) for m in re.finditer(r"\S+", tts_text)]
    groups, cur = [], []
    for i, (a, b) in enumerate(toks):
        cur.append((a, b))
        w = tts_text[a:b].rstrip("\"')]")
        if w and w[-1] in ".!?" and w.lower() not in ABBREV and not re.fullmatch(r"[A-Z]\.", w):
            groups.append(cur); cur = []
    if cur:
        groups.append(cur)
    merged = []
    for g in groups:
        if merged and len(merged[-1]) < min_words:
            merged[-1] = merged[-1] + g
        else:
            merged.append(g)
    if len(merged) > 1 and len(merged[-1]) < min_words:
        merged[-2] = merged[-2] + merged.pop()
    out = []
    def split(g):
        if len(g) <= max_words:
            out.append(g); return
        cut = [i for i in range(3, len(g) - 3) if tts_text[g[i][0]:g[i][1]][-1] in ",;:"]
        if not cut:
            out.append(g); return
        mid = min(cut, key=lambda i: abs(i + 1 - len(g) / 2))
        split(g[:mid + 1]); split(g[mid + 1:])
    for g in merged:
        split(g)
    return [(g[0][0], g[-1][1]) for g in out]


def norm_words(s, spell_number):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\d[\d,]*(?:\.\d+)?%?", lambda m: " " + spell_number(m.group(0)) + " ", s)
    s = re.sub(r"[-/]", " ", s).replace("'", "")
    w = re.sub(r"[^a-z ]+", " ", s).split()
    out = []  # spelled letters ("D E S", heard as "DES") compare as one word
    for i, x in enumerate(w):
        if len(x) == 1 and i and len(w[i - 1]) == 1:
            out[-1] += x
        else:
            out.append(x)
    return out


def _same(a, b):
    return a == b or (len(a) > 3 and difflib.SequenceMatcher(None, a, b).ratio() >= 0.85)


def word_errors(ref, hyp):
    """Levenshtein over words; near-identical spellings (gynaecologist / gynecologist) count as equal."""
    d = list(range(len(hyp) + 1))
    for i in range(1, len(ref) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(hyp) + 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (0 if _same(ref[i - 1], hyp[j - 1]) else 1))
    return d[len(hyp)]


def term_missing(term_words, ref_words, hyp_words):
    n = len(term_words)
    if not n:
        return False
    j = " ".join(term_words)
    if not any(" ".join(ref_words[i:i + n]) == j for i in range(len(ref_words) - n + 1)):
        return False  # term not in this sentence
    return not any(difflib.SequenceMatcher(None, " ".join(hyp_words[i:i + n]), j).ratio() >= 0.8
                   for i in range(max(1, len(hyp_words) - n + 1)))


# ---------- engine ----------

class SkipBeat(Exception):
    """No usable audio for a sentence after every retry (NaN / silence): the caller skips the beat and goes on."""


def proportional(toks, dur):
    """Fallback word timings when forced alignment fails: spread by letter count."""
    n = [max(1, len(re.sub(r"[^A-Za-z0-9]", "", t))) for t in toks]
    tot, out, t = sum(n), [], 0.0
    for tok, k in zip(toks, n):
        e = t + dur * k / tot
        out.append((tok, round(t, 3), round(e, 3))); t = e
    return out


class QwenClone:
    def __init__(self, ff, device="auto", dtype="float32", model=None, threads=None, asr="cpu",
                 max_wer=0.1, retries=3, batch=1, log_path=None, spell_number=None):
        self.ff, self.device_arg, self.dtype_arg, self.model_arg = ff, device, dtype, model
        self.threads, self.asr_dev, self.max_wer, self.retries = threads, asr, max_wer, retries
        self.batch, self.log_path, self.spell = max(1, batch), log_path, spell_number
        self.rev = model_revision(model)
        self.m = self.aligner = self.asr = None
        self.prompts = {}
        self.stats = {"gen": 0.0, "asr": 0.0, "align": 0.0, "wall": 0.0, "cpu": 0.0, "audio": 0.0, "speech": 0.0, "words": 0, "beats": 0, "retries": 0, "flagged": 0}
        self.rb = None

    # -- lazy loading: a fully cached run never imports torch or loads a model --
    def _torch(self):
        import torch
        if self.threads:
            torch.set_num_threads(self.threads)
        if not hasattr(self, "dev"):
            want = self.device_arg
            if want == "auto":
                want = "cuda" if torch.cuda.is_available() else "cpu"
            if want == "cuda" and not torch.cuda.is_available():
                sys.exit("--device cuda: torch sees no CUDA GPU (check nvidia-smi and that the CUDA torch wheel is installed)")
            self.dev = want
            self.dtype = {"float32": torch.float32, "float16": torch.float16, "bfloat16": torch.bfloat16}[self.dtype_arg]
            if self.dev == "cpu" and self.dtype_arg != "float32":
                print(f"note: {self.dtype_arg} is GPU-only here; using float32 on CPU", file=sys.stderr)
                self.dtype = torch.float32
        return torch

    def model_path(self, download=True):
        if self.model_arg and Path(self.model_arg).is_dir():
            return self.model_arg
        from huggingface_hub import snapshot_download
        try:
            # the pinned revision belongs to the default repo only; any other repo id uses its latest snapshot
            rev = MODEL_REV if (self.model_arg or MODEL_REPO) == MODEL_REPO else None
            return snapshot_download(self.model_arg or MODEL_REPO, revision=rev, local_files_only=True)
        except Exception:
            if not download:
                raise
            print(f"downloading {self.model_arg or MODEL_REPO} (once; 0.6B about 2.4 GB)", flush=True)
            return snapshot_download(self.model_arg or MODEL_REPO, revision=rev)

    def load(self):
        if self.m is not None:
            return
        torch = self._torch()
        from qwen_tts import Qwen3TTSModel
        t = time.time()
        dm = "cuda:0" if self.dev == "cuda" else "cpu"
        self.m = Qwen3TTSModel.from_pretrained(self.model_path(), device_map=dm, dtype=self.dtype)
        print(f"qwen model loaded on {self.dev} ({self.dtype_arg if self.dev == 'cuda' else 'float32'}) in {time.time() - t:.0f}s", flush=True)

    def load_aligner(self):
        if self.aligner is None:
            torch = self._torch()
            import torchaudio
            b = torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H
            self.aligner = b.get_model().eval()  # CPU always: tiny, fast, and keeps the 6 GB GPU for the TTS model
            self.labels = {c: i for i, c in enumerate(b.get_labels())}
        return self.aligner

    def load_asr(self):
        if self.asr is None and self.asr_dev != "off":
            from faster_whisper import WhisperModel
            ct = "int8" if self.asr_dev == "cpu" else "float16" if self.dtype_arg == "float16" else "float32"
            self.asr = WhisperModel(ASR_MODEL, device=self.asr_dev, compute_type=ct, cpu_threads=self.threads or 0)
        return self.asr

    def prefetch(self):
        """Download every model once (Qwen, wav2vec2 aligner, whisper) so later runs can be offline."""
        self.model_path(); self._torch()
        import torchaudio
        torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H.get_model()
        if self.asr_dev != "off":
            from faster_whisper import WhisperModel
            WhisperModel(ASR_MODEL, device="cpu", compute_type="int8")
        print("models cached", flush=True)

    def prompt(self, spec):
        k = (spec["name"], spec["refHash"], spec["refText"])
        if k not in self.prompts:
            self.load()
            self.prompts[k] = self.m.create_voice_clone_prompt(ref_audio=spec["ref"], ref_text=spec["refText"])
        return self.prompts[k]

    # -- audio helpers --
    def has_rubberband(self):
        if self.rb is None:
            out = subprocess.run([self.ff, "-hide_banner", "-filters"], capture_output=True, text=True).stdout
            self.rb = bool(re.search(r"\brubberband\b", out))
            if not self.rb:
                print("note: this ffmpeg has no rubberband filter; using atempo for speed changes", file=sys.stderr)
        return self.rb

    def tempo(self, w, speed):
        import numpy as np
        if abs(speed - 1.0) < 1e-3:
            return w
        af = f"rubberband=tempo={speed:.4f}" if self.has_rubberband() else f"atempo={speed:.4f}"
        r = subprocess.run([self.ff, "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "pipe:0",
                            "-af", af, "-f", "f32le", "-ar", str(SR), "-ac", "1", "pipe:1"],
                           input=w.astype(np.float32).tobytes(), capture_output=True, check=True)
        return np.frombuffer(r.stdout, dtype=np.float32).copy()

    def generate(self, texts, seed, spec):
        """One generate call (a batch when len(texts) > 1), seeded. Returns list of float32 arrays."""
        import numpy as np
        torch = self._torch()
        torch.manual_seed(seed)
        mx = max(int(12 * (len(t.split()) * 0.9 + 4)) for t in texts)  # 12 codec frames/s; ~0.9 s/word ceiling
        try:
            wavs, sr = self.m.generate_voice_clone(text=texts if len(texts) > 1 else texts[0], language="English",
                                                   voice_clone_prompt=self.prompt(spec), max_new_tokens=mx)
        except RuntimeError as e:
            if "out of memory" in str(e).lower() and self.dev == "cuda":
                torch.cuda.empty_cache()
                if len(texts) > 1:
                    print("  GPU out of memory: retrying one sentence at a time (use --batch 1)", flush=True)
                    return [self.generate([t], seed, spec)[0] for t in texts]
                try:
                    free, total = torch.cuda.mem_get_info()
                    mem = (f"GPU {torch.cuda.get_device_name(0)}: {free / 2**30:.2f} GB free of {total / 2**30:.2f} GB; "
                           f"torch allocated {torch.cuda.memory_allocated() / 2**30:.2f} GB, "
                           f"reserved {torch.cuda.memory_reserved() / 2**30:.2f} GB, "
                           f"peak {torch.cuda.max_memory_allocated() / 2**30:.2f} GB")
                except Exception as e2:
                    mem = f"(memory query failed: {e2})"
                print(f"  torch error: {str(e).strip().splitlines()[0][:400]}", file=sys.stderr)
                print(f"  {mem}", file=sys.stderr)
                print(f"  sentence ({len(texts[0].split())} words, max_new_tokens {mx})", file=sys.stderr)
                import traceback
                fr = [f for f in traceback.extract_tb(e.__traceback__) if "qwen_tts" in f.filename]
                if fr:
                    print(f"  failed in: {Path(fr[-1].filename).name}:{fr[-1].lineno} {fr[-1].name}", file=sys.stderr)
                if self.dtype_arg == "float32":
                    print("  float32 weights alone are about 4.3 GB; on a 6 GB card, if this repeats, try --dtype bfloat16", file=sys.stderr)
                sys.exit("GPU out of memory on one sentence: try --dtype bfloat16, close other GPU programs, or run with --device cpu")
            raise
        assert sr == SR, sr
        return [np.asarray(w, dtype=np.float32).reshape(-1) for w in wavs]

    def transcribe(self, w16):
        asr = self.load_asr()
        if asr is None:
            return None
        segs, _ = asr.transcribe(w16, language="en", beam_size=5, condition_on_previous_text=False)
        return " ".join(s.text for s in segs).strip()

    def judge(self, w, raw_len, orig, tts, hard):
        """Quality gate of one processed sentence. Returns (score, info); score 0 = pass, lower is better."""
        import numpy as np, librosa
        info = {}
        if not np.isfinite(w).all() or len(w) < SR * 0.2 or float(np.abs(w).max()) < 1e-3:
            return 1e9, {"reason": "nan-or-silent" + (" (try --dtype float32)" if self.dtype_arg != "float32" else "")}
        nw = max(1, len(tts.split()))
        spw = raw_len / SR / nw
        info["spw"] = round(spw, 2)
        bad_pace = nw >= 4 and not 0.22 <= spw <= 0.8
        t = time.time()
        heard = self.transcribe(librosa.resample(w, orig_sr=SR, target_sr=16000))
        self.stats["asr"] += time.time() - t
        score = 0.0
        if heard is not None:
            hw = norm_words(heard, self.spell)
            refs = [norm_words(orig, self.spell), norm_words(tts, self.spell)]
            errs, rw = min((word_errors(r, hw), r) for r in refs)
            wer = errs / max(1, len(rw))
            missing = [h for h in hard if term_missing(norm_words(h, self.spell), refs[0], hw)]
            info.update(heard=heard, wer=round(wer, 3), errs=errs)
            if missing:
                info["missing"] = missing; score += 100 * len(missing)
            if wer > self.max_wer and errs >= 2:
                score += 10 + wer
        if bad_pace:
            info["reason"] = "pace"; score += 50
        return score, info

    def align(self, w, toks):
        """CTC forced alignment of tokens inside one sentence clip. Returns [(tok, s, e)] (s) for tokens with letters."""
        import numpy as np, librosa
        torch = self._torch()
        import torchaudio
        model = self.load_aligner()
        D = self.labels
        letters = [re.sub(r"[^A-Z']", "", unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().upper()) for t in toks]
        keep = [i for i, l in enumerate(letters) if l]
        if not keep:
            return []
        x16 = librosa.resample(w, orig_sr=SR, target_sr=16000)
        with torch.inference_mode():
            em, _ = model(torch.from_numpy(x16)[None])
            em = torch.log_softmax(em, -1).float().cpu()
        seq = []
        for n, i in enumerate(keep):
            if n:
                seq.append(D["|"])
            seq += [D[c] for c in letters[i]]
        if len(seq) > em.shape[1]:
            raise ValueError("clip too short for its text")
        al, sc = torchaudio.functional.forced_align(em, torch.tensor([seq], dtype=torch.int32), blank=0)
        spans = [s for s in torchaudio.functional.merge_tokens(al[0], sc[0].exp()) if s.token != D["|"]]
        fr = len(x16) / em.shape[1] / 16000
        out, p, last = [], 0, 0.0
        for i in keep:
            n = len(letters[i]); sp = spans[p:p + n]; p += n
            s, e = max(0.0, sp[0].start * fr - LEAD), sp[-1].end * fr
            s = max(s, last); e = max(e, s + 0.01); last = e
            out.append((toks[i], s, e))
        return out

    # -- one beat --
    def synth_beat(self, tts_text, orig_units, spec, label=""):
        """tts_text -> (float32 wav at SR, [(token, start_s, end_s)] over tts_text tokens, qa dict).
        orig_units(a, b) gives the original (caption) words for tts_text[a:b], for the gate."""
        import numpy as np, librosa
        t0, c0 = time.time(), time.process_time()
        self.load()
        post = spec["post"]
        units = sentence_units(tts_text)
        texts = [tts_text[a:b] for a, b in units]
        hard = [h for h in (spec.get("hardTerms") or []) if h]
        chosen, qa_units = [], []
        firsts = []
        seed0 = spec["seed"] + int(spec.get("seedOffset") or 0)  # --seed-offset: re-roll a beat by hand; not in ttsHash
        for i in range(0, len(texts), self.batch):  # first tries, batched
            t = time.time()
            firsts += self.generate(texts[i:i + self.batch], seed0, spec)
            self.stats["gen"] += time.time() - t
        for k, ((a, b), txt) in enumerate(zip(units, texts)):
            orig = orig_units(a, b)
            best = None
            for attempt in range(self.retries + 1):
                seed = seed0 + attempt
                if attempt == 0:
                    raw = firsts[k]
                else:
                    t = time.time(); raw = self.generate([txt], seed, spec)[0]; self.stats["gen"] += time.time() - t
                    self.stats["retries"] += 1
                if np.isfinite(raw).all() and len(raw) > SR * 0.2:
                    trimmed = librosa.effects.trim(raw, top_db=post["trimDb"])[0]
                else:
                    trimmed = raw
                w = self.tempo(trimmed, spec["speed"]) if np.isfinite(trimmed).all() else trimmed
                score, info = self.judge(w, len(trimmed), orig, txt, hard)
                words = None
                if score < 1e9:
                    t = time.time()
                    try:
                        words = self.align(w, txt.split())
                    except Exception as e:
                        score += 1000; info["reason"] = f"align: {e}"
                    self.stats["align"] += time.time() - t
                info["seed"] = seed
                self.log({"beat": label, "unit": k, "text": txt, "score": round(score, 3), **info})
                if best is None or score < best[0]:
                    best = (score, w, words, info)
                if score == 0:
                    break
                print(f"  {label} sentence {k + 1}: seed {seed} failed ({self.why(info)}), " +
                      ("retrying" if attempt < self.retries else "keeping the best try (FLAGGED)"), flush=True)
            if best[0] >= 1e9:
                raise SkipBeat(f"{label} sentence {k + 1}: no usable audio after {self.retries + 1} tries ({self.why(best[3])})")
            if best[2] is None:  # audio fine, aligner failed every time: spread timings, flag for listening
                best = (max(best[0], 1), best[1], proportional(txt.split(), len(best[1]) / SR), {**best[3], "reason": "proportional timings"})
            chosen.append(best)
            qa_units.append({"seed": best[3]["seed"], "wer": best[3].get("wer"), "flag": best[0] > 0})
        # join: pad, sentence, gap, sentence ..., pad; words shifted into beat time
        gap, pad = post["gapMs"] / 1000, post["padMs"] / 1000
        parts, words, t = [np.zeros(int(pad * SR), np.float32)], [], pad
        cursor = 0
        for k, (score, w, ws, info) in enumerate(chosen):
            if k:
                parts.append(np.zeros(int(gap * SR), np.float32)); t += gap
            for tok, s, e in ws:
                words.append((tok, round(t + s, 3), round(t + e, 3)))
            parts.append(w.astype(np.float32)); t += len(w) / SR
        parts.append(np.zeros(int(pad * SR), np.float32))
        audio = np.concatenate(parts)
        dur = len(audio) / SR
        wall, cpu = time.time() - t0, time.process_time() - c0
        speech = sum(len(c[1]) for c in chosen) / SR
        self.stats["wall"] += wall; self.stats["cpu"] += cpu; self.stats["audio"] += dur; self.stats["beats"] += 1
        self.stats["speech"] += speech; self.stats["words"] += len(tts_text.split())
        flagged = [i + 1 for i, q in enumerate(qa_units) if q["flag"]]
        if flagged:
            self.stats["flagged"] += 1
        wers = [q["wer"] for q in qa_units if q["wer"] is not None]
        qa = {"wer": round(max(wers), 3) if wers else None, "seeds": [q["seed"] for q in qa_units]}
        if flagged:
            qa["flagged"] = flagged
        print(f"  {label}: {len(units)} sentence(s), {dur:.1f}s audio, {len(tts_text.split()) / speech * 60:.0f} wpm, in {wall:.0f}s ({wall / dur:.1f}x real time), "
              f"max WER {qa['wer']}{', FLAGGED ' + str(flagged) if flagged else ''}", flush=True)
        return audio, words, qa

    @staticmethod
    def why(info):
        bits = []
        if info.get("missing"): bits.append("missing " + ", ".join(info["missing"]))
        if info.get("reason"): bits.append(info["reason"])
        if info.get("wer") is not None: bits.append(f"WER {info['wer']}")
        if info.get("heard") is not None and (info.get("missing") or (info.get("wer") or 0) > 0): bits.append(f"heard: {info['heard']!r}")
        return "; ".join(bits)

    def log(self, rec):
        if not self.log_path:
            return
        Path(self.log_path).parent.mkdir(parents=True, exist_ok=True)
        with open(self.log_path, "a") as f:
            f.write(json.dumps({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), **rec}, ensure_ascii=True) + "\n")

    def summary(self):
        s = self.stats
        if not s["beats"]:
            return "qwen-clone: nothing synthesised"
        m = s["audio"] / 60
        return (f"qwen-clone on {self.dev}: {s['beats']} beats, {s['audio']:.1f}s audio, {s['retries']} retries, "
                f"{s['flagged']} beat(s) flagged; {s['words'] / s['speech'] * 60:.0f} wpm while speaking; {s['wall'] / m:.0f} wall-s and {s['cpu'] / m:.0f} CPU-s per audio minute "
                f"(generate {s['gen']:.0f}s, ASR {s['asr']:.0f}s, align {s['align']:.0f}s)")

    def try_voice(self, spec, text, out_mp3, master):
        """Ref check + one test beat: ASR of the reference vs its transcript, then a full-pipeline synthesis."""
        import numpy as np, soundfile as sf, librosa
        x, sr = sf.read(spec["ref"], dtype="float32", always_2d=True)
        x = x.mean(1)
        print(f"reference: {len(x) / sr:.1f}s at {sr} Hz, sha256 {spec['refHash'][:12]} (10-20 s of clean speech works best)")
        heard = self.transcribe(librosa.resample(x, orig_sr=sr, target_sr=16000))
        if heard is not None:
            r, h = norm_words(spec["refText"], self.spell), norm_words(heard, self.spell)
            e = word_errors(r, h)
            print(f"refText vs what the clip says: {e} word error(s) of {len(r)}" + ("  <- fix refText to the exact words" if e > 1 else ""))
            if e > 1:
                print(f"  heard: {heard}")
        audio, words, qa = self.synth_beat(text, lambda a, b: text[a:b], spec, label="try")
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            raw = Path(td) / "raw.wav"; sf.write(str(raw), audio, SR)
            master(self.ff, raw, Path(out_mp3), spec["post"].get("filter") or "")
        print(f"wrote {out_mp3}: {len(words)} words timed, qa {qa}")
        print(self.summary())
