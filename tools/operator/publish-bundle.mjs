#!/usr/bin/env node
// publish-bundle.mjs — packages a human-approved CoAuthor course bundle into a
// clean, host-anywhere publish directory and/or ZIP (works identically on
// Netlify Drop AND GitHub Pages with zero CLI or URL editing).
//
// Node 18+ stdlib only (zero npm deps).
//
// Usage:
//   node tools/operator/publish-bundle.mjs --bundle <name-or-path>
//     [--approve]
//     [--subject maths|science|physics|chemistry|biology|...]
//     [--out-zip build/<id>-publish.zip]
//     [--out-dir <dir>]
//     [--engine https://coauthor-ed.github.io/coauthor/]
//     [--repo https://github.com/user/repo]
//     [--skip-validate]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(HERE, '..', '..');
const DEFAULT_ENGINE = 'https://coauthor-ed.github.io/coauthor/';

const SKIP_DIRS = new Set([
  'source', 'build', 'steer', 'gates-last', '_work',
  'old-artifacts', 'node_modules', '__MACOSX', 'shots', 'scratch',
]);
const SKIP_BASENAMES = new Set([
  'manifest.json', '_headers', '.nojekyll', 'index.html',
  'review-notes.json', 'bundle.json',
  'COURSE-BRIEF.md', 'FIGURES.md', 'GENERATION-LOG.md',
  'OUTLINE.md', 'BANK-NOTES.md', 'README.md', 'NOTES.md',
]);
const SKIP_SUFFIXES = ['.swp', '~', '.pdf', '.stub.md', '.dropped-stub.md', '.design.md', '.helper.md'];
const ALLOWED_EXT = /\.(json|m?js|md|css|svg|png|jpe?g|webp|gif|mp3|ogg|wav|woff2?|ttf|txt|csv)$/i;
const PRECOMPRESSED = /\.(png|jpe?g|webp|gif|mp3|ogg|woff2|zip|gz)$/i;

function parseCli(argv) {
  const opts = { flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.flags.add('help');
    else if (a === '--approve' || a === '--skip-validate') opts.flags.add(a.slice(2));
    else if (a.startsWith('--') && i + 1 < argv.length) opts[a.slice(2)] = argv[++i];
  }
  return opts;
}

// ---------- Pure-Node ZIP builder ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const useStore = PRECOMPRESSED.test(name) || raw.length < 64;
    const comp = useStore ? raw : zlib.deflateRawSync(raw, { level: 9 });
    const method = useStore ? 0 : 8;
    const crc = crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    locals.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

// ---------- Helpers ----------

function resolveBundleDir(raw) {
  if (!raw) return null;
  const direct = path.resolve(raw);
  if (fs.existsSync(direct) && fs.statSync(direct).isDirectory()) return direct;
  const underCourses = path.resolve(process.cwd(), 'courses', raw);
  if (fs.existsSync(underCourses) && fs.statSync(underCourses).isDirectory()) return underCourses;
  return null;
}

function isSkippable(name, isDir) {
  if (name.startsWith('.')) return true;
  if (isDir) return SKIP_DIRS.has(name);
  if (SKIP_BASENAMES.has(name)) return true;
  const lower = name.toLowerCase();
  return SKIP_SUFFIXES.some((s) => lower.endsWith(s)) || !ALLOWED_EXT.test(lower);
}

function walkRuntime(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const isDir = e.isDirectory();
    if (isSkippable(e.name, isDir)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (isDir) out.push(...walkRuntime(path.join(dir, e.name), r));
    else if (e.isFile()) out.push(r);
  }
  return out.sort();
}

function readJsonSafe(absPath) {
  try { return JSON.parse(fs.readFileSync(absPath, 'utf8')); } catch { return null; }
}

function strOf(v, fallback = '') {
  if (typeof v === 'string') return v;
  if (v && typeof v.en === 'string') return v.en;
  return fallback;
}

function escHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function normalizeSubject(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'math' || s === 'mathematics') return 'maths';
  return s;
}

function inferSubject({ flagSubject, existingManifest, bundleJson, firstModJson, bundleId, title }) {
  const explicit = normalizeSubject(
    flagSubject
    || existingManifest?.subject
    || bundleJson?.subject
    || firstModJson?.subject
    || firstModJson?.subjectCode
    || existingManifest?.subjects?.[0]
  );
  if (explicit) return explicit;
  const hay = [
    bundleId,
    strOf(title),
    ...(Array.isArray(firstModJson?.pedagogicalProfile?.themeTags) ? firstModJson.pedagogicalProfile.themeTags : []),
    ...(Array.isArray(existingManifest?.tags) ? existingManifest.tags : []),
  ].join(' ').toLowerCase();
  if (/\b(maths?|mathematics|polynomial|algebra|quadratic|cubic|trigonometr|geometr|triangle|circle|coordinate|arithmetic|probability|statistics|calculus|matrices|vectors|linear-equation)\b/.test(hay)) return 'maths';
  if (/\b(chemistry|chemical|acid|base|salt|metal|non-metal|carbon|periodic|mole|reaction)\b/.test(hay)) return 'chemistry';
  if (/\b(physics|motion|force|gravity|work-energy|light|optics|electricity|magnet|sound|wave)\b/.test(hay)) return 'physics';
  if (/\b(biology|cell|tissue|heredity|reproduction|life-process|ecosystem|evolution)\b/.test(hay)) return 'biology';
  if (/\b(geography|history|civics|economics|democracy|constitution)\b/.test(hay)) return 'social-studies';
  return 'science';
}

function buildLandingHtml({ engineUrl, manifest, lessons, simCount, bankCount }) {
  const cleanEngine = engineUrl.replace(/\/+$/, '') + '/';
  const title = strOf(manifest.title, manifest.bundleId);
  const desc = strOf(manifest.description, 'Interactive CoAuthor course with hands-on simulations and guess-first lessons.');
  const firstMod = (manifest.modules && manifest.modules[0]) ? path.basename(manifest.modules[0], '.json') : '';
  const metaPills = [
    manifest.grade ? `Class ${manifest.grade}` : '',
    manifest.subject ? manifest.subject.charAt(0).toUpperCase() + manifest.subject.slice(1) : '',
    `${lessons.length} lesson${lessons.length === 1 ? '' : 's'}`,
    simCount ? `${simCount} interactive simulation${simCount === 1 ? '' : 's'}` : '',
    bankCount ? `${bankCount} practice bank${bankCount === 1 ? '' : 's'}` : '',
  ].filter(Boolean);

  const lessonCards = lessons.map((l, idx) => `
      <li>
        <span class="num">${String(idx + 1).padStart(2, '0')}</span>
        <div>
          <strong>${escHtml(l.title)}</strong>
          <span>${l.slideCount} slides</span>
        </div>
      </li>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escHtml(title)} - CoAuthor</title>
  <meta name="description" content="${escHtml(desc)}">
  <style>
    :root {
      --bg: #fdfaff; --surface: #ffffff; --panel: #f4f1ff; --text: #1b1736; --muted: #5a5478;
      --border: #dfd8f5; --primary: #4b47d6; --primary-lip: #332fa8; --primary-text: #ffffff;
      --pill-bg: #ebe7ff; --pill-text: #3833a8;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0f0c24; --surface: #181436; --panel: #211c47; --text: #f5f3ff; --muted: #b8b2d8;
        --border: #322c5e; --primary: #7c78ff; --primary-lip: #5551c7; --primary-text: #0f0c24;
        --pill-bg: #272255; --pill-text: #d6d3ff;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg); color: var(--text); line-height: 1.55; padding: 28px 16px 56px;
    }
    .wrap { max-width: 760px; margin: 0 auto; }
    .hero {
      background: var(--surface); border: 1.5px solid var(--border); border-radius: 22px;
      padding: 28px 26px; box-shadow: 0 4px 0 var(--border);
    }
    .kicker {
      margin: 0 0 8px; font-size: 0.78rem; font-weight: 800; letter-spacing: 0.09em;
      text-transform: uppercase; color: var(--primary);
    }
    h1 { margin: 0 0 10px; font-size: clamp(1.5rem, 4.5vw, 2.15rem); line-height: 1.18; }
    .desc { margin: 0 0 18px; color: var(--muted); font-size: 1.02rem; }
    .pills { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 22px; }
    .pills span {
      padding: 5px 12px; border-radius: 999px; background: var(--pill-bg);
      color: var(--pill-text); font-size: 0.84rem; font-weight: 700;
    }
    .cta { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; min-height: 46px;
      padding: 0 22px; border-radius: 14px; font-weight: 800; font-size: 0.98rem;
      text-decoration: none; border: 1.5px solid var(--border); color: var(--text);
      background: var(--surface); box-shadow: 0 3px 0 var(--border); cursor: pointer;
    }
    .btn.primary {
      background: var(--primary); color: var(--primary-text); border-color: var(--primary-lip);
      box-shadow: 0 3px 0 var(--primary-lip);
    }
    .btn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--border); }
    .url-box {
      display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px;
      border-radius: 12px; background: var(--panel); border: 1px solid var(--border); font-size: 0.84rem;
    }
    .url-box code { flex: 1; min-width: 200px; word-break: break-all; color: var(--text); }
    .url-box button {
      border: 1px solid var(--border); background: var(--surface); color: var(--text);
      border-radius: 8px; padding: 6px 12px; font: inherit; font-weight: 700; cursor: pointer;
    }
    .section { margin-top: 26px; }
    .section h2 { margin: 0 0 12px; font-size: 1.15rem; }
    ol.lessons { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
    ol.lessons li {
      display: flex; align-items: center; gap: 14px; padding: 13px 16px;
      background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
    }
    ol.lessons .num {
      flex: none; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center;
      background: var(--pill-bg); color: var(--pill-text); font-weight: 800; font-size: 0.88rem;
    }
    ol.lessons strong { display: block; font-size: 0.98rem; }
    ol.lessons span { font-size: 0.84rem; color: var(--muted); }
    .foot { margin-top: 26px; font-size: 0.84rem; color: var(--muted); text-align: center; }
    .foot a { color: var(--primary); font-weight: 700; }
  </style>
</head>
<body>
  <main class="wrap">
    <section class="hero">
      <p class="kicker">CoAuthor Course</p>
      <h1>${escHtml(title)}</h1>
      <p class="desc">${escHtml(desc)}</p>
      <div class="pills">${metaPills.map((p) => `<span>${escHtml(p)}</span>`).join('')}</div>
      <div class="cta">
        <a id="add-link" class="btn primary" href="${cleanEngine}">Add to CoAuthor</a>
        ${firstMod ? `<a id="taste-link" class="btn" href="${cleanEngine}">Try a Sample</a>` : ''}
      </div>
      <div class="url-box">
        <code id="manifest-url">manifest.json</code>
        <button id="copy-url" type="button">Copy manifest URL</button>
      </div>
    </section>

    <section class="section">
      <h2>What's inside</h2>
      <ol class="lessons">${lessonCards}</ol>
    </section>

    <p class="foot">
      Free, offline-capable interactive course for <a href="${cleanEngine}">CoAuthor</a>.
      ${manifest.license ? `Licensed under ${escHtml(manifest.license)}.` : ''}
    </p>
  </main>

  <script>
    (function () {
      var ENGINE = ${JSON.stringify(cleanEngine)};
      var MOD = ${JSON.stringify(firstMod)};
      var base = new URL('./', window.location.href).href;
      var manifestUrl = base + 'manifest.json';
      var addHref = ENGINE + '#/add?src=' + encodeURIComponent(manifestUrl) + (MOD ? '&module=' + encodeURIComponent(MOD) : '');
      var tasteHref = ENGINE + '#/taste?src=' + encodeURIComponent(manifestUrl) + (MOD ? '&module=' + encodeURIComponent(MOD) : '');

      var addEl = document.getElementById('add-link');
      var tasteEl = document.getElementById('taste-link');
      var urlEl = document.getElementById('manifest-url');
      var copyBtn = document.getElementById('copy-url');
      if (addEl) addEl.href = addHref;
      if (tasteEl) tasteEl.href = tasteHref;
      if (urlEl) urlEl.textContent = manifestUrl;
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          navigator.clipboard.writeText(manifestUrl).then(function () {
            copyBtn.textContent = 'Copied!';
            setTimeout(function () { copyBtn.textContent = 'Copy manifest URL'; }, 1800);
          }).catch(function () {});
        });
      }
    })();
  </script>
</body>
</html>
`;
}

// ---------- Main ----------

function main() {
  const opts = parseCli(process.argv.slice(2));
  if (opts.flags.has('help') || !opts.bundle) {
    console.log('Usage: node tools/operator/publish-bundle.mjs --bundle <name-or-path> [--approve] [--out-zip <file.zip>] [--out-dir <dir>] [--engine <url>] [--repo <url>] [--skip-validate]');
    process.exit(opts.flags.has('help') ? 0 : 1);
  }

  const bundleDir = resolveBundleDir(opts.bundle);
  if (!bundleDir) {
    console.error(`Bundle directory not found: ${opts.bundle}`);
    process.exit(1);
  }

  const relFiles = walkRuntime(bundleDir);
  if (!relFiles.length) {
    console.error(`No runtime files found in ${bundleDir}`);
    process.exit(1);
  }

  // Optional schema validation via kit's validators/validate.mjs
  const validatorPath = path.join(KIT_ROOT, 'validators', 'validate.mjs');
  if (!opts.flags.has('skip-validate') && fs.existsSync(validatorPath)) {
    const jsonAbs = relFiles.filter((r) => r.endsWith('.json')).map((r) => path.join(bundleDir, r));
    if (jsonAbs.length) {
      const res = spawnSync(process.execPath, [validatorPath, ...jsonAbs], { encoding: 'utf8' });
      if (res.status !== 0) {
        if (res.stdout) process.stdout.write(res.stdout);
        if (res.stderr) process.stderr.write(res.stderr);
        console.error('Validation failed. Fix errors above (or pass --skip-validate) before publishing.');
        process.exit(1);
      }
    }
  }

  const approve = opts.flags.has('approve');
  const nowIso = new Date().toISOString();
  const existingManifest = readJsonSafe(path.join(bundleDir, 'manifest.json')) || {};
  const bundleJson = readJsonSafe(path.join(bundleDir, 'bundle.json')) || {};
  const bundleId = String(existingManifest.bundleId || path.basename(bundleDir)).replace(/[^a-zA-Z0-9._-]+/g, '-');

  const outFiles = new Map();
  let approvedCount = 0;
  let draftCount = 0;

  for (const rel of relFiles) {
    const abs = path.join(bundleDir, rel);
    const raw = fs.readFileSync(abs);
    if (rel.endsWith('.json')) {
      try {
        const obj = JSON.parse(raw.toString('utf8'));
        if (obj && typeof obj === 'object' && obj.authoring && typeof obj.authoring === 'object') {
          if (approve) {
            obj.authoring = {
              ...obj.authoring,
              status: 'human-approved',
              reviewedAt: obj.authoring.reviewedAt || nowIso,
            };
            approvedCount++;
            outFiles.set(rel, Buffer.from(JSON.stringify(obj, null, 2) + '\n', 'utf8'));
            continue;
          } else if (obj.authoring.status === 'ai-draft') {
            draftCount++;
          }
        }
      } catch { /* keep raw bytes */ }
    }
    outFiles.set(rel, raw);
  }

  // Collect metadata for manifest + landing page
  const modules = relFiles.filter((r) => /^modules\/[^/]+\.json$/i.test(r));
  const lessonRefs = relFiles.filter((r) => /^lessons\/[^/]+\.json$/i.test(r));
  const tests = relFiles.filter((r) => /^tests\/[^/]+\.json$/i.test(r));
  const banks = relFiles.filter((r) => /^banks\/[^/]+\.json$/i.test(r));
  const simCount = relFiles.filter((r) => /^simulations\/.+\.m?js$/i.test(r)).length;

  const firstModJson = modules[0] ? readJsonSafe(path.join(bundleDir, modules[0])) : null;
  const resolvedTitle = existingManifest.title || firstModJson?.title || { en: bundleId };
  const resolvedSubject = inferSubject({
    flagSubject: opts.subject,
    existingManifest,
    bundleJson,
    firstModJson,
    bundleId,
    title: resolvedTitle,
  });
  const manifest = {
    schemaVersion: 1,
    bundleId,
    title: resolvedTitle,
    ...(existingManifest.description ? { description: existingManifest.description } : {}),
    subject: resolvedSubject,
    ...(existingManifest.grade != null || firstModJson?.grade != null ? { grade: existingManifest.grade ?? firstModJson?.grade } : {}),
    audience: existingManifest.audience || bundleJson.audience || 'school',
    ...(bundleJson.look && bundleJson.look !== 'quill' ? { look: bundleJson.look } : (existingManifest.look && existingManifest.look !== 'quill' ? { look: existingManifest.look } : {})),
    ...(bundleJson.simSetting ? { simSetting: bundleJson.simSetting } : {}),
    ...(bundleJson.accent ? { accent: bundleJson.accent } : {}),
    languages: existingManifest.languages || ['en'],
    license: existingManifest.license || 'CC-BY-4.0',
    version: existingManifest.version || '1.0.0',
    requires: existingManifest.requires || { engine: '1.0' },
    ...(opts.repo ? { repository: { url: opts.repo } } : {}),
    ...(existingManifest.showcase ? { showcase: existingManifest.showcase } : {}),
    modules,
    lessons: lessonRefs,
    tests,
    banks,
    ...(relFiles.includes('glossary.json') ? { glossary: 'glossary.json' } : {}),
    ...(relFiles.includes('field-guide.json') ? { fieldGuide: 'field-guide.json' } : {}),
    generatedAt: nowIso,
  };

  // Ordered lesson titles for landing page
  const orderedLessonRefs = [];
  if (Array.isArray(firstModJson?.lessons)) {
    for (const l of firstModJson.lessons) {
      const r = typeof l === 'string' ? l : (l?.lessonRef || l?.ref);
      if (r && lessonRefs.includes(r)) orderedLessonRefs.push(r);
    }
  }
  for (const r of lessonRefs) if (!orderedLessonRefs.includes(r)) orderedLessonRefs.push(r);
  const lessonsMeta = orderedLessonRefs.map((r) => {
    const lj = readJsonSafe(path.join(bundleDir, r)) || {};
    return {
      ref: r,
      title: strOf(lj.title, r),
      slideCount: Array.isArray(lj.blocks) ? lj.blocks.length : 0,
    };
  });

  const engineUrl = opts.engine || DEFAULT_ENGINE;
  outFiles.set('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8'));
  outFiles.set('_headers', Buffer.from('/*\n  Access-Control-Allow-Origin: *\n', 'utf8'));
  outFiles.set('.nojekyll', Buffer.from('', 'utf8'));
  outFiles.set('index.html', Buffer.from(buildLandingHtml({
    engineUrl,
    manifest,
    lessons: lessonsMeta,
    simCount,
    bankCount: banks.length,
  }), 'utf8'));

  if (opts['out-dir']) {
    const outDir = path.resolve(opts['out-dir']);
    fs.mkdirSync(outDir, { recursive: true });
    for (const [rel, data] of outFiles.entries()) {
      const dest = path.join(outDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data);
    }
    console.log(`DIR: ${outDir} (${outFiles.size} files)`);
  }

  const shouldZip = Boolean(opts['out-zip']) || !opts['out-dir'];
  if (shouldZip) {
    const zipPath = path.resolve(opts['out-zip'] || path.join(process.cwd(), 'build', `${bundleId}-publish.zip`));
    fs.mkdirSync(path.dirname(zipPath), { recursive: true });
    const entries = [...outFiles.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, data]) => ({ name, data }));
    const zipBuf = buildZip(entries);
    fs.writeFileSync(zipPath, zipBuf);
    console.log(`ZIP: ${zipPath} (${(zipBuf.length / 1024).toFixed(1)} KB, ${entries.length} files)`);
  }

  console.log(`Bundle: ${bundleId} | lessons=${lessonsMeta.length} sims=${simCount} banks=${banks.length} | approved=${approvedCount}${draftCount ? ` | WARNING: ${draftCount} ai-draft files (re-run with --approve after human review)` : ''}`);
}

main();
