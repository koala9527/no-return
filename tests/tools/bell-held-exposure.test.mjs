import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from '../../tools/lib/bell-held-geometry.mjs';
import { compileBellMotion } from '../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, inspectBellAssemblyExposure } from '../../tools/lib/bell-assembly-study.mjs';
import { inspectBellHeldCoreExposure } from '../../tools/lib/bell-held-exposure.mjs';
import { createBellMotionSession } from '../../tools/lib/bell-motion-session.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIR = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = path => JSON.parse(fs.readFileSync(ROOT + DIR + path, 'utf8'));
const heldPlan = read('bell-held-strike-v4.json'), baseline = read('bell-mechanism-v2.json');
const held = compileBellHeldGeometry(heldPlan, baseline), assembly = held.clips.core.assembly;
const S = 6144 / 1254;
const inspect = (from, to, actor) => inspectBellHeldCoreExposure(held, assembly, from, to, actor);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
const touches = (a, b) => a.min.every((v, i) => v <= b.max[i] && a.max[i] >= b.min[i]);
const pointBox = (p, halfWorld = .02) => ({ min: p.map((v, i) => v - halfWorld / (i < 2 ? S : 1)),
  max: p.map((v, i) => v + halfWorld / (i < 2 ? S : 1)) });
const handle = (frame, side = 0) => frame.handles.find(c => c.id === `permanent-handle-${side}`);
const far = { min: [-1000, -1000, -1000], max: [-999, -999, -999] };
const sha = path => createHash('sha256').update(fs.readFileSync(ROOT + path)).digest('hex');

// Independent smoothstep/endpoint arithmetic; no exposure code computes the
// expected path or capsule padding for these containment tests.
function independentHandle(t, side, along = 29) {
  const keys = baseline.motion.keyframes;
  t = Math.max(0, Math.min(keys.at(-1).timeMs, t));
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1].timeMs) i++;
  const a = keys[i], b = keys[i + 1], u = (t - a.timeMs) / (b.timeMs - a.timeMs), q = u * u * (3 - 2 * u);
  const angle = (a.angleDegrees + q * (b.angleDegrees - a.angleDegrees)) * Math.PI / 180;
  const z = a.pivotHeightWorld + q * (b.pivotHeightWorld - a.pivotHeightWorld);
  const slide = a.slideWorld + q * (b.slideWorld - a.slideWorld);
  return [949 + (140 * Math.sin(angle) + along * Math.cos(angle)) / S,
    634 - slide / S + (side ? 8 : -8) / S,
    z - 140 * Math.cos(angle) + along * Math.sin(angle)];
}

test('binds frozen v4 and adds a handle-only diagnostic absent from legacy session inspector', () => {
  assert.equal(sha(DIR + 'bell-held-strike-v4.json'), '59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c');
  const actor = pointBox(independentHandle(1300, 0));
  const old = inspectBellAssemblyExposure(assembly, 1300, 1300, actor), current = inspect(1300, 1300, actor);
  assert.equal(old.possibleExposure, false, 'the legacy component set really misses this location');
  assert.deepEqual(current.componentIds, ['permanent-handle-0']); assert.equal(current.possibleExposure, true);
  assert.equal(current.kind, 'conservative-continuous-held-core-AABB-exposure-not-damage');
});

test('mid-interval handle contact survives when BOTH endpoint handle volumes are clear', () => {
  const actor = pointBox(independentHandle(1300, 0));
  for (const t of [1175, 1425]) assert.ok(sampleBellHeldGeometry(held, 'core', t).handles.every(h => !touches(h.bounds, actor)));
  const point = independentHandle(1300, 0);
  assert.ok(touches(pointBox(point, 0), actor), 'actual centerline endpoint passes through actor at intermediate time');
  const current = inspect(1175, 1425, actor);
  assert.ok(current.heldHandleComponentIds.includes('permanent-handle-0'));
  assert.ok(current.intervals.some(i => i.fromMs <= 1300 && i.toMs >= 1300 && i.heldHandleComponentIds.includes('permanent-handle-0')));
  assert.equal(current.intervals.every(i => i.toMs - i.fromMs <= 4 + 1e-10), true);
});

test('rotating handles use full pivot-to-head140 and orthogonal tangent29, not29 or140 alone', () => {
  const result = inspect(1198, 1202, far), i = result.intervals[0], radius = Math.sqrt(140 ** 2 + 29 ** 2);
  for (const h of i.handleEnvelopes) {
    near(h.angularRadiusWorld, radius); assert.ok(h.angularRadiusWorld > 140);
    near(h.capsuleRadiusWorld, 2);
    const u0 = (1198 - 700) / 1200, u1 = (1202 - 700) / 1200;
    const peak = Math.max(u0, Math.min(.5, u1));
    const angleRate = (Math.PI / 2) * 6 * peak * (1 - peak) / 1200;
    near(i.derivativeBounds.angleRadiansPerMs, angleRate);
    const expectedX = radius * angleRate * 2 / S, expectedZ = radius * angleRate * 2;
    near(h.padding[0], expectedX, 1e-10); near(h.padding[2], expectedZ, 1e-10);
    assert.ok(h.padding[0] > 140 * angleRate * 2 / S);
  }
});

test('whole capsule including ends, middle, two sides and radius fits each local continuous envelope', () => {
  // Three short windows cover rotation, key crossing, height and slide. This
  // is finite local envelope testing, not a new full sequence audit.
  for (const [lo, hi] of [[1198, 1214], [2269, 2281], [8780, 8796]]) {
    const result = inspect(lo, hi, far);
    for (const interval of result.intervals) for (const side of [0, 1]) {
      const h = interval.handleEnvelopes.find(h => h.id === `permanent-handle-${side}`);
      for (let n = 0; n <= 8; n++) for (const along of [17, 23, 29]) {
        const point = independentHandle(interval.fromMs + (interval.toMs - interval.fromMs) * n / 8, side, along);
        for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
          const surface = [...point]; surface[axis] += sign * 2 / (axis < 2 ? S : 1);
          assert.ok(surface.every((v, j) => v >= h.bounds.min[j] && v <= h.bounds.max[j]), `omitted ${side}/${along}/${axis}/${n}`);
        }
      }
    }
  }
});

test('radius uses mixed image/world units and includes closed contact; no implicit cap-to-grip shortening', () => {
  const t = 1300, p = independentHandle(t, 0, 29);
  // At angle0 handle lies along+X. Test its spherical cap beyond the rod's
  // end (29), not merely the grip at26 or the centerline endpoint.
  const tangent = [p[0] + 2 / S, p[1], p[2]];
  assert.ok(inspect(t, t, pointBox(tangent, 0)).heldHandleComponentIds.includes('permanent-handle-0'));
  const outside = [p[0] + (2 + .01) / S, p[1], p[2]];
  assert.equal(inspect(t, t, pointBox(outside, 0)).heldHandleComponentIds.includes('permanent-handle-0'), false);
  const zContact = [p[0], p[1], p[2] + 2];
  assert.ok(inspect(t, t, pointBox(zContact, 0)).heldHandleComponentIds.includes('permanent-handle-0'));
  for (const side of [0, 1]) assert.ok(inspect(t, t, pointBox(independentHandle(t, side, 17))).heldHandleComponentIds.includes(`permanent-handle-${side}`));
  const h0 = handle(sampleBellHeldGeometry(held, 'core', t), 0), h1 = handle(sampleBellHeldGeometry(held, 'core', t), 1);
  near((h1.from[1] - h0.from[1]) * S, 16);
});

test('core keyframes split intervals including changing slope/angle derivatives', () => {
  const result = inspect(2269, 2281, far);
  assert.ok(result.intervals.some(i => i.toMs === 2275)); assert.ok(result.intervals.some(i => i.fromMs === 2275));
  assert.ok(result.intervals.every(i => !(i.fromMs < 2275 && i.toMs > 2275)));
  assert.ok(result.intervals.every(i => i.toMs - i.fromMs <= 4));
  assert.equal(result.intervalLimitMs, 4);
});

test('new fixed props supplement original static components; hollow cavity remains conservatively flagged', () => {
  for (const c of held.fixedComponents) {
    const middle = c.bounds.min.map((v, i) => (v + c.bounds.max[i]) / 2);
    const result = inspect(13300, 13300, pointBox(middle));
    assert.ok(result.heldFixedComponentIds.includes(c.id)); assert.ok(result.staticComponentIds.includes(c.id));
  }
  const [x, y] = heldPlan.bell.centerImage, cavity = pointBox([x, y, 300], .1);
  assert.ok(heldPlan.bell.lowerBand.innerRadiusWorld > .2, 'entire tiny envelope is in empty cavity');
  const result = inspect(0, 0, cavity);
  assert.ok(result.heldFixedComponentIds.includes('bell-lower-band'));
  assert.ok(result.limits.some(s => s.includes('empty cavity'))); assert.equal(result.physicsVerified, false);
});

test('all support references, especially low plate, stay out of hazards; cradle remains a fixed prop', () => {
  const actor = pointBox([973, 588, 246], .1), result = inspect(13300, 13300, actor);
  const lowPlate = sampleBellHeldGeometry(held, 'core', 13300).supportComponents.find(c => c.id === 'low-beam-v4-support');
  assert.ok(touches(lowPlate.bounds, actor)); assert.equal(result.possibleExposure, false);
  const supportIds = sampleBellHeldGeometry(held, 'core', 0).supportComponents.map(c => c.id);
  for (const i of result.intervals) assert.ok(i.componentIds.every(id => !supportIds.includes(id)));
  assert.equal(result.supportReferencesExcluded, true);
  assert.ok(inspect(0, 0, pointBox([963, 588, 279])).heldFixedComponentIds.includes('cradle-plate'));
});

test('preserves every legacy assembly result and only adds stable deduplicated IDs', () => {
  const actor = { min: [900, 550, 0], max: [1000, 670, 800] };
  const base = inspectBellAssemblyExposure(assembly, 2150, 2400, actor), result = inspect(2150, 2400, actor);
  assert.ok(base.possibleExposure); assert.equal(result.intervals.length, base.intervals.length);
  for (const id of base.componentIds) assert.ok(result.componentIds.includes(id));
  result.intervals.forEach((i, n) => {
    assert.equal(i.fromMs, base.intervals[n].fromMs); assert.equal(i.toMs, base.intervals[n].toMs);
    assert.deepEqual(i.derivativeBounds, base.intervals[n].derivativeBounds);
    assert.ok(base.intervals[n].componentIds.every(id => i.componentIds.includes(id)));
    assert.equal(new Set(i.componentIds).size, i.componentIds.length);
  });
  assert.equal(new Set(result.componentIds).size, result.componentIds.length);
  assert.ok(result.componentIds.every(id => !id.startsWith('npc-full') && !id.startsWith('upper-arm') && !id.startsWith('hand-')));
});

test('zero-dt/frozen clock samples current pose and does not sweep previous or future motion', () => {
  const future = pointBox(independentHandle(1300, 0));
  assert.equal(inspect(1175, 1175, future).heldHandleComponentIds.length, 0);
  const at = inspect(1300, 1300, future), repeat = inspect(1300, 1300, future);
  assert.deepEqual(at, repeat); assert.equal(at.intervals.length, 1);
  assert.equal(at.intervals[0].fromMs, 1300); assert.equal(at.intervals[0].toMs, 1300);
  for (const h of at.intervals[0].handleEnvelopes) assert.ok(h.padding.every(p => p < 1e-9));
  const after = inspect(13400, 13420, far), end = inspect(13300, 13300, far);
  assert.equal(after.sampledFromMs, 13300); assert.equal(after.sampledToMs, 13300);
  assert.deepEqual(after.intervals, end.intervals);
});

test('session accepts bound additive inspector without clock ownership or damage', () => {
  const position = { x: heldPlan.bell.centerImage[0], y: heldPlan.bell.centerImage[1] };
  const snapshot = () => ({ unitId: 'bell', layerId: 'half', position: { ...position }, legal: true });
  const study = { snapshot, reset: snapshot, move: snapshot };
  const session = createBellMotionSession(study, assembly.motion, 22,
    (from, to, actor) => inspectBellHeldCoreExposure(held, assembly, from, to, actor));
  const result = session.advance({ x: 0, y: 0 }, 1000 / 60);
  assert.equal(result.clockMs, 0); assert.equal(result.assemblyDiagnosticsConfigured, true);
  assert.ok(result.lastAssemblyExposure.componentIds.includes('bell-lower-band'));
  assert.equal(result.diagnosticOnly, true); assert.equal(result.productionApproved, false);
  const paused = session.setPaused(true); assert.deepEqual(session.advance({ x: 0, y: 0 }, 250), paused);
});

test('rejects illegal dt/envelopes and noncompiled inputs instead of returning clear', () => {
  for (const [a, b] of [[-1, 0], [1, 0], [0, 250.001], [NaN, 1], [0, Infinity], [Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER + 1]]) {
    assert.throws(() => inspect(a, b, far));
  }
  for (const actor of [null, { min: [0, 0, 0], max: [-1, 1, 1] }, { min: [0, 0, NaN], max: [1, 1, 1] },
    { min: [0, 0], max: [1, 1, 1] }]) assert.throws(() => inspect(0, 0, actor));
  assert.throws(() => inspectBellHeldCoreExposure({}, assembly, 0, 0, far));
  assert.throws(() => inspectBellHeldCoreExposure(held, {}, 0, 0, far));
  assert.throws(() => inspectBellHeldCoreExposure(held, structuredClone(assembly), 0, 0, far));
  const hostile = { max: [1, 1, 1] }; Object.defineProperty(hostile, 'min', { enumerable: true, get() { throw Error('getter executed'); } });
  assert.throws(() => inspect(0, 0, hostile), /accessor/);
  assert.equal(inspect(0, 250, far).possibleExposure, false);
});

test('rejects mismatched core motion or assembly geometry; allows separate support-height patch', () => {
  assert.throws(() => inspectBellHeldCoreExposure(held, held.clips.post.assembly, 0, 0, far), /mismatch/);
  const wrongPlan = structuredClone(baseline); wrongPlan.mechanism.frame.columnHeightWorld += 1;
  wrongPlan.verticalSemantics.columnHeightWorld += 1;
  const wrong = compileBellAssembly(wrongPlan, compileBellMotion(wrongPlan.motion));
  assert.throws(() => inspectBellHeldCoreExposure(held, wrong, 0, 0, far), /geometry mismatch/);
  const motion = compileBellMotion({ ...baseline.motion, floor: { ...baseline.motion.floor,
    supportPatches: [{ layerId: 'half', bounds: [966, 583, 14, 10], topHeightWorld: 248 }] } });
  const patched = compileBellAssembly(baseline, motion);
  assert.deepEqual(inspectBellHeldCoreExposure(held, patched, 0, 0, far).componentIds, inspect(0, 0, far).componentIds);
});

test('never mutates source plans/compiled objects/actor; returned envelope mutations stay local', () => {
  const before = JSON.stringify([heldPlan, baseline, held, assembly]), actor = pointBox(independentHandle(1300, 0));
  const input = structuredClone(actor), result = inspect(1299, 1301, actor);
  result.actorEnvelope.min[0] = -123; result.intervals[0].handleEnvelopes[0].bounds.min[0] = -456;
  assert.deepEqual(actor, input); assert.equal(JSON.stringify([heldPlan, baseline, held, assembly]), before);
  const repeat = inspect(1299, 1301, actor); assert.notEqual(repeat.actorEnvelope.min[0], -123);
  assert.notEqual(repeat.intervals[0].handleEnvelopes[0].bounds.min[0], -456);
  assert.equal(repeat.productionApproved, false); assert.equal(repeat.physicalPoseApproved, false);
});
