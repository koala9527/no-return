import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellMotion, actorVolume } from '../../../../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly, inspectBellAssemblyExposure } from '../../../../../tools/lib/bell-assembly-study.mjs';

// Independent finite-volume witnesses, not the plan's embedded replay code.
// Run from anywhere. Writes nothing; redirect literal stdout to a NEW file.
const root = fileURLToPath(new URL('../../../../../', import.meta.url));
const read = path => fs.readFileSync(root + path);
const hash = path => crypto.createHash('sha256').update(read(path)).digest('hex');
const sourcePaths = [
  'tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json',
  'tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.md',
  'tasks/campaign-refactor/evidence/2026-12-01/bell-contact-v2.json',
  'tools/lib/bell-mechanism-study.mjs', 'tools/lib/bell-assembly-study.mjs'
];
const p = JSON.parse(read(sourcePaths[0])), c = JSON.parse(read(sourcePaths[2]));
assert.equal(hash(sourcePaths[0]), '7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425');
const before = sourcePaths.map(path => ({ path, sha256: hash(path) }));
const motion = compileBellMotion(p.motion), assembly = compileBellAssembly(p, motion), S = 6144 / 1254;
const near = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
const touch = (a, b) => a.min.every((v, i) => v <= b.max[i] && a.max[i] >= b.min[i]);
const contains = (b, point, tol = 1e-9) => point.every((v, i) => v >= b.min[i] - tol && v <= b.max[i] + tol);
const tiny = ([x, y, z], h = 1e-6) => ({ min: [x - h / S, y - h / S, z - h], max: [x + h / S, y + h / S, z + h] });
const make = q => compileBellAssembly(q, compileBellMotion(q.motion));
const change = fn => { const q = structuredClone(p); fn(q); return q; };
const result = [], witnesses = {};
function test(name, fn) {
  try { fn(); result.push({ name, pass: true }); console.log(`PASS ${name}`); }
  catch (e) { result.push({ name, pass: false, error: e.stack }); console.log(`FAIL ${name}\n${e.stack}`); }
}

test('exact component inventory and unique stable IDs across all keys', () => {
  const sample = sampleBellAssembly(assembly, 0), ids = sample.components.map(c => c.id);
  assert.equal(ids.length, 108); assert.equal(sample.staticComponents.length, 135); assert.equal(sample.supportComponents.length, 72);
  assert.equal(sample.components.filter(c => c.shape === 'arc-cell-bound').length, 96);
  assert.equal(new Set([...ids, ...sample.staticComponents.map(c => c.id), ...sample.supportComponents.map(c => c.id)]).size, 315);
  for (const k of p.motion.keyframes) assert.deepEqual(sampleBellAssembly(assembly, k.timeMs).components.map(c => c.id), ids);
  witnesses.inventory = { moving: 108, static: 135, supportReferences: 72 };
});

test('rope is 120world to sphere surface; same pivot slide and lift', () => {
  for (const [t, y, z] of [[0, 634, 330.1818181818182], [2650, 620, 472], [7500, 600, 420], [9300, 560, 560]]) {
    const s = sampleBellAssembly(assembly, t), [a, b] = s.components.find(c => c.id === 'rope').lines[0];
    near(a.x, 949); near(a.y, y); near(a.z, z);
    near(Math.hypot((a.x - b.x) * S, (a.y - b.y) * S, a.z - b.z), 120);
    near(Math.hypot((s.motion.head.x - b.x) * S, (s.motion.head.y - b.y) * S, s.motion.head.z - b.z), 20);
  }
});

test('guide analytic arc extrema and hollow slot, including both Y faces', () => {
  const s = sampleBellAssembly(assembly, 7500), guides = s.components.filter(c => c.shape === 'arc-cell-bound');
  for (const g of guides) for (const r of g.radialRangeWorld) for (let i = 0; i <= 8; i++) {
    const phi = (g.anglesDegrees[0] + (g.anglesDegrees[1] - g.anglesDegrees[0]) * i / 8) * Math.PI / 180;
    for (const side of [-1, 1]) assert.ok(contains(g.bounds, [949 + r * Math.sin(phi) / S, 605.4 + side * 2 / S, 420 - r * Math.cos(phi)]));
  }
  const gap = tiny([949, 605.4, 420 - 166]);
  assert.equal(guides.some(g => touch(g.bounds, gap)), false, 'hollow groove must not be filled');
  const e = inspectBellAssemblyExposure(assembly, 7500, 7500, gap);
  assert.equal(e.componentIds.some(id => id.startsWith('guide-')), false);
});

test('head-clear guide-not-clear RED remains reproducible', () => {
  const body = actorVolume(motion, { position: [949, 604], layerId: 'half', halfSizeWorld: 22 });
  const s = sampleBellAssembly(assembly, 7500), e = inspectBellAssemblyExposure(assembly, 7500, 7500, body);
  assert.equal(touch(s.components.find(c => c.id === 'head').bounds, body), false);
  assert.equal(e.possibleExposure, true); assert.ok(e.componentIds.some(id => id.startsWith('guide-')));
  witnesses.headClearGuideNotClear = { timeMs: 7500, componentIds: e.componentIds };
});

test('old y608 head contact and ground/half same-XY distinction remain numeric', () => {
  const at = (position, layerId) => inspectBellAssemblyExposure(assembly, 6925, 6925, actorVolume(motion, { position, layerId, halfSizeWorld: 22 }));
  assert.ok(at([949, 608], 'stair').componentIds.includes('head'));
  assert.ok(at([949, 600], 'half').componentIds.includes('head'));
  assert.equal(at([949, 600], 'ground').componentIds.includes('head'), false);
});

test('static frame and rails participate, even without moving overlap', () => {
  for (const [point, id] of [[[985, 600, 280], 'bell-half-east-rail'], [[943, 570, 620], 'top-track-0'], [[943, 555, 640], 'track-hanger-0']]) {
    const e = inspectBellAssemblyExposure(assembly, 0, 1, tiny(point));
    assert.ok(e.staticComponentIds.includes(id)); assert.equal(e.possibleExposure, true);
  }
  assert.ok(assembly.supportComponents.some(c => c.id === 'foot-beam-neutral-reference' && c.motionUnspecified));
  assert.equal(assembly.staticComponents.some(c => c.id === 'foot-beam-neutral-reference'), false);
});

test('all moving components expose their own independent geometry witness', () => {
  const s = sampleBellAssembly(assembly, 700);
  for (const component of s.components) {
    let point;
    if (component.shape === 'arc-cell-bound') {
      const phi = (component.anglesDegrees[0] + component.anglesDegrees[1]) * Math.PI / 360;
      const r = (component.radialRangeWorld[0] + component.radialRangeWorld[1]) / 2;
      point = [949 + r * Math.sin(phi) / S, 639.4, 330.1818181818182 - r * Math.cos(phi)];
    } else if (component.lines) {
      const [a, b] = component.lines[0]; point = ['x', 'y', 'z'].map(k => (a[k] + b[k]) / 2);
    } else point = component.bounds.min.map((n, i) => (n + component.bounds.max[i]) / 2);
    assert.ok(inspectBellAssemblyExposure(assembly, 700, 700, tiny(point)).componentIds.includes(component.id), component.id);
  }
});

test('intervals split every key and never exceed4ms; zero time and final hold', () => {
  for (const knot of p.motion.keyframes.slice(1, -1)) {
    const e = inspectBellAssemblyExposure(assembly, knot.timeMs - 3.7, knot.timeMs + 7.9, tiny([0, 0, 0]));
    for (const r of e.intervals) {
      assert.ok(r.toMs - r.fromMs <= 4 + 1e-12);
      assert.equal(r.fromMs < knot.timeMs && r.toMs > knot.timeMs, false);
    }
    assert.equal(e.intervals[0].fromMs, knot.timeMs - 3.7); assert.equal(e.intervals.at(-1).toMs, knot.timeMs + 7.9);
  }
  assert.equal(inspectBellAssemblyExposure(assembly, 10, 10, tiny([0, 0, 0])).intervals.length, 1);
  const e = inspectBellAssemblyExposure(assembly, 13399, 13499, tiny([0, 0, 0]));
  assert.equal(e.sampledFromMs, 13300); assert.equal(e.sampledToMs, 13300);
});

test('between-endpoint sweep is exposed without endpoint overlap', () => {
  const q = change(q => { q.motion.keyframes = [
    { id: 'a', timeMs: 0, angleDegrees: -45, slideWorld: 0, pivotHeightWorld: 420 },
    { id: 'b', timeMs: 4, angleDegrees: 45, slideWorld: 0, pivotHeightWorld: 420 }
  ]; });
  const a = make(q), probe = tiny([949, 634, 280]);
  assert.equal(touch(sampleBellAssembly(a, 0).components[0].bounds, probe), false);
  assert.equal(touch(sampleBellAssembly(a, 4).components[0].bounds, probe), false);
  const e = inspectBellAssemblyExposure(a, 0, 4, probe);
  assert.ok(e.componentIds.includes('head')); witnesses.endpointMiss = e.componentIds;
});

test('derivative inflation covers independent nonlinear probes, not just midpoint', () => {
  const intervals = [[1280.1, 1283.9], [2273.5, 2277.5], [2597.7, 2601.7], [6348.9, 6352.9], [8061.1, 8065.1], [8700.2, 8704.2]];
  let count = 0;
  const q = (t, radius, offset = 0) => {
    const i = p.motion.keyframes.findIndex((k, j) => j + 1 < p.motion.keyframes.length && t < p.motion.keyframes[j + 1].timeMs);
    const a = p.motion.keyframes[i], b = p.motion.keyframes[i + 1], u = (t - a.timeMs) / (b.timeMs - a.timeMs), smooth = u * u * (3 - 2 * u);
    const angle = (a.angleDegrees + (b.angleDegrees - a.angleDegrees) * smooth) * Math.PI / 180;
    const slide = a.slideWorld + (b.slideWorld - a.slideWorld) * smooth, z = a.pivotHeightWorld + (b.pivotHeightWorld - a.pivotHeightWorld) * smooth;
    return [949 + radius * Math.sin(angle) / S, 634 - slide / S + offset, z - radius * Math.cos(angle)];
  };
  for (const [lo, hi] of intervals) for (const fraction of [0, 0.13, 0.37, 0.71, 1]) {
    for (const [id, radius, offset, bodyRadius] of [['head', 140, 0, 20], ['rope', 80, 0, 1.5], ['follower', 166, 5.4, 1.5]]) {
      const point = q(lo + (hi - lo) * fraction, radius, offset); point[0] += bodyRadius / S;
      assert.ok(inspectBellAssemblyExposure(assembly, lo, hi, tiny(point)).componentIds.includes(id), `${id} at ${lo} fraction ${fraction}`); count++;
    }
  }
  witnesses.continuousProbeCount = count;
});

test('all advertised derivative bounds finite; overflow motion rejected at compile', () => {
  const q = change(q => { q.motion.keyframes[1].timeMs = Number.MIN_VALUE; q.motion.keyframes[1].angleDegrees = 45; });
  assert.throws(() => make(q), /Invalid/);
});

test('reject nonfinite/malformed/mismatched inputs and executable rack field', () => {
  const mutations = [
    q => { q.motion.worldPerImage = NaN; }, q => { q.mechanism.rope.radiusWorld = Infinity; },
    q => { q.mechanism.undergroove.solidRadialBandsWorld[0] = [163, 159]; },
    q => { q.mechanism.suspension.zWorld = '[pivotZ,process.exit(99)]'; },
    q => { q.mechanism.undergroove.followerCenterRadiusWorld = 170; },
    q => { q.mechanism.head.radiusWorld = 21; }, q => { q.motion.keyframes[1].timeMs = 0; },
    q => { q.baseline.unit.layers[1].obstacles[0].kind = 'unknown'; }
  ];
  for (const mutation of mutations) assert.throws(() => make(change(mutation)));
  const different = structuredClone(p.motion); different.keyframes[1].slideWorld = 1;
  assert.throws(() => compileBellAssembly(p, compileBellMotion(different)), /binding/);
  assert.throws(() => inspectBellAssemblyExposure(assembly, 0, 251, tiny([0, 0, 0])));
  assert.throws(() => inspectBellAssemblyExposure(assembly, 2, 1, tiny([0, 0, 0])));
  assert.throws(() => inspectBellAssemblyExposure(assembly, -1, 1, tiny([0, 0, 0])));
  assert.throws(() => inspectBellAssemblyExposure(assembly, 0, 1, { min: [0, 0, 0], max: [-1, 0, 0] }));
  assert.throws(() => inspectBellAssemblyExposure(assembly, 0, 1, { min: [0, 0, 0], max: [0, 0, Infinity] }));
  assert.throws(() => sampleBellAssembly(assembly, NaN));
  assert.throws(() => sampleBellAssembly({}, 0));
  assert.throws(() => { assembly.mechanism.undergroove.yOffsetImage = 0; });
});

test('diagnostics cannot approve plan or resolve retained story/contact contradictions', () => {
  assert.equal(assembly.productionApproved, false); assert.equal(assembly.physicsVerified, false);
  assert.equal(p.failures.length, 9); assert.equal(p.validationHistory.length, 3);
  assert.deepEqual(c.props.crossbeam.bounds, [969, 594, 10, 2]); assert.deepEqual(p.mechanism.footBeam.bounds, [966, 583, 14, 10]);
  assert.deepEqual(c.actors.player.slotFeet, [963, 590]); assert.deepEqual(p.routes.player.slotPoint, [963, 595]);
  assert.ok(c.props.pillar.accessStatus.startsWith('UNRESOLVED'));
  const rail = assembly.staticComponents.find(c => c.id === 'bell-half-east-rail');
  assert.ok(contains(rail.bounds, p.routes.aQueAfterJam.handContact), 'frozen z280 hand target touches rail, scalar reach is not clearance');
  witnesses.contactMismatch = { mechanismBeam: p.mechanism.footBeam.bounds, contactBeam: c.props.crossbeam.bounds,
    mechanismPlayer: p.routes.player.slotPoint, contactPlayer: c.actors.player.slotFeet,
    mechanismNPC: p.actors.aQue.position, contactNPC: c.actors.aque.initial.position,
    pillarHandTarget: p.routes.aQueAfterJam.handContact, railZ: [rail.bounds.min[2], rail.bounds.max[2]], closed: false };
});

const after = sourcePaths.map(path => ({ path, sha256: hash(path) }));
assert.deepEqual(after, before, 'files changed while verification was running');
console.log(JSON.stringify({ at: new Date().toISOString(), scope: 'independent limited CLI geometry and API witnesses; no game/browser/full regression',
  sources: after, witnesses, passed: result.filter(r => r.pass).length, failed: result.filter(r => !r.pass).length,
  results: result, productionApproved: false, physicsVerified: false, userReview: 'pending', artReview: 'pending' }, null, 2));
if (result.some(r => !r.pass)) process.exitCode = 1;
