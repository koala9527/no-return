import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  compileBellMotion, sampleBellMotion, floorHeightAt, actorVolume,
  headTouchesActor, headSweepBounds, inspectBellExposure,
} from '../../tools/lib/bell-mechanism-study.mjs';

// Independent candidate math, not a dynamics, damage, full-assembly or approval
// test. Do not import the assembly module. Fixtures and all oracles stay in RAM.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PLAN_PATH = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json');
const planBytes = readFileSync(PLAN_PATH), plan = JSON.parse(planBytes);
const EPS = 1e-8;
const close = (a, b, label = '') => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= EPS * Math.max(1, Math.abs(b)),
  `${label}: expected ${b}, got ${a}`);
const vectorClose = (a, b, label = '') => a.forEach((v, i) => close(v, b[i], `${label}[${i}]`));
const xyz = p => [p.x, p.y, p.z];
const key = (id, timeMs, angleDegrees, pivotHeightWorld, slideWorld = 0) => ({ id, timeMs, angleDegrees, pivotHeightWorld, slideWorld });
function raw(overrides = {}) {
  return {
    worldPerImage: 2, pivotImage: [100, 630], horizontalAxis: [1, 0],
    slideAxis: [0, -1], ropeLengthWorld: 100, headRadiusWorld: 5, actorBodyHeightWorld: 88,
    floor: { groundHeightWorld: 0, halfHeightWorld: 240, stairBottomY: 652, stairTopY: 602, rampTopY: 608 },
    keyframes: [key('a', 0, -60, 300), key('b', 1000, 60, 340, 80)], ...overrides,
  };
}
const actor = (x = 100, y = 630, layerId = 'ground', halfSizeWorld = 22, bodyHeightWorld = 88) => ({
  position: [x, y], layerId, halfSizeWorld, bodyHeightWorld,
});
const worldDistance = (a, b, scale) => Math.hypot((a.x - b.x) * scale, (a.y - b.y) * scale, a.z - b.z);
function finiteTree(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `Nonfinite output ${value}`);
  else if (value && typeof value === 'object') Object.values(value).forEach(finiteTree);
}
function deepFrozen(value) {
  if (value && typeof value === 'object') { assert.ok(Object.isFrozen(value)); Object.values(value).forEach(deepFrozen); }
}

// Independent geometry witness at a caller-specified angle/slide/height. The
// tests choose angles analytically or from the defining easing integral, never
// take a sampled production pose as the expected answer to a bounds assertion.
function poseAtParameters(m, degrees, slide, height) {
  const theta = degrees * Math.PI / 180;
  const x = m.pivotImage[0] + m.slideAxis[0] * slide / m.worldPerImage;
  const y = m.pivotImage[1] + m.slideAxis[1] * slide / m.worldPerImage;
  return { x: x + m.horizontalAxis[0] * m.ropeLengthWorld * Math.sin(theta) / m.worldPerImage,
    y: y + m.horizontalAxis[1] * m.ropeLengthWorld * Math.sin(theta) / m.worldPerImage,
    z: height - m.ropeLengthWorld * Math.cos(theta) };
}
function containsSphere(m, bounds, center, label = '') {
  xyz(center).forEach((v, axis) => {
    const radius = m.headRadiusWorld / (axis < 2 ? m.worldPerImage : 1);
    assert.ok(bounds.min[axis] <= v - radius + EPS && bounds.max[axis] >= v + radius - EPS,
      `${label}: bounds exclude sphere extremity on axis ${axis}`);
  });
}
function stationaryAt(center, overrides = {}) {
  const p = raw({ worldPerImage: 1, pivotImage: [center[0], center[1]], ...overrides });
  p.keyframes = [key('still-a', 0, 0, center[2] + p.ropeLengthWorld), key('still-b', 1000, 0, center[2] + p.ropeLengthWorld)];
  return compileBellMotion(p);
}
function mappedPlanInput() {
  const m = structuredClone(plan.motion), beam = plan.mechanism.footBeam;
  // The consumer explicitly maps the plan's footBeam to the supported core
  // schema. Merely compiling plan.motion must not pretend to import assembly.
  m.floor.supportPatches = [{ layerId: 'half', bounds: [...beam.bounds], topHeightWorld: beam.topHeightWorld }];
  return m;
}

test('compile clones/freezes inputs and supplies only declared backwards-compatible defaults', () => {
  const input = raw(); delete input.slideAxis; delete input.floor.rampTopY;
  input.keyframes.forEach(k => { delete k.slideWorld; });
  const before = structuredClone(input), m = compileBellMotion(input);
  assert.deepEqual(input, before); deepFrozen(m);
  assert.deepEqual(m.slideAxis, [0, -1]); assert.equal(m.floor.rampTopY, 602);
  assert.deepEqual(m.floor.supportPatches, []); assert.equal(m.exposedRopeLengthWorld, 95);
  assert.equal(m.durationMs, 1000); assert.ok(m.keyframes.every(k => k.slideWorld === 0));
  input.pivotImage[0] = -123; input.keyframes[0].angleDegrees = 80;
  assert.equal(m.pivotImage[0], 100); assert.equal(m.keyframes[0].angleDegrees, -60);
  assert.throws(() => { m.floor.rampTopY = 600; }, TypeError);
});

test('one 3D rope length, exposed endpoint and vertical-plane constraint survive carriage slide', () => {
  const m = compileBellMotion(raw({ horizontalAxis: [0.6, -0.8], slideAxis: [-0.8, -0.6] }));
  for (let t = 0; t <= 1000; t += 7) {
    const s = sampleBellMotion(m, t), dx = (s.head.x - s.pivot.x) * m.worldPerImage;
    const dy = (s.head.y - s.pivot.y) * m.worldPerImage;
    close(worldDistance(s.head, s.pivot, m.worldPerImage), 100, 'same rope radius');
    close(worldDistance(s.ropeEnd, s.pivot, m.worldPerImage), 95, 'exposed taut rope');
    close(worldDistance(s.head, s.ropeEnd, m.worldPerImage), 5, 'rope meets near sphere surface');
    close(dx * m.horizontalAxis[1] - dy * m.horizontalAxis[0], 0, 'fixed vertical swing plane');
    close((s.pivot.x - 100) * m.worldPerImage, -0.8 * s.slideWorld);
    close((s.pivot.y - 630) * m.worldPerImage, -0.6 * s.slideWorld);
  }
});

test('known quarter/mid/three-quarter poses use continuous easing and clamp both time ends', () => {
  const m = compileBellMotion(raw());
  // Integral of normalized endpoint-zero velocity 6u(1-u) gives these exact
  // fractions: 5/32, 1/2, 27/32. No duplicated production smoothstep helper.
  for (const [t, q] of [[0, 0], [250, 5 / 32], [500, 1 / 2], [750, 27 / 32], [1000, 1]]) {
    const s = sampleBellMotion(m, t);
    close(s.angleDegrees, -60 + 120 * q); close(s.slideWorld, 80 * q); close(s.pivot.z, 300 + 40 * q);
    vectorClose(xyz(s.head), xyz(poseAtParameters(m, -60 + 120 * q, 80 * q, 300 + 40 * q)));
  }
  assert.deepEqual(sampleBellMotion(m, -1000), sampleBellMotion(m, 0));
  assert.deepEqual(sampleBellMotion(m, 1e6), sampleBellMotion(m, 1000));
  assert.equal(sampleBellMotion(m, 999).finished, false); assert.equal(sampleBellMotion(m, 1000).finished, true);
  const p = raw({ keyframes: [key('a', 0, -50, 260, -10), key('b', 100, 120, 340, 30), key('c', 250, -80, 250, -20)] });
  const multi = compileBellMotion(p), dt = 1e-4;
  for (const k of p.keyframes) {
    const s = sampleBellMotion(multi, k.timeMs);
    close(s.angleDegrees, k.angleDegrees); close(s.pivot.z, k.pivotHeightWorld); close(s.slideWorld, k.slideWorld);
    for (const offset of [-dt, dt]) assert.ok(worldDistance(sampleBellMotion(multi, k.timeMs + offset).head, s.head, multi.worldPerImage) < 1e-6,
      'No pose jump at a keyframe; endpoint-zero velocity');
  }
});

test('ramp top608 is independent of seam602, continuous at both seams and clamped on each side', () => {
  const m = compileBellMotion(raw());
  for (const [y, z] of [[700, 0], [652, 0], [641, 60], [630, 120], [619, 180], [608, 240], [605, 240], [602, 240], [590, 240]]) {
    close(floorHeightAt(m, 'stair', y), z);
  }
  close(floorHeightAt(m, 'ground', 652), floorHeightAt(m, 'stair', 652));
  close(floorHeightAt(m, 'half', 602), floorHeightAt(m, 'stair', 602));
  const legacy = raw(); delete legacy.floor.rampTopY;
  close(floorHeightAt(compileBellMotion(legacy), 'stair', 627), 120);
});

test('actor volume keeps full44/full40 XY and min-to-max foot support plus standing88, not center Z', () => {
  const m = compileBellMotion(raw());
  for (const half of [22, 20]) {
    const box = actorVolume(m, actor(100, 630, 'stair', half));
    close((box.max[0] - box.min[0]) * 2, half * 2); close((box.max[1] - box.min[1]) * 2, half * 2);
    close(box.min[2], (652 - (630 + half / 2)) * 240 / 44);
    close(box.max[2], (652 - (630 - half / 2)) * 240 / 44 + 88);
    assert.ok(box.min[2] < 120 && box.max[2] > 208, 'Must include both slope extremes');
  }
  vectorClose(actorVolume(m, actor(100, 607, 'stair')).min, [89, 596, 240 * 34 / 44]);
  close(actorVolume(m, actor(100, 607, 'stair')).max[2], 328);
  close(actorVolume(m, actor(100, 650, 'stair')).min[2], 0);
});

test('support patches include beam top244 with footprint-edge overlap and remain layer-specific', () => {
  const p = raw({ worldPerImage: 1 });
  p.floor.supportPatches = [{ layerId: 'half', bounds: [110, 600, 10, 10], topHeightWorld: 244 }];
  const m = compileBellMotion(p);
  const edge = actor(89, 605, 'half', 22);
  assert.ok(edge.position[0] < 110, 'Center is outside the plate');
  const box = actorVolume(m, edge); close(box.min[2], 240); close(box.max[2], 332);
  close(actorVolume(m, actor(80, 605, 'half')).max[2], 328);
  close(actorVolume(m, actor(115, 605, 'ground')).max[2], 88);
});

test('motion envelope includes a support patch crossed between clear actor endpoints', () => {
  const p = raw({ worldPerImage: 1, pivotImage: [50, 10], ropeLengthWorld: 100, headRadiusWorld: 0.5,
    keyframes: [key('a', 0, 0, 431), key('b', 1000, 0, 431)] });
  p.floor.supportPatches = [{ layerId: 'half', bounds: [49, 9, 2, 2], topHeightWorld: 244 }];
  const m = compileBellMotion(p), a = actor(40, 10, 'half', 1), b = actor(60, 10, 'half', 1);
  close(actorVolume(m, a).max[2], 328); close(actorVolume(m, b).max[2], 328);
  const r = inspectBellExposure(m, 0, 20, a, b);
  close(r.actorEnvelope.max[2], 332); assert.equal(r.possibleExposure, true);
  assert.deepEqual(r.exactEndpointContacts, { from: false, to: false });
  assert.equal(headTouchesActor(m, 10, actor(50, 10, 'half', 1)), true, 'Plate changes intervening body height');
});

test('sphere/box contact uses world-scaled 3D corner distance and includes tangency', () => {
  const a = actor(0, 0, 'ground', 22);
  const touch = stationaryAt([25, 26, 88], { headRadiusWorld: 5 });
  // The nearest box corner is (22,22,88): displacement(3,4,0), distance5.
  assert.equal(headTouchesActor(touch, 50, a), true);
  const miss = stationaryAt([25.01, 26, 88], { headRadiusWorld: 5 });
  assert.equal(headTouchesActor(miss, 50, a), false);
  assert.equal(headTouchesActor(stationaryAt([0, 0, 93], { headRadiusWorld: 5 }), 50, a), true);
  assert.equal(headTouchesActor(stationaryAt([0, 0, 93.01], { headRadiusWorld: 5 }), 50, a), false);
  const scaled = stationaryAt([12.5, 13, 88], { worldPerImage: 2, headRadiusWorld: 5 });
  assert.equal(headTouchesActor(scaled, 50, a), true);
});

test('same XY ground versus half changes numeric 3D overlap without a layer whitelist', () => {
  const m = stationaryAt([100, 590, 270]);
  assert.equal(headTouchesActor(m, 10, actor(100, 590, 'ground')), false);
  assert.equal(headTouchesActor(m, 10, actor(100, 590, 'half')), true);
  assert.equal(inspectBellExposure(m, 0, 20, actor(100, 590, 'ground')).possibleExposure, false);
  assert.equal(inspectBellExposure(m, 0, 20, actor(100, 590, 'half')).possibleExposure, true);
});

for (const [name, angle0, angle1, point, axis, bound, expected] of [
  ['positive sine peak', 30, 150, [150, 630, 300], 0, 'max', 152.5],
  ['negative sine peak', -30, -150, [50, 630, 300], 0, 'min', 47.5],
  ['cosine maximum gives lowest Z', -60, 60, [100, 630, 200], 2, 'min', 195],
  ['cosine minimum at180 gives highest Z', 120, 180, [100, 630, 400], 2, 'max', 405],
]) test(`continuous bounds include ${name}`, () => {
  const m = compileBellMotion(raw({ keyframes: [key('a', 0, angle0, 300), key('b', 100, angle1, 300)] }));
  const [r] = headSweepBounds(m, 0, 100);
  containsSphere(m, r.bounds, { x: point[0], y: point[1], z: point[2] });
  close(r.bounds[bound][axis], expected, name);
});

test('sliding negative-axis multi-keyframe sweep encloses independent interior witnesses, including reversals', () => {
  const m = compileBellMotion(raw({ horizontalAxis: [-0.6, 0.8], slideAxis: [-0.8, -0.6], keyframes: [
    key('a', 0, -160, 280, -40), key('b', 17, 160, 340, 80),
    key('c', 33, -100, 200, -100), key('d', 80, 20, 400, 50),
  ] }));
  const ranges = headSweepBounds(m, -100, 1000);
  assert.deepEqual(ranges.map(r => [r.fromMs, r.toMs]), [[0, 17], [17, 33], [33, 80]]);
  for (let i = 0; i < ranges.length; i++) {
    const a = m.keyframes[i], b = m.keyframes[i + 1];
    // Every convex interpolation weight is attained because smoothstep is
    // continuous, monotone and onto[0,1]; no need to duplicate time evaluation.
    for (let n = 0; n <= 200; n++) {
      const q = n / 200;
      containsSphere(m, ranges[i].bounds, poseAtParameters(m,
        (1 - q) * a.angleDegrees + q * b.angleDegrees,
        (1 - q) * a.slideWorld + q * b.slideWorld,
        (1 - q) * a.pivotHeightWorld + q * b.pivotHeightWorld), `interval${i},q${q}`);
    }
  }
  assert.deepEqual(headSweepBounds(m, 10, 40).map(r => [r.fromMs, r.toMs]), [[10, 17], [17, 33], [33, 40]]);
  for (const [from, to, t] of [[-10, -1, 0], [100, 200, 80], [17, 17, 17]]) {
    const r = headSweepBounds(m, from, to); assert.equal(r.length, 1); assert.equal(r[0].fromMs, t); assert.equal(r[0].toMs, t);
    containsSphere(m, r[0].bounds, sampleBellMotion(m, t).head);
  }
});

test('fast head passes through actor between two clear endpoints and still reports possible exposure', () => {
  const m = compileBellMotion(raw({ worldPerImage: 1, pivotImage: [0, 0], headRadiusWorld: 1,
    keyframes: [key('a', 0, -60, 110), key('b', 10, 60, 110)] }));
  const a = actor(0, 0, 'ground', 1, 20);
  assert.equal(headTouchesActor(m, 0, a), false); assert.equal(headTouchesActor(m, 10, a), false);
  assert.equal(headTouchesActor(m, 5, a), true, 'Analytic angle0 puts head(0,0,10) inside box');
  for (const interval of [4, 20]) {
    const r = inspectBellExposure(m, 0, 10, a, a, interval);
    assert.equal(r.possibleExposure, true); assert.deepEqual(r.exactEndpointContacts, { from: false, to: false });
    assert.ok(r.intervals.some(s => s.fromMs <= 5 && s.toMs >= 5));
    assert.equal(r.physicalPoseApproved, false); assert.equal(r.kind, 'conservative-continuous-sphere-bounds-not-damage');
  }
});

test('X-then-Y endpoint envelope detects an intermediate corner contact with no endpoint contact', () => {
  const m = stationaryAt([2, -2, 10], { headRadiusWorld: 0.25 });
  const a = actor(-2, -2, 'ground', 0.5, 20), b = actor(2, 2, 'ground', 0.5, 20);
  const r = inspectBellExposure(m, 100, 120, a, b);
  assert.deepEqual(r.exactEndpointContacts, { from: false, to: false });
  assert.equal(headTouchesActor(m, 110, actor(2, -2, 'ground', 0.5, 20)), true);
  assert.equal(r.possibleExposure, true);
});

for (const [fromLayer, toLayer, seam, height, direction] of [
  ['ground', 'stair', 652, 40, -1], ['stair', 'ground', 652, 40, 1],
  ['stair', 'half', 602, 280, -1], ['half', 'stair', 602, 280, 1],
]) test(`cross-seam ${fromLayer}->${toLayer} retains hazard at external time`, () => {
  const m = stationaryAt([100, seam, height]);
  const a = actor(100, seam - direction * 0.25, fromLayer), b = actor(100, seam + direction * 0.25, toLayer);
  const r = inspectBellExposure(m, 400, 416, a, b);
  assert.equal(r.fromMs, 400); assert.equal(r.toMs, 416); assert.equal(r.possibleExposure, true);
  assert.equal(r.exactEndpointContacts.from, true); assert.equal(r.exactEndpointContacts.to, true);
  assert.ok(r.intervals.every(s => s.fromMs >= 400 && s.toMs <= 416));
});

test('conservative sphere AABB can overlap a box corner while exact sphere never touches', () => {
  const m = stationaryAt([1.9, 1.9, 1], { headRadiusWorld: 1 });
  const a = actor(0, 0, 'ground', 1, 2);
  assert.ok(Math.hypot(0.9, 0.9) > 1, 'Analytic nearest-corner miss for this constant pose');
  const r = inspectBellExposure(m, 0, 200, a);
  assert.equal(r.possibleExposure, true); assert.deepEqual(r.exactEndpointContacts, { from: false, to: false });
  for (const t of [0, 50, 100, 200]) assert.equal(headTouchesActor(m, t, a), false);
});

test('endpoint envelope false positive on an X-then-Y path is diagnostic, not collision or damage', () => {
  const m = stationaryAt([-2, 2, 10], { headRadiusWorld: 0.25 });
  const a = actor(-2, -2, 'ground', 0.5, 20), b = actor(2, 2, 'ground', 0.5, 20);
  // Horizontal leg y=-2 and vertical leg x=2 remain4 units from head on at
  // least one axis: exact contact impossible for every point of both legs.
  assert.ok(4 - 0.5 > 0.25);
  const r = inspectBellExposure(m, 0, 20, a, b);
  assert.equal(r.possibleExposure, true); assert.deepEqual(r.exactEndpointContacts, { from: false, to: false });
});

test('head-only clear result cannot certify an assembly: exposed rope passes through body while head misses', () => {
  const m = stationaryAt([0, 0, 100], { headRadiusWorld: 1,
    floor: { groundHeightWorld: 0, halfHeightWorld: 150, stairBottomY: 652, stairTopY: 602 } });
  const a = actor(0, 0, 'half', 1, 88), r = inspectBellExposure(m, 0, 20, a);
  assert.equal(r.possibleExposure, false); assert.equal(headTouchesActor(m, 10, a), false);
  const s = sampleBellMotion(m, 10), body = actorVolume(m, a);
  assert.ok(s.ropeEnd.z < 170 && s.pivot.z > 170 && body.min[2] < 170 && body.max[2] > 170,
    'Interior rope point(0,0,170) is in body: head-only absence is not assembly safety');
  assert.equal(r.physicalPoseApproved, false);
});

test('real source schema uses all carriage knots, exposed rope120, ramp608 and explicitly mapped beamtop244', () => {
  const input = mappedPlanInput(), before = structuredClone(input), m = compileBellMotion(input);
  assert.deepEqual(input, before); assert.equal(m.exposedRopeLengthWorld, 120);
  assert.equal(plan.motion.floor.rampTopY, 608); assert.equal(plan.mechanism.footBeam.topHeightWorld, 244);
  const center = sampleBellMotion(m, 2275);
  close(center.pivot.x, 949); close(center.pivot.y, 627); close(center.head.y, 627);
  close(center.head.z, 228.36363636363637); close(center.angleDegrees, 0);
  close(sampleBellMotion(m, 9300).pivot.y, 560);
  for (const k of input.keyframes) {
    const s = sampleBellMotion(m, k.timeMs);
    close(s.pivot.y, 634 - k.slideWorld / input.worldPerImage);
    close(s.slideWorld, k.slideWorld); close(s.pivot.z, k.pivotHeightWorld);
    close(worldDistance(s.pivot, s.head, m.worldPerImage), 140);
    close(worldDistance(s.pivot, s.ropeEnd, m.worldPerImage), 120);
  }
  const lo = actorVolume(m, actor(949, 616, 'stair', 22));
  const half = 22 / input.worldPerImage;
  close(lo.min[2], 240 * (652 - 616 - half) / 44);
  close(lo.max[2], 240 * (652 - 616 + half) / 44 + 88);
  close(floorHeightAt(m, 'stair', 608), 240);
  const npc = actorVolume(m, plan.actors.aQue);
  close(npc.min[2], 240); close(npc.max[2], 332);
  const ranges = headSweepBounds(m, 0, m.durationMs);
  assert.equal(ranges.length, input.keyframes.length - 1);
  for (let i = 0; i < ranges.length; i++) {
    const a = input.keyframes[i], b = input.keyframes[i + 1];
    for (const q of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) containsSphere(m, ranges[i].bounds,
      poseAtParameters(m, a.angleDegrees * (1 - q) + b.angleDegrees * q,
        a.slideWorld * (1 - q) + b.slideWorld * q, a.pivotHeightWorld * (1 - q) + b.pivotHeightWorld * q));
  }
});

for (const [label, mutate] of [
  ['zero scale', p => { p.worldPerImage = 0; }], ['NaN scale', p => { p.worldPerImage = NaN; }],
  ['string radius', p => { p.headRadiusWorld = '5'; }], ['negative rope', p => { p.ropeLengthWorld = -1; }],
  ['infinite body', p => { p.actorBodyHeightWorld = Infinity; }], ['nonfinite pivot', p => { p.pivotImage[0] = Infinity; }],
  ['nonunit swing axis', p => { p.horizontalAxis = [1, 1]; }], ['nonunit slide axis', p => { p.slideAxis = [0, 2]; }],
  ['NaN slide', p => { p.keyframes[1].slideWorld = NaN; }], ['infinite slide', p => { p.keyframes[1].slideWorld = Infinity; }],
  ['rope endpoint mismatch', p => { p.exposedRopeLengthWorld = 96; }], ['head larger than rope', p => { p.headRadiusWorld = 101; }],
  ['ramp above seam in Y', p => { p.floor.rampTopY = 601; }], ['ramp equals bottom', p => { p.floor.rampTopY = 652; }],
  ['nonfinite ramp', p => { p.floor.rampTopY = NaN; }], ['reversed elevation', p => { p.floor.halfHeightWorld = 0; }],
  ['reversed seams', p => { p.floor.stairTopY = 700; }], ['duplicate times', p => { p.keyframes[1].timeMs = 0; }],
  ['first time nonzero', p => { p.keyframes[0].timeMs = 1; }], ['nonfinite time', p => { p.keyframes[1].timeMs = Infinity; }],
  ['duplicate IDs', p => { p.keyframes[1].id = 'a'; }], ['missing keys', p => { p.keyframes = []; }],
  ['angle outside range', p => { p.keyframes[1].angleDegrees = 181; }], ['NaN pivot height', p => { p.keyframes[1].pivotHeightWorld = NaN; }],
  ['unknown patch layer', p => { p.floor.supportPatches = [{ layerId: 'roof', bounds: [0, 0, 2, 2], topHeightWorld: 5 }]; }],
  ['zero patch width', p => { p.floor.supportPatches = [{ layerId: 'half', bounds: [0, 0, 0, 2], topHeightWorld: 244 }]; }],
  ['NaN patch height', p => { p.floor.supportPatches = [{ layerId: 'half', bounds: [0, 0, 2, 2], topHeightWorld: NaN }]; }],
]) test(`invalid schema rejects ${label} before sampling`, () => {
  const p = raw(); mutate(p); const before = structuredClone(p);
  assert.throws(() => compileBellMotion(p)); assert.deepEqual(p, before);
});

test('invalid query/actor parameters throw, while allowed clamped and zero-width time queries stay finite', () => {
  const m = compileBellMotion(raw()), a = actor();
  for (const t of [NaN, Infinity, -Infinity, '10', undefined]) assert.throws(() => sampleBellMotion(m, t));
  for (const layer of ['roof', '', undefined]) assert.throws(() => floorHeightAt(m, layer, 630));
  assert.throws(() => floorHeightAt(m, 'half', NaN));
  for (const bad of [null, { ...a, position: [NaN, 630] }, { ...a, halfSizeWorld: 0 }, { ...a, bodyHeightWorld: -1 }, { ...a, layerId: 'roof' }]) {
    assert.throws(() => actorVolume(m, bad)); assert.throws(() => headTouchesActor(m, 0, bad));
  }
  for (const [from, to] of [[10, 0], [0, Infinity], [NaN, 20]]) assert.throws(() => headSweepBounds(m, from, to));
  for (const [from, to, dt] of [[0, 251, 4], [10, 0, 4], [0, Infinity, 4], [0, 20, 0], [0, 20, -1], [0, 20, NaN], [0, 20, 21]]) {
    assert.throws(() => inspectBellExposure(m, from, to, a, a, dt));
  }
  for (const [from, to] of [[-100, -50], [-10, 0], [20, 20], [0, 250], [1100, 1200]]) {
    finiteTree(inspectBellExposure(m, from, to, a)); finiteTree(headSweepBounds(m, from, to));
  }
});

test('source plan bytes and pending approvals are unchanged; no full mechanism safety claim', () => {
  assert.deepEqual(readFileSync(PLAN_PATH), planBytes);
  assert.equal(plan.userReview, 'pending'); assert.equal(plan.artReview, 'pending'); assert.equal(plan.productionApproved, false);
  assert.match(plan.consumerContract.headOnlyPreview, /head-volume|head.only/i);
});
