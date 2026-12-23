import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
import { samplePhase, projectionRecords, reviewDirectory, proposalPath } from './build-temple-contact-review.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argument = process.argv.indexOf('--out');
if (argument < 0 || !process.argv[argument + 1]) throw new Error('Usage: node tools/verify-temple-contact-review.mjs --out tasks/campaign-refactor/evidence/2026-11-29/<new-directory>');
const out = resolve(root, process.argv[argument + 1]);
const rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('Output must be a new directory within campaign evidence');
await mkdir(dirname(out), { recursive: true });
await mkdir(out); // Existing success/failure evidence is never overwritten.
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const bind = async path => ({ path, sha256: sha(await readFile(resolve(root, path))) });
const report = { kind: 'isolated-headless-manual-contact-page-qa', startedAt: new Date().toISOString(),
  command: ['node', relative(root, fileURLToPath(import.meta.url)).replaceAll('\\', '/'), '--out', relative(root, out).replaceAll('\\', '/')],
  node: process.version, checks: [], controls: [], keyStates: [], sources: [], status: 'RUNNING',
  userReview: 'pending', artReview: 'pending', productionApproved: false, humanParticipants: 0,
  animationVerified: false, physicsVerified: false,
  limits: ['Manual path/pose UI checks, not gameplay, human playtesting, skeleton, physics, art approval or production.',
    'CDP reads inspect state; all tested control changes use native Input.dispatchMouseEvent/Input.dispatchKeyEvent.',
    'v14 remains the unannotated reference; no image is modified. Browser uses a new temporary profile.'] };
const stdout = [], stderr = [];
const pass = (name, evidence = {}) => { report.checks.push({ name, status: 'PASS', ...evidence }); stdout.push('PASS ' + name); console.log('PASS ' + name); };
let browser, protectedBefore;
const near = (actual, expected, label) => {
  if (Array.isArray(expected)) { assert.equal(actual.length, expected.length, label); expected.forEach((v, i) => near(actual[i], v, label)); }
  else assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual} != ${expected}`);
};

try {
  for (const path of ['tools/build-temple-contact-review.mjs', 'tools/verify-temple-contact-review.mjs',
    `${reviewDirectory}/temple-contact-review.html`, `${reviewDirectory}/temple-contact-review.json`,
    'tools/lib/browser-cdp.mjs', 'tools/lib/headless-runtime.mjs']) report.sources.push(await bind(path));
  const data = JSON.parse(await readFile(resolve(root, `${reviewDirectory}/temple-contact-review.json`)));
  const plan = data.plan, offset = plan.selectedDesign.initialLamp.handleOffsetImage, phases = plan.phaseModel.main;
  const cancel = plan.phaseModel.cancelBranch.phases;
  const html = await readFile(resolve(root, `${reviewDirectory}/temple-contact-review.html`), 'utf8');
  assert.deepEqual(JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1]), data);
  assert.deepEqual(JSON.parse(await readFile(resolve(root, proposalPath))), plan);
  for (const binding of data.sourceBindings) assert.equal((await bind(binding.path)).sha256, binding.sha256, binding.path);
  report.sourceBindings = data.sourceBindings;
  protectedBefore = await Promise.all([`${reviewDirectory}/index.html`, `${reviewDirectory}/encounter-space-review.html`,
    `${reviewDirectory}/encounter-space-review.json`, 'tools/build-campaign-review.mjs', proposalPath,
    ...plan.sourceBindings.map(b => b.path)].map(bind));
  assert.equal(phases.length, 29); assert.equal(cancel.length, 5);
  assert.equal(plan.retainedV1Gap.closedForOriginalV1, false);
  near(plan.retainedV1Gap.distanceWorld, 32 * 6144 / 1254, 'retained gap');
  const v1 = JSON.parse(await readFile(resolve(root, plan.baseEncounter.path)));
  const oldRoutes = phases.filter(p => p.sourceRouteId);
  assert.equal(oldRoutes.length, 12);
  for (const p of oldRoutes) {
    const old = v1.temple.orderedRoutes.find(r => r.id === p.sourceRouteId);
    assert.deepEqual(p.feetPolyline, old.points); assert.deepEqual(p.otherActorStationary, old.stationaryOther);
  }
  let sampleCount = 0;
  for (const series of [phases, cancel]) for (let i = 0; i < series.length; i++) {
    const p = series[i];
    if (i) assert.deepEqual(series[i - 1].end, p.start, p.id + ': adjacent states');
    assert.deepEqual(samplePhase(p, 0, offset), p.start); assert.deepEqual(samplePhase(p, 1, offset), p.end);
    for (const t of [0, .25, .5, .75, 1]) {
      const s = samplePhase(p, t, offset); sampleCount++;
      if (s.handContact) near(s.handPoint, s.lampCenter.map((v, a) => v + offset[a]), p.id + ': bound hand');
      if (p.kind !== 'actor-path') assert.deepEqual(s.actors, p.start.actors);
      else assert.deepEqual(s.actors[p.actor === 'shen' ? 'player' : 'shen'], p.otherActorStationary);
      if (p.kind === 'lift') assert.deepEqual(s.lampCenter, p.start.lampCenter);
      if (p.kind === 'contact' && t < 1) assert.equal(s.handContact, p.start.handContact);
      assert.equal(projectionRecords(s, p, plan, data.unit).filter(r => r.classification === 'unresolved-projection-conflict').length, 0, p.id + ': unexpected projection conflict');
    }
  }
  assert.deepEqual(cancel[0].start, phases.find(p => p.id === plan.phaseModel.cancelBranch.fromPhase).end);
  assert.deepEqual(cancel.at(-1).end, plan.phaseModel.initialState);
  const withdraw = phases.find(p => p.id === 'withdraw-to-v1-carry');
  near(samplePhase(withdraw, .5, offset).lampCenter, [627, 208 + (5 + Math.sqrt(5)) / 2], 'withdraw follows the first segment, not diagonal endpoint shortcut');
  const carry = phases.find(p => p.id === 'shen-carry-table-to-stairs');
  near(samplePhase(carry, .5, offset).actors.shen, [625, 216 + (76 + Math.sqrt(72)) / 2], 'old carry bend');
  // Counterexamples make sure the page's overlap display does not silently exempt arbitrary geometry.
  const invalidActor = structuredClone(phases[0].start); invalidActor.actors.shen = [625, 200];
  assert.ok(projectionRecords(invalidActor, phases[0], plan, data.unit).some(r => r.object === 'shen-feet' && r.classification === 'unresolved-projection-conflict'));
  const outsideLeaf = structuredClone(withdraw.start); outsideLeaf.lampCenter = [600, 190];
  assert.ok(projectionRecords(outsideLeaf, withdraw, plan, data.unit).some(r => r.object === 'lamp-outer' && r.classification === 'unresolved-projection-conflict'));
  const foreign = structuredClone(data.unit); foreign.layers[0].obstacles.push({ id: 'counterexample-external-obstacle', bounds: [626, 207, 2, 2] });
  assert.ok(projectionRecords(withdraw.start, withdraw, plan, foreign).some(r => r.obstacle === 'counterexample-external-obstacle' && r.classification === 'unresolved-projection-conflict'));
  pass('Bound page/source hashes; all 34 phase boundaries, 12 old routes and support exception negative controls', { poseSamples: sampleCount, negativeControls: 3 });

  browser = await openBrowser(pathToFileURL(resolve(root, `${reviewDirectory}/temple-contact-review.html`)).href, { width: 1440, height: 1120 });
  const snapshot = () => browser.read('window.__TEMPLE_CONTACT_REVIEW__');
  const deadline = Date.now() + 12000;
  while (!(await snapshot())?.ready) { if (Date.now() > deadline) throw new Error('Page/image load timeout'); await delay(40); }
  async function key(key, code) {
    for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code });
  }
  async function click(id) {
    const r = await browser.read(`(()=>{const e=document.getElementById(${JSON.stringify(id)}),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,disabled:e.disabled}})()`);
    assert.equal(r.disabled, false, id + ' must be enabled');
    assert.ok(r.y >= 0 && r.y < (await browser.read('innerHeight')), id + ' in viewport');
    await browser.click(r.x, r.y); report.controls.push({ type: 'CDP mouse click', id });
  }
  async function select(id, value) {
    const index = await browser.read(`Array.from(document.getElementById(${JSON.stringify(id)}).options).findIndex(o=>o.value===${JSON.stringify(value)})`);
    assert.ok(index >= 0); await click(id); await key('Home', 36);
    for (let i = 0; i < index; i++) await key('ArrowDown', 40);
    await key('Enter', 13);
    assert.equal(await browser.read(`document.getElementById(${JSON.stringify(id)}).value`), value);
    report.controls.push({ type: 'CDP native select keys', id, value });
  }
  async function fraction(percent) {
    await click('fraction'); await key('Home', 36);
    for (let i = 0; i < percent / 10; i++) await key('PageUp', 33);
    assert.equal((await snapshot()).fraction, percent / 100);
    report.controls.push({ type: 'CDP range keys', percent });
  }
  async function remember(name, screenshot) {
    const s = await snapshot(); report.keyStates.push({ name, snapshot: s });
    if (screenshot) await browser.capture(resolve(out, screenshot));
    return s;
  }
  let s = await snapshot();
  assert.deepEqual(s.state, plan.phaseModel.initialState); assert.deepEqual(s.imageNaturalSize, [1254, 1254]);
  assert.equal(s.sourceSha256, plan.source.sha256); assert.equal(s.referenceUnannotated, true);
  assert.ok(s.records.some(r => r.object === 'lamp-outer' && r.classification === 'support-projection-exception-pending-height'));
  assert.ok(await browser.read('document.getElementById("overlaps").textContent.includes("高度仍待审")'));
  assert.ok(await browser.read('document.getElementById("reference-note").textContent.includes("新承灯面没有画在 v14 中")'));
  await remember('supported-initial', '01-supported.png');
  pass('New lamp 627,208, retained solid altar, visible support overlap and separate original v14 loaded');

  await click('end'); const approachEnd = (await snapshot()).state;
  await click('next'); assert.deepEqual((await snapshot()).state, approachEnd);
  await fraction(50); near((await snapshot()).state.handPoint, [627.5, 210.591796875], 'half reach');
  assert.deepEqual((await snapshot()).state.lampCenter, [627, 208]);
  await click('end'); const reached = (await snapshot()).state;
  await click('next'); assert.deepEqual((await snapshot()).state, reached);
  await fraction(50); assert.equal((await snapshot()).state.handContact, false);
  await click('end'); assert.equal((await snapshot()).state.handContact, true);
  const grasped = (await snapshot()).state; await click('next'); assert.deepEqual((await snapshot()).state, grasped);
  await fraction(50); s = await remember('lift-half', '02-lift-half.png');
  assert.equal(s.state.lampLift, .5); assert.equal(s.state.lampSupport, null);
  assert.deepEqual(s.state.lampCenter, [627, 208]); near(s.state.handPoint, [627, 207.18359375], 'lift handle');
  assert.ok(s.records.some(r => r.classification === 'support-projection-exception-pending-height'));
  assert.ok(await browser.read('document.getElementById("z-value").textContent.includes("实际灯高 = 未知")'));
  assert.equal(await browser.read('document.getElementById("next").disabled'), true);
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1370, y: 1000, deltaY: 650, deltaX: 0 });
  await delay(120); await browser.capture(resolve(out, '02b-lift-support-details.png'));
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 1370, y: 400, deltaY: -2000, deltaX: 0 });
  await delay(120);
  pass('Native selection/slider: reach, grasp edge and in-place symbolic lift preserve XY and support projection');

  await click('end'); const lifted = (await snapshot()).state; await click('next'); assert.deepEqual((await snapshot()).state, lifted);
  await fraction(50); s = await remember('withdraw-half', '03-withdraw-half.png');
  near(s.state.lampCenter, [627, 208 + (5 + Math.sqrt(5)) / 2], 'browser polyline');
  near(s.state.handPoint, [627, 208 + (5 + Math.sqrt(5)) / 2 + offset[1]], 'browser bound hand');
  await click('end'); s = await remember('carry-join');
  assert.deepEqual(s.state.lampCenter, [629, 214]); assert.deepEqual(s.state.actors.shen, [625, 216]);
  const join = s.state; await click('next'); assert.deepEqual((await snapshot()).state, join);
  await fraction(50); near((await snapshot()).state.actors.shen, [625, 216 + (76 + Math.sqrt(72)) / 2], 'browser old route');
  await remember('old-carry-half', '04-old-route.png');
  pass('Withdrawal follows authored bend; exact unchanged-XY join into first old carry route');

  await select('phase', 'withdraw-to-v1-carry'); await click('end');
  const branchStart = (await snapshot()).state; await click('cancel');
  assert.equal((await snapshot()).branch, 'cancel'); assert.deepEqual((await snapshot()).state, branchStart);
  for (let i = 0; i < cancel.length; i++) {
    assert.equal((await snapshot()).phase, cancel[i].id); assert.deepEqual((await snapshot()).state, cancel[i].start);
    if (i === 1) { await fraction(50); assert.equal((await snapshot()).state.lampSupport, null); assert.equal((await snapshot()).state.handContact, true); }
    await click('end'); assert.deepEqual((await snapshot()).state, cancel[i].end);
    if (i < cancel.length - 1) { const before = (await snapshot()).state; await click('next'); assert.deepEqual((await snapshot()).state, before); }
  }
  s = await remember('cancel-exact-initial', '05-cancel-return.png'); assert.deepEqual(s.state, plan.phaseModel.initialState);
  pass('Actual cancel button and all five stages reverse withdrawal, support before release, then retreat exactly');

  await select('mode', 'old'); s = await remember('retained-old-gap', '06-old-gap.png');
  assert.equal(s.phase, 'retained-v1-gap'); assert.equal(s.supportVisible, false);
  assert.deepEqual(s.state.lampCenter, [625, 184]); assert.deepEqual(s.state.actors.shen, [625, 216]);
  assert.equal(s.state.handPoint, null); assert.ok(!s.records.some(r => r.classification.startsWith('support-')));
  assert.ok(s.records.some(r => r.classification === 'unresolved-projection-conflict'));
  assert.equal(await browser.read('document.getElementById("fraction").disabled'), true);
  await select('mode', 'new'); assert.deepEqual((await snapshot()).state, plan.phaseModel.initialState);
  assert.deepEqual((await snapshot()).obstacleBounds, data.unit.layers[0].obstacles.map(o => o.bounds));
  pass('Old/new native selection: original gap restored, no new support/hand exception leaks into v1');

  await select('phase', 'place-stairs-lower'); await fraction(50);
  assert.deepEqual((await snapshot()).state.lampCenter, [639, 298]); assert.equal((await snapshot()).state.lampSupport, null);
  await click('end'); assert.equal((await snapshot()).state.lampSupport, 'ground-stairs');
  const lowerEnd = (await snapshot()).state; await click('next'); assert.deepEqual((await snapshot()).state, lowerEnd);
  await click('end'); assert.equal((await snapshot()).state.handContact, false);
  await select('phase', 'place-column-move'); await click('end'); assert.deepEqual((await snapshot()).state.lampCenter, [546, 284]);
  await select('phase', 'player-return-to-threshold'); await click('end');
  assert.deepEqual((await snapshot()).state.actors.player, [625, 358]);
  pass('Later stair placement, release, column endpoint and final old route remain available');

  await select('phase', 'lift-clear-of-front-leaf'); await fraction(50);
  const stopped = await snapshot(); await delay(350); assert.deepEqual(await snapshot(), stopped);
  assert.equal(stopped.animationVerified, false); assert.equal(stopped.physicsVerified, false);
  assert.equal(stopped.skeleton, null); assert.equal(stopped.actualLampHeight, null); assert.equal(stopped.automaticPlayback, false);
  assert.ok(await browser.read('document.getElementById("claims").textContent.includes("无骨骼、无物理、无动画验证")'));
  await browser.metrics(390, 844);
  assert.ok(await browser.read('document.documentElement.scrollWidth <= innerWidth'));
  const narrow = await browser.read('(()=>{const ids=["stage","reference","fraction","mode","phase"];return ids.map(id=>{const r=document.getElementById(id).getBoundingClientRect();return {id,x:r.x,width:r.width,right:r.right}})})()');
  assert.ok(narrow.every(r => r.x >= 0 && r.right <= 390));
  await browser.capture(resolve(out, '07-narrow-top.png'));
  // Scroll with a real wheel; no synthetic DOM events or programmatic control value assignment.
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 350, y: 700, deltaY: 620, deltaX: 0 });
  await delay(120); await browser.capture(resolve(out, '08-narrow-reference.png'));
  assert.deepEqual(await snapshot(), stopped); // viewport/scroll do not advance the phase.
  pass('No autonomous motion or animation claim; 390px controls/panels fit and scroll retains pose', { narrow });
  assert.deepEqual(browser.errors, []);
  assert.ok(browser.requests.every(url => url.startsWith('file:') || url.startsWith('data:')));
  pass('Zero browser diagnostics and no page network dependency');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); stderr.push(report.error); console.error(report.error); process.exitCode = 1;
  if (browser) try { report.failureState = await browser.read('window.__TEMPLE_CONTACT_REVIEW__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
} finally {
  if (browser) {
    report.browserErrors = browser.errors;
    try { await browser.close(); } catch (e) { report.cleanupError = String(e); stderr.push(String(e)); report.status = 'FAIL'; process.exitCode = 1; }
    report.launchInfo = browser.launchInfo;
    if (!browser.launchInfo.profileRemoved) { report.status = 'FAIL'; process.exitCode = 1; }
  }
  if (protectedBefore) {
    report.protectedFiles = [];
    for (const before of protectedBefore) {
      const after = await bind(before.path), unchanged = before.sha256 === after.sha256;
      report.protectedFiles.push({ path: before.path, before: before.sha256, after: after.sha256, unchanged });
      if (!unchanged) { report.status = 'FAIL'; process.exitCode = 1; }
    }
  }
  report.endedAt = new Date().toISOString();
  const result = { status: report.status, checks: report.checks.length, evidence: relative(root, out).replaceAll('\\', '/') };
  stdout.push(JSON.stringify(result)); console.log(JSON.stringify(result));
  await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  await writeFile(resolve(out, 'stdout.txt'), stdout.join('\n') + '\n', { flag: 'wx' });
  await writeFile(resolve(out, 'stderr.txt'), stderr.join('\n') + (stderr.length ? '\n' : ''), { flag: 'wx' });
  await writeFile(resolve(out, 'execution.json'), JSON.stringify({ command: report.command, startedAt: report.startedAt, endedAt: report.endedAt,
    exitCode: process.exitCode || 0, status: report.status }, null, 2) + '\n', { flag: 'wx' });
}
