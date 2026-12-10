#!/usr/bin/env node
// setup-remote-browser.mjs — fast, zero-sudo Playwright + Chromium setup for
// cloud/remote VMs (e.g. Gemini Tasks: Node 18, /tmp noexec, system /usr/bin/chromium).
//
// Installs playwright-core into $HOME/.coauthor-pw (pinned to 1.52.0 on Node 18),
// reuses pre-installed system Chromium when present (no 150 MB download), and runs
// a 1-second screenshot smoke test so shoot.mjs, sim-layout.mjs, motion-probe.mjs,
// check-scene.mjs and slide-shots.mjs work automatically.
//
// Usage: node tools/operator/setup-remote-browser.mjs

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { playwright, findSystemChromium } from '../sim-test/lib/serve.mjs';

async function smokeTest(pw) {
  // Test against a real 127.0.0.1 HTTP server (not just setContent) so we catch
  // managed /etc/chromium policies that block localhost navigation.
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><h1 style="font-family:sans-serif">CoAuthor OK</h1>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  let browser;
  try {
    browser = await pw.chromium.launch();
    const page = await browser.newPage({ viewport: { width: 320, height: 120 } });
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 15000 });
    const png = await page.screenshot({ type: 'png' });
    if (!png || png.length < 200) throw new Error('Empty screenshot buffer');
    return png.length;
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
}

function runCmd(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) {
    throw new Error(`Command failed (${r.status}): ${cmd} ${args.join(' ')}`);
  }
}

async function main() {
  const sysBin = findSystemChromium();
  const existing = playwright();
  if (existing) {
    try {
      const bytes = await smokeTest(existing);
      console.log(`READY: Playwright + Chromium OK (${sysBin || 'bundled'}, ${bytes} B test PNG)`);
      return;
    } catch (err) {
      console.log(`Existing Playwright failed smoke test (${err.message}); installing local playwright-core...`);
    }
  }

  const home = process.env.HOME;
  if (!home) {
    console.error('HOME is not set; cannot install playwright-core.');
    process.exit(1);
  }

  const pwDir = path.join(home, '.coauthor-pw');
  fs.mkdirSync(pwDir, { recursive: true });
  const pkgJson = path.join(pwDir, 'package.json');
  if (!fs.existsSync(pkgJson)) {
    fs.writeFileSync(pkgJson, JSON.stringify({ name: 'coauthor-remote-pw', private: true }, null, 2) + '\n');
  }

  const nodeMajor = Number((process.versions.node || '18').split('.')[0]) || 18;
  const pkgSpec = nodeMajor < 20 ? 'playwright-core@1.52.0' : 'playwright-core';
  console.log(`Installing ${pkgSpec} into ${pwDir} (Node ${process.versions.node})...`);
  runCmd('npm', ['install', '--no-audit', '--no-fund', '--silent', pkgSpec], { cwd: pwDir });

  if (!sysBin) {
    const browsersDir = path.join(pwDir, 'browsers');
    console.log(`No system Chromium found; installing chromium-headless-shell into ${browsersDir}...`);
    const cli = path.join(pwDir, 'node_modules', '.bin', 'playwright-core');
    runCmd(cli, ['install', 'chromium-headless-shell'], {
      cwd: pwDir,
      env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersDir },
    });
  } else {
    console.log(`Reusing system Chromium at ${sysBin} (skipping browser download).`);
  }

  const binNow = findSystemChromium();
  const loaded = playwright();
  if (!loaded) {
    console.error(`Installed ${pkgSpec} into ${pwDir}, but serve.mjs could not load it.`);
    process.exit(1);
  }
  try {
    const bytes = await smokeTest(loaded);
    console.log(`READY: Playwright + Chromium OK (${binNow || 'headless-shell'}, ${bytes} B test PNG)`);
    return;
  } catch (err) {
    // If /usr/bin/chromium failed (e.g. ERR_BLOCKED_BY_ADMINISTRATOR on 127.0.0.1), download Playwright's own headless shell
    if (binNow && !binNow.includes('ms-playwright') && !binNow.includes('.coauthor-pw')) {
      console.log(`System browser at ${binNow} failed localhost check (${err.message}); installing chromium-headless-shell...`);
      const browsersDir = path.join(pwDir, 'browsers');
      const cli = path.join(pwDir, 'node_modules', '.bin', 'playwright-core');
      runCmd(cli, ['install', 'chromium-headless-shell'], {
        cwd: pwDir,
        env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersDir },
      });
      const bytes = await smokeTest(playwright());
      console.log(`READY: Playwright + Chromium OK (${findSystemChromium() || 'headless-shell'}, ${bytes} B test PNG)`);
      return;
    }
    throw err;
  }
}

main().catch((err) => {
  console.error(`SETUP FAILED: ${err.message}`);
  process.exit(1);
});
