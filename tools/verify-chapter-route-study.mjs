import fs from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), arg = process.argv.indexOf('--out');
assert.ok(arg >= 0 && process.argv[arg + 1], 'Fresh --out required');
const out = resolve(root, process.argv[arg + 1]), rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
assert.ok(rel && !rel.startsWith('..') && !/^[A-Za-z]:/.test(rel));
await fs.mkdir(dirname(out), { recursive: true }); await fs.mkdir(out);
const page = 'tasks/campaign-refactor/review-2026-11-28/chapter-route-study.html', packetPath = page.replace('.html', '.json');
const packet = JSON.parse(await fs.readFile(resolve(root, packetPath))), sha = b => createHash('sha256').update(b).digest('hex');
const report = { status: 'RUNNING', startedAt: new Date().toISOString(), checks: [], observations: [], sourceBindings: packet.sourceBindings, sources: [],
  productionApproved: false, userReview: 'pending', artReview: 'pending', firstTimePlayers: 0,
  limits: ['Native walking input on unapproved whole-chapter topology only; no position/time/layer injection.', 'No boss victories, keys, save progress, final art or occlusion approval.'] };
for (const path of [page, packetPath, 'tools/build-chapter-route-study.mjs', 'tools/verify-chapter-route-study.mjs']) report.sources.push({ path, sha256: sha(await fs.readFile(resolve(root, path))) });
let browser, previous;
const pass = (name, detail = {}) => { report.checks.push({ name, pass: true, ...detail }); console.log('PASS ' + name); };
try {
  for (const b of packet.sourceBindings) assert.equal(sha(await fs.readFile(resolve(root, b.path))), b.sha256, b.path);
  browser = await openBrowser(pathToFileURL(resolve(root, page)).href, { width: 1500, height: 1200 });
  const snap = () => browser.read('window.__CHAPTER_ROUTE_STUDY__');
  const wait = async (predicate, label) => { const end = Date.now() + 12000; while (Date.now() < end) { const s = await snap(); if (predicate(s)) return s; await delay(25); } throw Error('Timeout ' + label); };
  const click = async id => { const p = await browser.read(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`); await browser.click(p.x, p.y); };
  const initial = await wait(s => s?.ready, 'images/session ready');
  assert.equal(initial.imageLoaded, 1254); assert.equal(initial.spriteLoaded, 512); assert.equal(initial.bodyHalfWorld, 22);
  assert.equal(initial.legal, true); assert.equal(initial.campaignFactsWritten, false); assert.equal(initial.productionApproved, false);
  await click('stage'); await browser.tap('KeyF', 20); assert.equal((await snap()).gateOpen, initial.gateOpen);
  pass('Bound image, full44 source movement, continuous chapter model and no remote gate use', { initial });
  await browser.tap('KeyP', 20); const paused = await snap(); await browser.tap('ArrowUp', 160);
  const held = await snap(); assert.deepEqual(held.position, paused.position); assert.equal(held.timeMs, paused.timeMs);
  await click('pause'); pass('Pause freezes chapter motion and clock', { paused });
  const observe = async () => {
    const s = await snap(); assert.equal(s.legal, true); assert.equal(s.campaignFactsWritten, false);
    assert.ok(s.surfaceWalk.totalDistanceWorld <= s.surfaceWalk.totalBudgetWorld + 1e-5);
    if (previous) {
      const delta = Math.hypot(s.position.x - previous.position.x, s.position.y - previous.position.y) * s.worldPerImage;
      assert.ok(delta <= (s.timeMs - previous.timeMs) / 1000 * 200 + 1e-5, 'No teleport or speed boost');
    }
    report.observations.push({ timeMs: s.timeMs, position: s.position, layerId: s.layerId, height: s.surfaceWalk.centerHeightWorld,
      distance: s.surfaceWalk.totalDistanceWorld, budget: s.surfaceWalk.totalBudgetWorld, gateOpen: s.gateOpen, visits: s.visits });
    previous = s; return s;
  };
  async function axis(key, target) {
    let s = await observe(), stalls = 0;
    const deadline = Date.now() + Math.max(15000, Math.abs(s.position[key] - target) * s.worldPerImage / 200 * 1800);
    while (Math.abs(s.position[key] - target) > .3) {
      if (Date.now() > deadline) throw Error('Route timeout ' + key + ':' + target + ' at ' + JSON.stringify(s.position));
      const difference = target - s.position[key], old = s.position[key];
      const code = key === 'x' ? difference > 0 ? 'ArrowRight' : 'ArrowLeft' : difference > 0 ? 'ArrowDown' : 'ArrowUp';
      // Let the real three-frame acceleration decay before short corrections.
      // Immediate consecutive taps can remain at steady speed and oscillate
      // across a sub-frame waypoint tolerance. Do not relax geometry or inject XY.
      const fine = Math.abs(difference) < 2;
      if (fine) await delay(60);
      await browser.tap(code, fine ? 12 : Math.max(15, Math.min(350, Math.abs(difference) * s.worldPerImage / 200 * 1000 - 15)));
      if (fine) await delay(60);
      s = await observe(); stalls = Math.abs(old - s.position[key]) < 1e-5 ? stalls + 1 : 0;
      if (stalls > 12) throw Error('Blocked route ' + key + ':' + target + ' at ' + JSON.stringify(s.position));
    }
    return s;
  }
  let screenshot = 0;
  assert.ok(Array.isArray(packet.plan.runtimeItinerary) && packet.plan.runtimeItinerary.length > 0);
  for (const leg of packet.plan.runtimeItinerary) {
    console.log('ROUTE ' + leg.id);
    for (const waypoint of leg.waypoints) { await axis('x', waypoint[0]); await axis('y', waypoint[1]); }
    if (leg.probeClosedGate) {
      const before = await observe(), gate = packet.plan.dynamicGate;
      assert.equal(before.gateOpen, false);
      assert.ok(before.position.x > gate.bounds[0] + gate.bounds[2]);
      await browser.tap('ArrowLeft', 800); const blocked = await observe();
      assert.ok(blocked.position.x < before.position.x);
      assert.ok(blocked.position.x - 22 / blocked.worldPerImage >= gate.bounds[0] + gate.bounds[2] - 1e-6);
      assert.ok(blocked.blockedSteps > before.blockedSteps);
      await axis('x', gate.unlockPoint[0]); await axis('y', gate.unlockPoint[1]);
      pass('Closed experimental side gate independently blocks full44 foot', { before: before.position, blocked: blocked.position });
    }
    if (leg.action === 'toggle-gate') { const before = await snap(); await browser.tap('KeyF', 25); const after = await observe(); assert.notEqual(after.gateOpen, before.gateOpen); }
    const arrived = await observe();
    if (leg.expectedLayer) assert.equal(arrived.layerId, leg.expectedLayer, leg.id);
    if (leg.expectedVisit) assert.ok(arrived.visits.includes(leg.expectedVisit), leg.id);
    if (leg.capture !== false) await browser.capture(resolve(out, `${String(++screenshot).padStart(2, '0')}-${leg.id}.png`));
    pass('Continuous native route ' + leg.id, { position: arrived.position, layerId: arrived.layerId, visits: arrived.visits, gateOpen: arrived.gateOpen });
  }
  const final = await snap();
  for (const id of packet.plan.requiredVisitIds ?? packet.plan.landmarks.map(l => l.id)) assert.ok(final.visits.includes(id), 'Unvisited ' + id);
  assert.ok(final.transitionsTaken.includes('ground-enter-stair')); assert.ok(final.transitionsTaken.includes('stair-enter-half'));
  assert.ok(final.transitionsTaken.includes('half-return-stair')); assert.ok(final.transitionsTaken.includes('stair-return-ground'));
  pass('Main route, branch and bell ascent/descent retain a single continuous player', { final });
  await click('overview'); assert.equal((await snap()).overview, true); await browser.capture(resolve(out, '90-whole-map.png'));
  await browser.metrics(390, 844); assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  const beforeReset = await snap(); await click('reset'); const reset = await snap(); assert.deepEqual(reset.position, initial.position); assert.equal(reset.gateOpen, initial.gateOpen);
  assert.equal(reset.campaignFactsWritten, false); assert.deepEqual(browser.errors, []); await browser.capture(resolve(out, '91-narrow-reset.png'));
  pass('Overview, narrow layout and reset preserve candidate-only state with zero diagnostics', { beforeReset: beforeReset.position, reset });
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1;
  if (browser) try { report.failureState = await browser.read('window.__CHAPTER_ROUTE_STUDY__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
} finally {
  if (browser) { report.browserDiagnostics = browser.errors; try { await browser.close(); } catch (e) { report.cleanupError = String(e); report.status = 'FAIL'; process.exitCode = 1; } report.launchInfo = browser.launchInfo; }
  report.endedAt = new Date().toISOString(); await fs.writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, observations: report.observations.length, out }));
}
