// Static server for real-browser tools (shoot, webgl-probe): the root above courses/
// (scene-relative imports), the kit at /__kit/, /vendor/ falling back to the kit's
// vendor/ (SimGeo fetch()es /vendor/geo/... which the import map does not cover),
// plus extra prefix -> dir mounts. Also finds Playwright.
// Port: an OS ephemeral port by default. SIM_TEST_PORT=N (or a tool's --port N, see usePortFlag) binds N
// instead, so a session can stay inside its own port range; tools run one after another reuse it.
import { createRequire } from 'node:module';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { KIT_ROOT } from './bundle.mjs';

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

export function rootFor(file) {
  let d = path.dirname(file);
  for (;;) {
    if (fs.existsSync(path.join(d, 'courses'))) return d;
    const up = path.dirname(d);
    if (up === d) return path.dirname(file);
    d = up;
  }
}

export async function serve(rootDir, extra = {}) {
  const kitDir = path.join(KIT_ROOT, 'simulations-kit');
  const mounts = { '/__kit/': kitDir, ...extra };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let base = rootDir, r = u.slice(1);
    const m = Object.keys(mounts).find((p) => u.startsWith(p));
    if (m) { base = mounts[m]; r = u.slice(m.length); }
    else if (u.startsWith('/vendor/') && !fs.existsSync(path.join(rootDir, r))) base = kitDir;
    const f = path.join(base, r);
    if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await listenOn(server);
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

/** The port to bind: SIM_TEST_PORT when set, else 0 (an OS ephemeral port, the default). */
export function testPort() {
  const n = Number(process.env.SIM_TEST_PORT || 0);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : 0;
}

/** --port N on the command line -> SIM_TEST_PORT, so child tools (check-scene -> shoot) inherit it. */
export function usePortFlag(argv) {
  const i = argv.findIndex((a) => a === '--port' || a.startsWith('--port='));
  if (i < 0) return;
  const v = argv[i].includes('=') ? argv[i].split('=')[1] : argv[i + 1];
  if (!/^\d{2,5}$/.test(v || '')) { console.error(`--port: give a port number (got ${v})`); process.exit(2); }
  process.env.SIM_TEST_PORT = v;
}

/** server.listen on testPort(); a taken fixed port ends the run with a clear message. */
export async function listenOn(server) {
  const port = testPort();
  await new Promise((resolve, reject) => {
    server.once('error', (e) => reject(e.code === 'EADDRINUSE' ? new Error(`port ${port} is in use (SIM_TEST_PORT / --port)`) : e));
    server.listen(port, '127.0.0.1', resolve);
  }).catch((e) => { console.error(String(e.message || e)); process.exit(2); });
}

const SYSTEM_BROWSERS = [
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
];

function findCachedPlaywrightChromium() {
  const home = process.env.HOME || '';
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    home && path.join(home, '.cache', 'ms-playwright'),
    home && path.join(home, '.coauthor-pw', 'browsers'),
    '/ms-playwright',
  ].filter((d) => d && fs.existsSync(d));

  const subpaths = [
    ['chrome-headless-shell-linux64', 'chrome-headless-shell'],
    ['chrome-linux', 'headless_shell'],
    ['chrome-linux', 'chrome'],
    ['chrome-linux64', 'chrome'],
  ];

  for (const root of roots) {
    let entries;
    try { entries = fs.readdirSync(root); } catch { continue; }
    // Prefer chromium_headless_shell (newest revision first), then chromium
    const dirs = entries
      .filter((n) => /^(chromium_headless_shell|chromium)-\d+/.test(n))
      .sort((a, b) => {
        const aShell = a.startsWith('chromium_headless_shell') ? 0 : 1;
        const bShell = b.startsWith('chromium_headless_shell') ? 0 : 1;
        if (aShell !== bShell) return aShell - bShell;
        const aRev = Number(a.split('-').pop()) || 0;
        const bRev = Number(b.split('-').pop()) || 0;
        return bRev - aRev;
      });
    for (const d of dirs) {
      for (const parts of subpaths) {
        const candidate = path.join(root, d, ...parts);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

export function findSystemChromium() {
  const envBin = process.env.COAUTHOR_CHROMIUM || process.env.CHROMIUM_PATH;
  if (envBin && fs.existsSync(envBin)) return envBin;
  // Prefer Playwright's own cached headless shell ahead of /usr/bin/chromium:
  // on managed cloud VMs /usr/bin/chromium can apply /etc/chromium policies that block 127.0.0.1.
  const cached = findCachedPlaywrightChromium();
  if (cached) return cached;
  return SYSTEM_BROWSERS.find((p) => fs.existsSync(p)) || null;
}

function wrapPlaywright(mod, isCore) {
  if (!mod || !mod.chromium || typeof mod.chromium.launch !== 'function') return mod;
  const origLaunch = mod.chromium.launch.bind(mod.chromium);
  const sysBin = findSystemChromium();
  const withSys = (opts = {}) => {
    const args = Array.isArray(opts.args) ? [...opts.args] : [];
    if (!args.includes('--no-sandbox')) args.push('--no-sandbox');
    return { ...opts, executablePath: opts.executablePath || sysBin, args };
  };
  const chromium = new Proxy(mod.chromium, {
    get(target, prop, receiver) {
      if (prop !== 'launch') return Reflect.get(target, prop, receiver);
      return async (opts = {}) => {
        if ((isCore || process.env.COAUTHOR_CHROMIUM) && !opts.executablePath && sysBin) {
          return origLaunch(withSys(opts));
        }
        try {
          return await origLaunch(opts);
        } catch (err) {
          const msg = String(err?.message || err || '');
          if (!opts.executablePath && sysBin && /Executable doesn't exist|Failed to launch|sandbox|SUID/i.test(msg)) {
            return origLaunch(withSys(opts));
          }
          throw err;
        }
      };
    },
  });
  return new Proxy(mod, {
    get(target, prop, receiver) {
      if (prop === 'chromium') return chromium;
      return Reflect.get(target, prop, receiver);
    },
  });
}

// Where a Playwright install can hide: $PLAYWRIGHT_DIR, $HOME/.coauthor-pw (remote VMs),
// the project, the global npm root (`npm root -g`: nvm, volta, /usr/local, a prefix),
// and the usual global dirs. Supports both `playwright` and `playwright-core` (with
// automatic fallback to system `/usr/bin/chromium` + `--no-sandbox`). No NODE_PATH needed.
export function playwright() {
  const home = process.env.HOME || '/';
  const dirs = [
    process.env.PLAYWRIGHT_DIR,
    process.cwd(),
    KIT_ROOT,
    path.join(home, '.coauthor-pw'),
    path.join(home, '.coauthor-pw', 'node_modules'),
    '/usr/lib/node_modules',
    '/usr/local/lib/node_modules',
    path.join(home, '.local', 'lib', 'node_modules'),
  ].filter(Boolean);

  const tryPkg = (pkg) => {
    const isCore = pkg === 'playwright-core';
    const from = (dir) => () => createRequire(path.join(dir, 'x.js'))(pkg);
    const direct = (dir) => () => createRequire(import.meta.url)(path.join(dir, pkg));
    const load = [() => createRequire(import.meta.url)(pkg), ...dirs.map(from), ...dirs.map(direct)];
    for (const f of load) {
      try {
        const mod = f();
        if (mod) return wrapPlaywright(mod, isCore);
      } catch { /* next */ }
    }
    try {
      const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 }).trim();
      if (root) {
        const mod = createRequire(import.meta.url)(path.join(root, pkg));
        if (mod) return wrapPlaywright(mod, isCore);
      }
    } catch { /* none */ }
    return null;
  };

  return tryPkg('playwright') || tryPkg('playwright-core');
}
