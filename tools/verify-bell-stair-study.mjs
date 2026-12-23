import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--out');
if (arg < 0 || !process.argv[arg + 1]) throw new Error('Provide new --out directory');
const out = resolve(root, process.argv[arg + 1]), rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!rel || rel.startsWith('..') || /^[A-Za-z]:/.test(rel)) throw new Error('Output must be inside campaign evidence');
await mkdir(dirname(out), { recursive: true }); await mkdir(out);
const packetPath = 'tasks/campaign-refactor/review-2026-11-28/bell-stair-study.json';
const packet = JSON.parse(await readFile(resolve(root, packetPath))), plan = packet.stairPlan;
const sha = b => createHash('sha256').update(b).digest('hex');
const sources = [];
for (const path of ['tools/lib/interior-study.mjs', 'tools/lib/bell-stair-study.mjs', 'tools/build-campaign-interior-study.mjs',
  'tools/verify-bell-stair-study.mjs', packetPath, 'tasks/campaign-refactor/review-2026-11-28/bell-stair-study.html']) {
  sources.push({ path, sha256: sha(await readFile(resolve(root, path))) });
}
const report = { kind: 'isolated-keyboard-continuous-stair-study', startedAt: new Date().toISOString(),
  sources, sourceBindings: packet.sourceBindings, checks: [], samples: [], productionApproved: false,
  userReview: 'pending', artReview: 'pending', firstTimePlayers: 0,
  limits: ['Local structural walking preview, not Phaser production or Boss gameplay.',
    'Continuous XY and explicit layer seams; no height, climb animation, pendulum sweeps or occlusion.',
    'Only native key and pointer input changes preview state; state reads are observational.'] };
let browser;
const pass = (name, data = {}) => { report.checks.push({ name, status: 'PASS', ...data }); console.log('PASS ' + name); };
try {
  browser = await openBrowser(pathToFileURL(resolve(root, 'tasks/campaign-refactor/review-2026-11-28/bell-stair-study.html')).href,
    { width: 1440, height: 1100 });
  const snap = () => browser.read('window.__INTERIOR_STUDY__');
  const deadline = Date.now() + 10000;
  while (!(await snap())?.ready) { if (Date.now() > deadline) throw new Error('Load timeout'); await delay(40); }
  const focus = async () => {
    const r = await browser.read('(()=>{const r=document.getElementById("stage").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await browser.click(r.x, r.y);
  };
  await focus();
  const initial = await snap();
  assert.equal(initial.unitId, 'bell'); assert.equal(initial.layerId, 'ground'); assert.equal(initial.productionApproved, false);
  for (const b of packet.sourceBindings) assert.equal(sha(await readFile(resolve(root, b.path))), b.sha256, b.path);
  assert.deepEqual(plan.source, packet.proposal.source);
  pass('Bound three-layer candidate and pending approvals');

  function observe(before, after) {
    assert.equal(after.legal, true);
    const dt = after.simulationMs - before.simulationMs;
    const travel = Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) * after.world / plan.source.width;
    assert.ok(dt >= 0 && travel <= after.speedWorld * dt / 1000 + 1e-6, `No teleport: travel=${travel},dt=${dt}`);
    for (const c of after.crossings) {
      assert.ok(Math.hypot(c.toPosition.x - c.fromPosition.x, c.toPosition.y - c.fromPosition.y) * after.world / plan.source.width <= 4 + 1e-6);
      const seam = plan.walkConnections.find(t => t.id === c.id);
      assert.ok(seam); assert.equal(c.seamPosition.y, seam.at);
      assert.ok(c.seamPosition.x - after.halfImage >= seam.span[0] && c.seamPosition.x + after.halfImage <= seam.span[1]);
    }
    report.samples.push({ unitId: after.unitId, layerId: after.layerId, position: after.position, simulationMs: after.simulationMs,
      crossings: after.crossings.length, legal: after.legal });
  }
  async function tap(code, ms = 40) { const before = await snap(); await browser.tap(code, ms); const after = await snap(); observe(before, after); return after; }
  async function goAxis(axis, target) {
    let s = await snap(), stalled = 0; const end = Date.now() + 12000;
    while (Math.abs(target - s.position[axis]) > 0.8) {
      if (Date.now() > end) throw new Error(`Waypoint timeout ${axis}->${target} at ${JSON.stringify(s.position)}`);
      const diff = target - s.position[axis], last = s.position[axis];
      s = await tap(axis === 'x' ? (diff > 0 ? 'ArrowRight' : 'ArrowLeft') : (diff > 0 ? 'ArrowDown' : 'ArrowUp'),
        Math.max(12, Math.min(140, Math.abs(diff) * s.world / plan.source.width / s.speedWorld * 1000 - 4)));
      stalled = Math.abs(s.position[axis] - last) < 0.01 ? stalled + 1 : 0;
      if (stalled > 12) throw new Error(`Blocked waypoint ${axis}->${target} at ${JSON.stringify(s.position)}`);
    }
    return s;
  }
  async function go(x, y) { await goAxis('x', x); return goAxis('y', y); }
  const reset = async () => { await browser.tap('KeyR'); assert.deepEqual((await snap()).position, { x: 949, y: 699 }); };
  const noF = async () => {
    const before = await snap(); await tap('KeyF', 120); const after = await snap();
    assert.deepEqual(after.position, before.position); assert.equal(after.layerId, before.layerId);
    assert.deepEqual(after.transitionsTaken, before.transitionsTaken);
  };
  const route = [];
  for (const point of plan.routeWitness) {
    const s = await go(point.x, point.y); assert.equal(s.layerId, point.layerId);
    route.push({ target: point, observed: s });
    if (point.y === 625 && route.length < 8) {
      await noF(); await delay(180); assert.deepEqual((await snap()).position, s.position);
      assert.deepEqual(s.renderedFloorIds, ['bell-continuous-stair']);
      await browser.capture(resolve(out, '01-stair-middle.png'));
    }
    if (point.y === 590 && point.x === 949) await browser.capture(resolve(out, '02-half-arrival.png'));
  }
  assert.deepEqual((await snap()).transitionsTaken, ['ground-enter-stair', 'stair-enter-half', 'half-return-stair', 'stair-return-ground']);
  pass('Full ascent, upper loop and descent with continuous XY; middle stop and F refusal', { route });
  await reset(); await go(949, 625);
  const entered = await snap(); assert.equal(entered.layerId, 'stair');
  await tap('ArrowRight', 1000); const east = await snap();
  assert.equal(east.layerId, 'stair'); assert.ok(east.position.x <= 966 - east.halfImage + 1e-7);
  await tap('ArrowLeft', 1400); const west = await snap();
  assert.equal(west.layerId, 'stair'); assert.ok(west.position.x >= 933 + west.halfImage - 1e-7);
  assert.equal(west.crossings.length, 1); await noF();
  await browser.capture(resolve(out, '03-stair-side-refusal.png'));
  await go(949, 625); await go(949, 673); assert.equal((await snap()).layerId, 'ground');
  assert.deepEqual((await snap()).transitionsTaken, ['ground-enter-stair', 'stair-return-ground']);
  pass('Mid-stair sideways exits blocked; reversal returns continuously to ground', { east, west });

  await reset(); await go(949, 673); await go(880, 673); await go(880, 560); await go(949, 560);
  assert.equal((await snap()).layerId, 'ground'); await noF();
  await go(949, 602); assert.equal((await snap()).layerId, 'ground'); await noF();
  await tap('ArrowDown', 1000); const beneath = await snap();
  assert.equal(beneath.layerId, 'ground'); assert.equal(beneath.crossings.length, 0);
  assert.ok(beneath.position.y <= 611 - beneath.halfImage + 1e-7);
  await browser.capture(resolve(out, '04-under-platform-no-layer-jump.png'));
  pass('Ground beneath upper seam cannot enter stairs or half at the same XY', { beneath });

  await reset(); await go(949, 590); await go(970, 560); await tap('ArrowRight', 1000);
  const upperEdge = await snap(); assert.equal(upperEdge.layerId, 'half'); assert.ok(upperEdge.position.x <= 984 - upperEdge.halfImage + 1e-7);
  assert.equal(upperEdge.crossings.length, 2); await noF();
  await go(949, 590); await go(949, 608); await go(949, 590); await go(949, 608); await go(949, 660);
  assert.deepEqual((await snap()).transitionsTaken, ['ground-enter-stair', 'stair-enter-half', 'half-return-stair',
    'stair-enter-half', 'half-return-stair', 'stair-return-ground']);
  pass('Upper void remains blocked and repeated seam reversal has exact layer sequence', { upperEdge });

  async function selectPhase(id) {
    const before = await snap(), index = id === 'none' ? 0 : packet.spacePlan.phases.findIndex(p => p.id === id) + 1;
    const r = await browser.read('(()=>{const r=document.getElementById("phase").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await browser.click(r.x, r.y);
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    for (let i = 0; i < index; i++) await browser.tap('ArrowDown', 20);
    await browser.tap('Enter', 20); await focus();
    const after = await snap(); assert.equal(after.spacePhase, id === 'none' ? null : id);
    assert.deepEqual(after.position, before.position); assert.equal(after.layerId, before.layerId);
  }
  await reset(); await go(949, 646); await selectPhase('first-high'); assert.equal((await snap()).envelopeContact, false);
  await selectPhase('first-cleared'); await go(949, 632);
  await selectPhase('second-high'); assert.equal((await snap()).envelopeContact, false);
  await selectPhase('second-cleared'); await go(949, 612);
  await selectPhase('third-low'); assert.equal((await snap()).envelopeContact, false);
  await browser.capture(resolve(out, '06-third-wait-envelope.png'));
  await go(949, 608); const badWait = await snap(); assert.equal(badWait.envelopeContact, true);
  await browser.capture(resolve(out, '07-old-wait-conflict.png')); await go(949, 612);
  await selectPhase('last-cleared'); await go(949, 590); await go(939, 590); await go(939, 591);
  await browser.capture(resolve(out, '08-slot-side-reference.png'));
  pass('Manual phase overlay keeps position; third-sweep footprint rejects old y608 wait', { badWait, finalSpacing: await snap() });
  await reset(); await go(949, 673); await go(880, 673); await go(880, 560); await go(949, 602);
  await selectPhase('third-low'); assert.equal((await snap()).layerId, 'ground'); assert.equal((await snap()).envelopeContact, false);
  pass('Projected sweep excludes ground despite overlapping XY');
  await selectPhase('none');

  await reset(); await go(949, 625); await browser.key('ArrowUp', true); await delay(70);
  await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 28, y: 100, button: 'left', clickCount: 1 });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 28, y: 100, button: 'left', clickCount: 1 });
  const blurred = await snap(); await delay(200); assert.deepEqual((await snap()).position, blurred.position);
  assert.deepEqual((await snap()).keys, []); await browser.key('ArrowUp', false); await focus();
  await reset(); assert.equal((await snap()).crossings.length, 0);
  await browser.metrics(390, 844); assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  await browser.capture(resolve(out, '05-narrow-layout.png'));
  pass('Blur releases held walking, reset returns ground and narrow layout fits');
  assert.deepEqual(browser.errors, []); pass('Zero browser diagnostics'); report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1;
  if (browser) try { report.failureState = await browser.read('window.__INTERIOR_STUDY__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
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
