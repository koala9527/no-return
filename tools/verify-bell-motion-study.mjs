import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const index = process.argv.indexOf('--out');
if (index < 0 || !process.argv[index + 1]) throw new Error('Provide fresh --out directory');
const out = resolve(root, process.argv[index + 1]), rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!rel || rel.startsWith('..') || /^[A-Za-z]:/.test(rel)) throw new Error('Output must be inside campaign evidence');
await mkdir(dirname(out), { recursive: true }); await mkdir(out);
const htmlPath = 'tasks/campaign-refactor/review-2026-11-28/bell-motion-study.html';
const packetPath = htmlPath.replace('.html', '.json'), packet = JSON.parse(await readFile(resolve(root, packetPath)));
const sha = b => createHash('sha256').update(b).digest('hex');
const report = { kind: 'isolated-native-keyboard-bell-motion-diagnostic', startedAt: new Date().toISOString(),
  sourceBindings: packet.sourceBindings, sources: [], checks: [], samples: [], status: 'RUNNING',
  productionApproved: false, userReview: 'pending', artReview: 'pending', firstTimePlayers: 0,
  limits: ['Prescribed kinematics and hypothetical body/structural heights; not dynamics, production physics or human playtest.',
    '200world/s image-plane speed; no slope speed correction or production acceleration.',
    'Native CDP key/pointer inputs only. Getter reads do not place actors, change layer, phase or time.',
    'Diagnostic bounds may over-report; zero candidates is not acceptance of assets, animation or whole encounter.'] };
for (const p of [htmlPath, packetPath, 'tools/verify-bell-motion-study.mjs']) report.sources.push({ path: p, sha256: sha(await readFile(resolve(root, p))) });
let browser;
const pass = (name, data = {}) => { report.checks.push({ name, status: 'PASS', ...data }); console.log('PASS ' + name); };
try {
  browser = await openBrowser(pathToFileURL(resolve(root, htmlPath)).href, { width: 1440, height: 1250 });
  const snap = () => browser.read('window.__BELL_MOTION_STUDY__');
  const wait = async (predicate, label, timeout = 16000) => {
    const until = Date.now() + timeout;
    while (Date.now() < until) { const s = await snap(); if (predicate(s)) return s; await delay(20); }
    throw new Error('Timeout: ' + label + '; state=' + JSON.stringify(await snap()));
  };
  const click = async id => {
    const p = await browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await browser.click(p.x, p.y);
  };
  await wait(s => s?.ready, 'load'); await click('stage');
  const initial = await snap();
  assert.equal(initial.layerId, 'ground'); assert.deepEqual(initial.position, { x: 949, y: 699 });
  assert.equal(initial.productionApproved, false); assert.equal(initial.assemblyDiagnosticsConfigured, true);
  assert.equal(packet.userReview, 'pending'); assert.equal(packet.artReview, 'pending');
  for (const b of packet.sourceBindings) assert.equal(sha(await readFile(resolve(root, b.path))), b.sha256, b.path);
  pass('Bound motion, full assembly and unapproved source packet', { initial });

  function observe(before, after) {
    assert.equal(after.legal, true);
    const dt = after.simulationMs - before.simulationMs;
    const distance = Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) * after.worldPerImage;
    assert.ok(dt >= -1e-8 && distance <= 200 * dt / 1000 + 1e-6, `No teleport ${distance} over ${dt}`);
    report.samples.push({ position: after.position, layerId: after.layerId, simulationMs: after.simulationMs, clockMs: after.clockMs,
      head: after.mechanism.head, pivot: after.mechanism.pivot, legal: after.legal, exposureSteps: after.exposureSteps,
      assemblyExposureSteps: after.assemblyExposureSteps, crossings: after.crossingsWithTime.length });
  }
  const tap = async (code, ms = 25) => { const before = await snap(); await browser.tap(code, ms); const after = await snap(); observe(before, after); return after; };
  async function axis(key, target) {
    let s = await snap(), stalls = 0; const deadline = Date.now() + 12000;
    while (Math.abs(target - s.position[key]) > .75) {
      if (Date.now() > deadline) throw new Error(`Waypoint timeout ${key}=${target}`);
      const before = s, diff = target - s.position[key];
      s = await tap(key === 'x' ? diff > 0 ? 'ArrowRight' : 'ArrowLeft' : diff > 0 ? 'ArrowDown' : 'ArrowUp',
        Math.max(12, Math.min(100, Math.abs(diff) * s.worldPerImage / 200 * 1000 - 8)));
      stalls = Math.abs(s.position[key] - before.position[key]) < .001 ? stalls + 1 : 0;
      if (stalls > 16) throw new Error(`Blocked waypoint ${key}=${target}; at ${JSON.stringify(s.position)}`);
    }
    return s;
  }
  async function go(x, y) { await axis('x', x); return axis('y', y); }
  const reset = async () => { await browser.tap('KeyR', 20); const s = await snap(); assert.equal(s.clockMs, 0); assert.equal(s.motionRunning, false); assert.deepEqual(s.position, { x: 949, y: 699 }); assert.equal(s.crossingsWithTime.length, 0); };
  const start = async () => { const before = await snap(); await browser.tap('Space', 20); const s = await snap(); assert.deepEqual(s.position, before.position); assert.equal(s.motionRunning, true); };

  await go(949, 646); await start(); const waiting = await snap();
  await wait(s => s.clockMs >= 3850, 'first two sweeps while stationary');
  const stopped = await snap(); assert.deepEqual(stopped.position, waiting.position); assert.equal(stopped.exposureSteps, 0); assert.equal(stopped.assemblyExposureSteps, 0);
  await browser.capture(resolve(out, '01-lower-wait.png'));
  await go(949, 616); assert.ok((await snap()).clockMs < 5650, 'Arrive within upper staging hold');
  await wait(s => s.clockMs >= 9500, 'entire carrier parks north');
  await go(949, 596); await go(963, 596); await go(963, 595);
  const atSlot = await snap(); assert.equal(atSlot.layerId, 'half'); assert.equal(atSlot.exposureSteps, 0); assert.equal(atSlot.assemblyExposureSteps, 0);
  assert.ok(Math.abs(atSlot.mechanism.pivot.y - 560) < 1e-7); await browser.capture(resolve(out, '02-slot-side-no-action.png'));
  await go(949, 595); await go(949, 616);
  const returned = await snap(); assert.ok(returned.clockMs < 13300); assert.equal(returned.exposureSteps, 0); assert.equal(returned.assemblyExposureSteps, 0);
  for (const c of returned.crossingsWithTime.filter(c => c.timeBefore > 0)) assert.ok(c.timeAfter > c.timeBefore && c.timeAfter - c.timeBefore <= 1000 / 60 + 1e-6);
  pass('Stationary sweeps, timed approach and return with continuous clock and zero diagnostic candidates', { waiting, atSlot, returned });

  await click('pause'); const paused = await snap(); assert.equal(paused.paused, true);
  await browser.key('ArrowDown', true); await delay(160); const held = await snap();
  assert.equal(held.clockMs, paused.clockMs); assert.deepEqual(held.position, paused.position); await browser.key('ArrowDown', false);
  await click('pause'); assert.equal((await snap()).paused, false); await wait(s => s.clockMs >= 13300, 'finish and hold');
  const finished = await snap(); assert.equal(finished.motionRunning, false); await delay(90); assert.equal((await snap()).clockMs, 13300);
  await go(949, 699); pass('Mouse pause freezes motion and walking; resume reaches terminal hold and descends', { paused, finished });

  await reset(); await go(949, 600); await start();
  await wait(s => s.clockMs >= 6880, 'third swing on half');
  await browser.capture(resolve(out, '03-half-third-contact.png')); await wait(s => s.clockMs >= 7250, 'third swing finishes contact');
  const upper = await snap(); assert.equal(upper.layerId, 'half'); assert.ok(upper.exactEndpointSteps > 0); assert.ok(upper.exposureSteps > 0); assert.ok(upper.assemblyExposureSteps > 0);
  pass('Same moving head contacts full upper-layer body without phase or layer immunity', { upper });

  await reset(); await go(949, 604); await start(); await wait(s => s.clockMs >= 7500, 'head clears before guide');
  await browser.tap('KeyP', 20); const early = await snap();
  assert.equal(early.paused, true); assert.equal(early.exactContact, false);
  assert.ok(early.clockMs < 7900); assert.ok(early.lastAssemblyExposure.componentIds.some(id => id.startsWith('guide-')));
  await browser.capture(resolve(out, '06-head-clear-guide-blocked.png'));
  assert.ok(early.recentAssemblyExposure.at(-1).componentIds.some(id => id.startsWith('guide-')));
  await browser.tap('KeyP', 20); await go(949, 646); await wait(s => s.clockMs >= 9500, 'guide retreat and retained history');
  const afterRetreat = await snap(); assert.equal(afterRetreat.lastAssemblyExposure.possibleExposure, false);
  assert.ok(afterRetreat.recentAssemblyExposure.length > 0 && afterRetreat.recentAssemblyExposure.length <= 24);
  assert.ok(afterRetreat.recentAssemblyExposure.some(e => e.componentIds.some(id => id.startsWith('guide-'))));
  pass('Head clearance does not clear guide exposure; component history survives retreat', { early, afterRetreat });

  await reset(); await go(949, 660); await start(); await go(949, 600);
  const crossedDuringSwing = await snap(); assert.equal(crossedDuringSwing.layerId, 'half');
  assert.equal(crossedDuringSwing.crossingsWithTime.length, 2);
  for (const c of crossedDuringSwing.crossingsWithTime) assert.ok(c.timeBefore > 0 && c.timeAfter > c.timeBefore);
  assert.ok(crossedDuringSwing.clockMs > 1200 && crossedDuringSwing.clockMs < 2600);
  assert.ok(crossedDuringSwing.assemblyExposureSteps > 0, 'Unsafe approach must retain its earlier assembly exposure');
  pass('Both seams crossed during active swings preserve time and accumulated exposure', { crossedDuringSwing });

  await reset(); await go(949, 673); await go(880, 673); await go(880, 560); await go(949, 560); await go(949, 600);
  assert.equal((await snap()).layerId, 'ground'); await start(); await wait(s => s.clockMs >= 6880, 'third swing above ground');
  await browser.capture(resolve(out, '04-ground-under-same-sweep.png')); await wait(s => s.clockMs >= 7250, 'ground observation');
  const lower = await snap(); assert.equal(lower.layerId, 'ground'); assert.equal(lower.crossingsWithTime.length, 0);
  assert.equal(lower.exactEndpointSteps, 0); assert.equal(lower.exposureSteps, 0); assert.equal(lower.assemblyExposureSteps, 0);
  assert.equal(lower.visibleUpperMechanism, true); assert.ok(lower.renderedMovingComponentIds.includes('guide-0--48'));
  pass('Ground at same XY remains physically separated while upper components stay visible', { lower });

  await reset(); await go(949, 646); await start(); await browser.key('ArrowUp', true); await delay(70);
  await browser.click(24, 190); const blurred = await snap(); assert.equal(blurred.paused, true); assert.deepEqual(blurred.keys, []);
  await delay(160); assert.deepEqual((await snap()).position, blurred.position); assert.equal((await snap()).clockMs, blurred.clockMs);
  await browser.key('ArrowUp', false); await click('stage'); await browser.tap('KeyP', 20);
  const resumed = await snap(); assert.equal(resumed.paused, false); await wait(s => s.clockMs > resumed.clockMs + 50, 'keyboard resume');
  await reset(); await browser.metrics(390, 844); assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  await browser.capture(resolve(out, '05-narrow-layout.png'));
  pass('Blur releases held input and freezes clock; keyboard resume, reset and narrow layout work', { blurred });
  assert.deepEqual(browser.errors, []); pass('Zero browser diagnostics'); report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1;
  if (browser) try { report.failureState = await browser.read('window.__BELL_MOTION_STUDY__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
} finally {
  if (browser) {
    report.browserErrors = browser.errors;
    try { await browser.close(); } catch (error) { report.cleanupError = String(error); report.status = 'FAIL'; process.exitCode = 1; }
    report.launchInfo = browser.launchInfo;
  }
  report.endedAt = new Date().toISOString();
  await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, samples: report.samples.length, out: relative(root, out) }));
}
