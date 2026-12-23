import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outArg = process.argv.indexOf('--out');
if (outArg < 0 || !process.argv[outArg + 1]) throw new Error('Provide a new --out evidence directory');
const out = resolve(root, process.argv[outArg + 1]);
const evidenceRoot = resolve(root, 'tasks/campaign-refactor/evidence');
if (!out.startsWith(evidenceRoot + '\\') && !out.startsWith(evidenceRoot + '/')) throw new Error('Output must be inside campaign evidence');
await mkdir(dirname(out), { recursive: true });
await mkdir(out); // Never overwrite an earlier success or failure.
const proposal = JSON.parse(await readFile(resolve(root, 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json')));
const packet = JSON.parse(await readFile(resolve(root, 'tasks/campaign-refactor/review-2026-11-28/interior-study.json')));
const sha = b => createHash('sha256').update(b).digest('hex');
const sources = [];
for (const path of ['tools/lib/interior-study.mjs', 'tools/build-campaign-interior-study.mjs', 'tools/verify-campaign-interior-study.mjs',
  'tasks/campaign-refactor/review-2026-11-28/interior-study.html', 'tasks/campaign-refactor/review-2026-11-28/interior-study.json']) {
  sources.push({ path, sha256: sha(await readFile(resolve(root, path))) });
}
const report = { kind: 'isolated-headless-local-structure-study', startedAt: new Date().toISOString(),
  sources, sourceBindings: packet.sourceBindings, checks: [], routeWitnesses: [], productionApproved: false,
  userReview: 'pending', artReview: 'pending', firstTimePlayers: 0,
  limits: ['Real browser keyboard input in a separate local structural study, not the Phaser chapter.',
    'No gameplay position mutation, teleport test hook, human approval, production spawn, combat or occlusion.',
    'F is explicit stair endpoint mapping, not continuous climbing. World6144 remains hypothetical.'] };
let browser;
const check = (name, data = {}) => { report.checks.push({ name, status: 'PASS', ...data }); console.log('PASS ' + name); };
try {
  const page = pathToFileURL(resolve(root, 'tasks/campaign-refactor/review-2026-11-28/interior-study.html')).href;
  browser = await openBrowser(page, { width: 1440, height: 1100 });
  const snap = () => browser.read('window.__INTERIOR_STUDY__');
  const end = Date.now() + 12000;
  while (!(await snap())?.ready) { if (Date.now() > end) throw new Error('Study load timeout'); await delay(40); }
  async function clickElement(id) {
    const r = await browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await browser.click(r.x, r.y);
  }
  const focus = () => clickElement('stage');
  async function select(id) {
    const index = proposal.units.findIndex(u => u.id === id);
    await clickElement('unit');
    // Home isn't in the helper's special-key mapping; use an explicit native key.
    await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    for (let i = 0; i < index; i++) await browser.tap('ArrowDown', 20);
    await browser.tap('Enter', 20); await focus(); await delay(35);
    assert.equal((await snap()).unitId, id);
  }
  async function goAxis(axis, target) {
    const deadline = Date.now() + 12000;
    let s = await snap(), stalled = 0;
    while (Math.abs(target - s.position[axis]) > 0.8) {
      if (Date.now() > deadline) throw new Error(`Route timeout ${s.unitId}/${s.layerId}: ${axis} ${s.position[axis]} -> ${target}`);
      const difference = target - s.position[axis], before = s.position[axis];
      const code = axis === 'x' ? (difference > 0 ? 'ArrowRight' : 'ArrowLeft') : (difference > 0 ? 'ArrowDown' : 'ArrowUp');
      const hold = Math.max(12, Math.min(160, Math.abs(difference) * s.world / proposal.source.width / s.speedWorld * 1000 - 4));
      await browser.tap(code, hold); s = await snap();
      assert.equal(s.legal, true);
      stalled = Math.abs(s.position[axis] - before) < 0.01 ? stalled + 1 : 0;
      if (stalled > 12) throw new Error(`Blocked route ${s.unitId}/${s.layerId} ${axis} at ${s.position[axis]} toward ${target}`);
    }
    return s;
  }
  async function go(point) { await goAxis('x', point.x); return goAxis('y', point.y); }
  async function walkRoute(unit, layer, onPoint) {
    const trace = [];
    for (let i = 0; i < layer.route.length; i++) {
      const p = layer.route[i], s = await go(p);
      assert.equal(s.layerId, layer.id);
      trace.push({ target: p, actual: s.position, simulationMs: s.simulationMs, blockedSteps: s.blockedSteps });
      if (onPoint) await onPoint(i, s);
      if (i === Math.floor(layer.route.length / 2)) await browser.capture(resolve(out, `${unit.id}-${layer.id}.png`));
    }
    report.routeWitnesses.push({ unitId: unit.id, layerId: layer.id, input: 'CDP native keyDown/keyUp only', trace });
    return trace;
  }
  const initial = await snap();
  assert.equal(initial.sourceSha, proposal.source.sha256); assert.equal(initial.productionApproved, false);
  assert.equal(initial.world, 6144); assert.equal(initial.speedWorld, 200); assert.equal(initial.legal, true);
  for (const binding of packet.sourceBindings) assert.equal(sha(await readFile(resolve(root, binding.path))), binding.sha256);
  check('Bound source files, actual images, initial full footbox and pending status');
  for (const id of ['gate-south', 'gate-north', 'archive', 'temple']) {
    await select(id);
    const unit = proposal.units.find(u => u.id === id), layer = unit.layers[0];
    const trace = await walkRoute(unit, layer);
    check(`${id}: complete keyboard route and return`, { waypoints: trace.length, final: await snap() });
  }
  await select('bell');
  const bell = proposal.units.find(u => u.id === 'bell');
  const ground = bell.layers.find(l => l.id === 'ground'), half = bell.layers.find(l => l.id === 'half');
  await walkRoute(bell, ground, async (i, s) => {
    if (i === 4) {
      await browser.tap('KeyF'); const after = await snap();
      assert.equal(after.layerId, 'ground'); assert.equal(after.transitionsTaken.length, 0);
      report.sameXYGround = { before: s, after };
    }
  });
  check('Bell ground loop and F refusal under overlapping upper floor');
  await go({ x: 949, y: 652 });
  assert.equal((await snap()).layerId, 'ground');
  await browser.key('KeyF', true); await delay(80);
  for (let i = 0; i < 3; i++) await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70, autoRepeat: true });
  await delay(80); const held = await snap();
  assert.equal(held.layerId, 'half'); assert.equal(held.transitionsTaken.length, 1);
  assert.deepEqual(held.position, { x: 949, y: 602 });
  await browser.key('KeyF', false);
  assert.deepEqual(held.renderedFloorIds, half.floors.map(f => f.id));
  await walkRoute(bell, half);
  await go({ x: 949, y: 560 }); await browser.tap('KeyF');
  assert.equal((await snap()).layerId, 'half'); assert.equal((await snap()).transitionsTaken.length, 1);
  check('Bell explicit upstairs, held/repeated F refused, upper loop and layer-specific rendering');
  // Walk to the upper east edge. Ground exists past this edge, but half does not.
  await go({ x: 970, y: 560 }); await browser.tap('ArrowRight', 1300);
  const atEdge = await snap();
  assert.equal(atEdge.layerId, 'half'); assert.equal(atEdge.legal, true); assert.ok(atEdge.position.x <= 984 - atEdge.halfImage + 1e-7);
  const beforeBlock = atEdge.blockedSteps; await browser.tap('ArrowRight', 350);
  const stillEdge = await snap();
  assert.deepEqual(stillEdge.position, atEdge.position); assert.ok(stillEdge.blockedSteps > beforeBlock);
  await browser.tap('KeyF'); assert.equal((await snap()).layerId, 'half');
  await browser.capture(resolve(out, 'bell-half-edge-refusal.png'));
  check('Bell half cannot walk onto lower-floor courtyard or change layer at the edge', { atEdge: stillEdge });
  await go({ x: 949, y: 602 }); await browser.tap('KeyF');
  let s = await snap(); assert.equal(s.layerId, 'ground'); assert.equal(s.transitionsTaken.length, 2);
  assert.deepEqual(s.position, { x: 949, y: 652 }); await go({ x: 949, y: 699 });
  check('Bell downstairs and return to the original external study start', { final: await snap() });
  // Static blocking witnesses independent from the authored successful route.
  await select('gate-south'); await go({ x: 623, y: 1024 }); await browser.tap('ArrowLeft', 1500);
  s = await snap(); assert.ok(s.position.x >= 583 + s.halfImage - 1e-7); assert.ok(s.position.x < 589); assert.ok(s.blockedSteps > 0);
  const wall = s; await browser.tap('ArrowLeft', 200); assert.deepEqual((await snap()).position, wall.position);
  await go({ x: 623, y: 1024 }); await go({ x: 641, y: 1024 }); await browser.tap('ArrowDown', 550);
  await browser.tap('ArrowRight', 1000); s = await snap();
  assert.ok(s.position.x <= 650 - s.halfImage + 1e-7); assert.ok(s.position.y > 1036 && s.position.y < 1050);
  await browser.capture(resolve(out, 'south-column-refusal.png'));
  check('South gate wall and retained column block real input', { wall, column: s });
  // Same-direction aliases are one logical direction, not double weight.
  await select('temple'); await go({ x: 625, y: 260 });
  for (const key of ['KeyW', 'ArrowUp', 'KeyD']) await browser.key(key, true);
  await delay(40); const aliasBefore = await snap(); await delay(160); const aliasAfter = await snap();
  for (const key of ['KeyW', 'ArrowUp', 'KeyD']) await browser.key(key, false);
  const east = aliasAfter.position.x - aliasBefore.position.x, north = aliasBefore.position.y - aliasAfter.position.y;
  assert.ok(east > 1 && north > 1); assert.ok(Math.abs(east - north) < 1e-6);
  check('W plus ArrowUp plus D preserves equal diagonal direction', { aliasBefore, aliasAfter });
  // Blur clears a held direction; reset and reload are user-facing operations.
  await select('gate-south');
  await clickElement('reset'); await focus(); await browser.key('ArrowUp', true); await delay(100);
  await clickElement('reset'); const resetState = await snap(); await delay(250);
  assert.deepEqual((await snap()).position, resetState.position); assert.deepEqual((await snap()).keys, []);
  await browser.key('ArrowUp', false); assert.deepEqual(resetState.position, { x: 623, y: 1105 });
  await browser.send('Page.reload'); await delay(200); const reloadEnd = Date.now() + 8000;
  while (!(await snap())?.ready) { if (Date.now() > reloadEnd) throw new Error('Reload timeout'); await delay(40); }
  assert.equal((await snap()).unitId, 'gate-south'); assert.equal((await snap()).transitionsTaken.length, 0);
  await browser.metrics(390, 844);
  assert.ok(await browser.read('document.documentElement.scrollWidth <= innerWidth'));
  await browser.capture(resolve(out, 'narrow-layout.png'));
  check('Focus loss releases input, reset/reload clears study state and narrow page fits');
  assert.deepEqual(browser.errors, []); check('Zero browser diagnostics');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error);
  if (browser) {
    try { report.failureState = await browser.read('window.__INTERIOR_STUDY__'); await browser.capture(resolve(out, 'failure.png')); } catch (captureError) { report.captureError = String(captureError); }
  }
  process.exitCode = 1;
} finally {
  if (browser) {
    report.browserErrors = browser.errors;
    try { await browser.close(); } catch (error) { report.cleanupError = String(error); report.status = 'FAIL'; process.exitCode = 1; }
    report.launchInfo = browser.launchInfo;
  }
  report.endedAt = new Date().toISOString();
  await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, passed: report.checks.length, evidence: relative(root, out) }));
}
