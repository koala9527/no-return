import fs from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--out');
assert.ok(arg >= 0 && process.argv[arg + 1], 'Fresh --out required');
const out = resolve(root, process.argv[arg + 1]);
const rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
assert.ok(rel && !rel.startsWith('..') && !/^[A-Za-z]:/.test(rel));
await fs.mkdir(dirname(out), { recursive: true }); await fs.mkdir(out);
const page = 'tasks/campaign-refactor/review-2026-11-28/bell-direct-release-review.html';
const packetPath = page.replace('.html', '.json');
const packet = JSON.parse(await fs.readFile(resolve(root, packetPath)));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { status: 'RUNNING', startedAt: new Date().toISOString(), checks: [], sources: [], sourceBindings: packet.sourceBindings,
  productionApproved: false, firstTimePlayers: 0, userReview: 'pending', artReview: 'pending',
  limits: ['Native input for first-swing review UI only, not player-controlled encounter.', 'Geometry, support and collision must be assessed in separate scoped evidence.'] };
for (const path of [page, packetPath, 'tools/build-bell-direct-release-review.mjs', 'tools/verify-bell-direct-release-review.mjs']) {
  report.sources.push({ path, sha256: sha(await fs.readFile(resolve(root, path))) });
}
let browser;
const pass = (name, detail = {}) => { report.checks.push({ name, pass: true, ...detail }); console.log('PASS ' + name); };
try {
  for (const b of packet.sourceBindings) assert.equal(sha(await fs.readFile(resolve(root, b.path))), b.sha256, b.path);
  browser = await openBrowser(pathToFileURL(resolve(root, page)).href, { width: 1500, height: 1260 });
  const snap = () => browser.read('window.__BELL_DIRECT_RELEASE__');
  const wait = async predicate => { const end = Date.now() + 6000; while (Date.now() < end) { const s = await snap(); if (predicate(s)) return s; await delay(25); } throw Error('Timeout: ' + JSON.stringify(await snap())); };
  const click = async id => { const p = await browser.read(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`); await browser.click(p.x, p.y); };
  const initial = await wait(s => s?.ready);
  assert.equal(initial.productionApproved, false); assert.equal(initial.independentFirstSwingOnly, true);
  assert.equal(initial.timeMs, 0); assert.equal(initial.targetsReachable, true);
  assert.equal(new Set(initial.movingIds).size, initial.movingIds.length);
  await browser.capture(resolve(out, '01-seated-lap.png'));
  pass('Bound first-swing candidate displays one fixed profile and all component IDs', { initial });
  await click('release'); const atRelease = await snap();
  assert.equal(atRelease.timeMs, packet.plan.releaseTimeMs); assert.deepEqual(atRelease.head, initial.head);
  assert.deepEqual(atRelease.pivot, initial.pivot); assert.equal(atRelease.grip.closed, true);
  await browser.tap('ArrowRight', 20); const after = await snap();
  assert.ok(after.timeMs > atRelease.timeMs); assert.notDeepEqual(after.head, initial.head);
  assert.deepEqual(after.pivot, initial.pivot); assert.deepEqual(after.dimensions, initial.dimensions);
  assert.equal(after.grip.closed, false); assert.deepEqual(after.movingIds, initial.movingIds);
  pass('Native seek crosses direct release with fixed pivot, unchanged lengths and persistent assembly', { atRelease, after });
  await browser.tap('KeyR', 20); await browser.tap('Space', 20);
  await wait(s => s.timeMs >= 350); await browser.tap('Space', 20);
  const paused = await snap(); assert.equal(paused.running, false); await delay(160);
  assert.equal((await snap()).timeMs, paused.timeMs);
  await browser.tap('Space', 20); const ended = await wait(s => s.timeMs === s.durationMs && !s.running);
  assert.equal(ended.events.filter(e => e.id === 'release-crossed').length, 1);
  assert.deepEqual(ended.pivot, initial.pivot); assert.deepEqual(ended.dimensions, initial.dimensions);
  assert.deepEqual(ended.movingIds, initial.movingIds); assert.deepEqual(ended.staticIds, initial.staticIds);
  await browser.capture(resolve(out, '02-first-sweep-end.png'));
  pass('Real-time playback freezes on pause then reaches first-swing end with one release event', { paused, ended });
  await click('reset'); await click('play'); await wait(s => s.timeMs > 100);
  await browser.click(15, 15); const blurred = await snap(); assert.equal(blurred.running, false);
  await delay(120); assert.equal((await snap()).timeMs, blurred.timeMs);
  await browser.metrics(390, 844); assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  assert.deepEqual(browser.errors, []); await browser.capture(resolve(out, '03-narrow-review.png'));
  pass('Focus loss pauses playback and narrow layout has no diagnostics', { blurred });
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); process.exitCode = 1; console.error(report.error);
  if (browser) try { report.failureState = await browser.read('window.__BELL_DIRECT_RELEASE__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
} finally {
  if (browser) { report.browserDiagnostics = browser.errors; try { await browser.close(); } catch (e) { report.cleanupError = String(e); report.status = 'FAIL'; process.exitCode = 1; } report.launchInfo = browser.launchInfo; }
  report.endedAt = new Date().toISOString(); await fs.writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, out }));
}
