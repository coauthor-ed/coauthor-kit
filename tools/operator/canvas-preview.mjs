#!/usr/bin/env node
// canvas-preview.mjs — packs a CoAuthor course bundle (or single lesson) into a
// single self-contained HTML envelope that embeds the live CoAuthor engine's
// #/review route inside a cloud agent's interactive Canvas side panel (e.g.
// Gemini Tasks) — zero server, zero tunnels, zero LLM token streaming.
//
// Node 18+ stdlib only (zero npm deps).
//
// Usage:
//   node tools/operator/canvas-preview.mjs --bundle <name-or-path>
//     [--lesson L01]
//     [--out build/preview-<id>.html]
//     [--zip-out build/<id>.zip]
//     [--engine https://coauthor-ed.github.io/coauthor/]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DEFAULT_ENGINE = 'https://coauthor-ed.github.io/coauthor/';
const SKIP_DIR = /(^|\/)(__MACOSX|source|_work|build|steer|gates-last|\.git|old-artifacts|node_modules)(\/|$)/i;
const SKIP_FILE = /(^|\/)(COURSE-BRIEF|FIGURES|GENERATION-LOG|OUTLINE|README|NOTES)\.md$|(^|\/)(review-notes\.json|\.DS_Store)$|\.pdf$/i;
const ALLOWED_EXT = /\.(json|m?js|md|css|svg|png|jpe?g|webp|gif|mp3|ogg|wav|woff2?|ttf|txt|csv)$/i;

function parseCli(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('--') && i + 1 < argv.length) {
      opts[a.slice(2)] = argv[++i];
    }
  }
  return opts;
}

// ---------- Pure-Node ZIP writer (STORE for already-compressed media, DEFLATE for text/code) ----------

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

const PRECOMPRESSED = /\.(png|jpe?g|webp|gif|mp3|ogg|woff2|zip|gz)$/i;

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
    lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(raw.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE(0, 38);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + comp.length;
  }

  const cdBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, cdBuf, eocd]);
}

// ---------- Bundle file collection ----------

function resolveBundleDir(raw) {
  if (!raw) return null;
  const direct = path.resolve(raw);
  if (fs.existsSync(direct) && fs.statSync(direct).isDirectory()) return direct;
  const underCourses = path.resolve(process.cwd(), 'courses', raw);
  if (fs.existsSync(underCourses) && fs.statSync(underCourses).isDirectory()) return underCourses;
  return null;
}

function* walkFiles(dir, rel = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (SKIP_DIR.test(r)) continue;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) yield* walkFiles(path.join(dir, e.name), r);
    else if (e.isFile() && !SKIP_FILE.test(r) && ALLOWED_EXT.test(r)) yield r;
  }
}

function normalizeLessonFilter(raw) {
  if (!raw) return null;
  const m = /^L?(\d+)$/i.exec(String(raw).trim());
  if (!m) return String(raw).trim().toUpperCase();
  return `L${m[1].padStart(2, '0')}`;
}

function matchesLesson(rel, lessonCode) {
  if (!lessonCode) return true;
  const num = lessonCode.replace(/^L/i, '');
  if (rel === 'manifest.json' || rel === 'glossary.json' || rel === 'bundle.json' || rel === 'misconceptions.json' || rel === 'skills.json') return true;
  if (rel.startsWith('modules/')) return true;
  if (rel.startsWith('socratic-packs/')) return true;
  if ((rel.startsWith('simulations/') || rel.startsWith('media/')) && !/^(simulations|media)\/L\d+\//i.test(rel)) return true;
  if (new RegExp(`^lessons/les-?0*${Number(num)}(?:-[^/]+)?\\.json$`, 'i').test(rel)) return true;
  if (new RegExp(`^(blocks|questions|simulations|media|explanations|episodes)/${lessonCode}/`, 'i').test(rel)) return true;
  if (new RegExp(`^detours/${lessonCode}[-_/]`, 'i').test(rel)) return true;
  return false;
}

function readJsonSafe(absPath) {
  try { return JSON.parse(fs.readFileSync(absPath, 'utf8')); } catch { return null; }
}

function buildWrapperHtml({ engineUrl, bundleId, title, zipBase64, stats }) {
  const cleanEngine = engineUrl.replace(/\/+$/, '') + '/';
  const safeTitle = String(title || bundleId).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const metaJson = JSON.stringify({
    bundleId,
    title: String(title || bundleId),
    source: 'Gemini Canvas',
    lessonCount: stats.lessons,
    simCount: stats.sims,
    fileCount: stats.files,
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CoAuthor Preview — ${safeTitle}</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0d0a22; color: #f4f3ff; font-family: system-ui, -apple-system, sans-serif; }
    iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
    .fallback { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; text-align: center; pointer-events: none; opacity: 0; transition: opacity 250ms ease; }
    .fallback.show { pointer-events: auto; opacity: 1; }
    .fallback button { background: #6b5ce7; color: #fff; border: 0; border-radius: 10px; padding: 10px 18px; font: 600 14px/1 system-ui, sans-serif; cursor: pointer; }
  </style>
</head>
<body>
  <iframe id="coauthor" title="CoAuthor Live Preview" allow="clipboard-write" src="${cleanEngine}#/review?embed=1"></iframe>
  <div id="fallback" class="fallback">
    <p>Still waiting for CoAuthor preview to connect...</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">
      <button id="open-tab">Open Preview in New Tab</button>
      <button id="dl-zip" style="background:#2d2a4a">Download .zip</button>
    </div>
  </div>
  <script>
    (function () {
      var ENGINE = ${JSON.stringify(cleanEngine)};
      var ENGINE_ORIGIN = (function () {
        try { return new URL(ENGINE).origin; } catch (e) { return ''; }
      })();
      var META = ${metaJson};
      var ZIP_B64 = ${JSON.stringify(zipBase64)};
      var frame = document.getElementById('coauthor');
      var fb = document.getElementById('fallback');
      var connected = false;
      var openedTabs = [];

      setTimeout(function () { if (!connected) fb.classList.add('show'); }, 6000);

      function isKnownTarget(win) {
        if (!win) return false;
        if (win === frame.contentWindow) return true;
        for (var i = 0; i < openedTabs.length; i++) {
          if (openedTabs[i] === win) return true;
        }
        return false;
      }

      function sendBundle(targetWin) {
        if (!targetWin || !ENGINE_ORIGIN) return;
        targetWin.postMessage({
          type: 'coauthor:preview-bundle',
          bundleId: META.bundleId,
          zipBase64: ZIP_B64,
          meta: META
        }, ENGINE_ORIGIN);
      }

      function openFullTab() {
        var w = window.open(ENGINE + '#/review?opener=1', '_blank');
        if (w) openedTabs.push(w);
      }

      function downloadZip() {
        var bin = atob(ZIP_B64);
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var blob = new Blob([bytes], { type: 'application/zip' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = META.bundleId + '.zip';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      }

      document.getElementById('open-tab').addEventListener('click', openFullTab);
      document.getElementById('dl-zip').addEventListener('click', downloadZip);

      window.addEventListener('message', function (ev) {
        if (!ev.data || typeof ev.data.type !== 'string') return;
        if (!ENGINE_ORIGIN || ev.origin !== ENGINE_ORIGIN) return;
        if (ev.data.type === 'coauthor:review-ready') {
          if (!isKnownTarget(ev.source)) return;
          connected = true;
          fb.classList.remove('show');
          sendBundle(ev.source);
        } else if (ev.data.type === 'coauthor:open-tab') {
          if (ev.source !== frame.contentWindow) return;
          openFullTab();
        }
      });
    })();
  </script>
</body>
</html>
`;
}

// ---------- Main ----------

function main() {
  const opts = parseCli(process.argv.slice(2));
  if (opts.help || !opts.bundle) {
    console.log('Usage: node tools/operator/canvas-preview.mjs --bundle <name-or-path> [--lesson L01] [--out <file.html>] [--zip-out <file.zip>] [--engine <url>]');
    process.exit(opts.help ? 0 : 1);
  }

  const bundleDir = resolveBundleDir(opts.bundle);
  if (!bundleDir) {
    console.error(`Bundle directory not found: ${opts.bundle}`);
    process.exit(1);
  }

  const lessonCode = normalizeLessonFilter(opts.lesson);
  const engineUrl = opts.engine || DEFAULT_ENGINE;
  const folderId = path.basename(bundleDir);
  const existingManifest = readJsonSafe(path.join(bundleDir, 'manifest.json'));
  const bundleId = (existingManifest?.bundleId || folderId).replace(/[^a-zA-Z0-9._-]+/g, '-');
  const title = existingManifest?.title?.en || existingManifest?.title || bundleId;

  const relFiles = [...walkFiles(bundleDir)].filter((r) => matchesLesson(r, lessonCode)).sort();
  if (!relFiles.length) {
    console.error(`No runtime files matched in ${bundleDir}${lessonCode ? ` for ${lessonCode}` : ''}.`);
    process.exit(1);
  }

  const entries = relFiles.map((rel) => ({
    name: `${bundleId}/${rel}`,
    data: fs.readFileSync(path.join(bundleDir, rel)),
  }));

  // Synthesize manifest.json if missing (e.g. previewing L01 before Stage 4)
  if (!relFiles.includes('manifest.json')) {
    const bundleJson = readJsonSafe(path.join(bundleDir, 'bundle.json')) || {};
    const modules = relFiles.filter((r) => /^modules\/[^/]+\.json$/i.test(r));
    const tests = relFiles.filter((r) => /^tests\/[^/]+\.json$/i.test(r));
    const banks = relFiles.filter((r) => /^banks\/[^/]+\.json$/i.test(r));
    const rawSubj = String(bundleJson.subject || '').trim().toLowerCase();
    const hay = `${bundleId} ${title}`.toLowerCase();
    const subject = rawSubj === 'math' || rawSubj === 'mathematics'
      ? 'maths'
      : rawSubj || (/\b(maths?|polynomial|algebra|quadratic|trigonometr|geometr|triangle|circle|coordinate|arithmetic|probability|calculus)\b/.test(hay) ? 'maths' : 'science');
    const synth = {
      schemaVersion: 1,
      bundleId,
      title: { en: title },
      subject,
      audience: bundleJson.audience || 'school',
      look: bundleJson.look || 'quill',
      languages: ['en'],
      modules,
      tests,
      banks,
    };
    entries.unshift({ name: `${bundleId}/manifest.json`, data: Buffer.from(JSON.stringify(synth, null, 2)) });
  }

  const zipBuf = buildZip(entries);
  const stats = {
    files: entries.length,
    lessons: relFiles.filter((r) => /^lessons\/[^/]+\.json$/i.test(r)).length,
    sims: relFiles.filter((r) => /^simulations\/.+\.m?js$/i.test(r)).length,
  };

  if (opts['zip-out']) {
    const zOut = path.resolve(opts['zip-out']);
    fs.mkdirSync(path.dirname(zOut), { recursive: true });
    fs.writeFileSync(zOut, zipBuf);
    console.log(`ZIP:  ${zOut} (${(zipBuf.length / 1024).toFixed(1)} KB)`);
  }

  const htmlOut = path.resolve(
    opts.out || path.join(process.cwd(), 'build', `preview-${bundleId}${lessonCode ? `-${lessonCode}` : ''}.html`)
  );
  fs.mkdirSync(path.dirname(htmlOut), { recursive: true });
  const html = buildWrapperHtml({
    engineUrl,
    bundleId,
    title,
    zipBase64: zipBuf.toString('base64'),
    stats,
  });
  fs.writeFileSync(htmlOut, html, 'utf8');

  console.log(`HTML: ${htmlOut} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${stats.files} files, ${stats.lessons} lessons, ${stats.sims} sims)`);
  console.log(`Engine: ${engineUrl.replace(/\/+$/, '')}/#/review?embed=1`);
}

main();
