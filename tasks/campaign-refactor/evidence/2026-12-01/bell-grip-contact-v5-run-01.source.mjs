// Independent, finite own-handle localization only. Read-only inputs; JSON stdout.
// Reuses the interval-IK construction documented in Parfit run02/audit (bound below),
// but replaces whole-arm AABB overlap with an analytic projection proof for EVERY
// point of the solid intersection. Never imports the old audit's top-level scan.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/';
const expected = {
  [dir + 'bell-held-strike-v4.json']: '59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c',
  [dir + 'bell-v4-return-contact.json']: 'be9b198629bf36f4a664075798ae807f4492b741fa2bb9be39dba87c04cabc14',
  [dir + 'bell-v4-return-contact-audit.mjs']: '7e3d91b201d8087a17bf42a727b950948d03a7b987a8016a2506cc997a6cc04c',
  [dir + 'bell-v4-return-contact-run-02.json']: 'dacbf660be62ba796f5bd242852bd7dc09735f7dde30b600ebd24b2b08111032',
  [dir + 'bell-mechanism-v2.json']: '7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425',
  'tools/lib/bell-held-geometry.mjs': '96b54ae526e18b276c96bc0fa2334aa9192604b47959c4cc59670e4e673c44b9',
};
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(root + p)).digest('hex');
const bindings = Object.entries(expected).map(([path, sha256]) => ({ path, sha256, actual: sha(path) }));
for (const b of bindings) assert.equal(b.actual, b.sha256, `changed source ${b.path}`);
const read = n => JSON.parse(fs.readFileSync(root + dir + n, 'utf8'));
const V = read('bell-held-strike-v4.json'), D = read('bell-v4-return-contact.json');
const B = read('bell-mechanism-v2.json'), prior = read('bell-v4-return-contact-run-02.json');
const npc = V.actors.npc, post = V.clips.post, handles = V.handles, S = V.coordinates.worldPerImage;
assert.equal(npc.upperArmLengthWorld, 24); assert.equal(npc.forearmLengthWorld, 24);
assert.equal(npc.armRadiusWorld, 3); assert.equal(npc.handRadiusWorld, 3);
assert.equal(handles.rods.radiusWorld, 2); assert.equal(handles.distalGripContactZoneRadiusWorld, 6);
assert.deepEqual([handles.rods.fromTangentWorld - handles.gripTangentWorld,
  handles.rods.toTangentWorld - handles.gripTangentWorld], [-9, 3]);
assert.deepEqual(npc.operatingRoot, [975, 588]); assert.deepEqual(handles.sideOffsetsWorld, [-8, 8]);
assert.deepEqual(npc.shoulderOffsetsWorld, [[0, -12], [0, 12]]);
assert.deepEqual(npc.restHandOffsetsWorld, [[-10, -10, 38], [-10, 10, 38]]);
assert.equal(npc.shoulderZWorld, 308); assert.equal(npc.restHandZWorld, 286);
assert.deepEqual(B.motion.horizontalAxis, [1, 0]); assert.deepEqual(B.motion.slideAxis, [0, -1]);
assert.deepEqual(post.handPhases, [
  { fromMs: 0, toMs: 5000, mode: 'rest' },
  { fromMs: 5000, toMs: 5800, mode: 'rest-to-grip' },
  { fromMs: 5800, toMs: 10600, mode: 'grip' },
  { fromMs: 10600, toMs: 11200, mode: 'grip-to-rest' },
]);
for (const k of post.keyframes.filter(k => k.timeMs >= 5000)) {
  assert.equal(k.angleDegrees, 32); assert.ok(k.pivotHeightWorld >= 420 && k.pivotHeightWorld <= 428);
  if (k.timeMs <= 6400 || k.timeMs >= 10000) assert.equal(k.pivotHeightWorld, 420);
}
assert.equal(post.followingRoot.fromMs, 7600); assert.equal(post.followingRoot.toMs, 9400);
assert.equal(post.followingRoot.positionX, 975); assert.equal(post.followingRoot.formula, 'rootY=sampledHeadY; rootX=975');
assert.deepEqual(D.rootTimeline.npc.at(-1).to, [975, 588, 248]);
assert.equal(prior.continuous.armUnresolved.length, 6);
assert.ok(prior.continuous.armUnresolved.every(x => x.ownHandle && x.firstIntervalMs[0] >= 5000 && x.lastIntervalMs[1] <= 11200));

// Outward IEEE754 intervals, with one representable number of padding per basic
// operation. sqrt is additionally bracketed by outward-rounded square checks.
// Unlike a sampled grid, each cell encloses every parameter in its closed range.
const buf = new ArrayBuffer(8), dv = new DataView(buf);
function up(x) {
  if (x === Infinity) return x;
  if (x === 0) return Number.MIN_VALUE;
  dv.setFloat64(0, x); dv.setBigUint64(0, dv.getBigUint64(0) + (x > 0 ? 1n : -1n));
  return dv.getFloat64(0);
}
const down = x => -up(-x), I = (a, b = a) => [a, b];
const add = (a, b) => [down(a[0] + b[0]), up(a[1] + b[1])];
const sub = (a, b) => [down(a[0] - b[1]), up(a[1] - b[0])];
const mul = (a, b) => {
  const p = [a[0] * b[0], a[0] * b[1], a[1] * b[0], a[1] * b[1]];
  return [down(Math.min(...p)), up(Math.max(...p))];
};
const div = (a, b) => { assert.ok(b[0] > 0); return mul(a, [down(1 / b[1]), up(1 / b[0])]); };
const sq = a => [a[0] <= 0 && a[1] >= 0 ? 0 : down(Math.min(a[0] ** 2, a[1] ** 2)), up(Math.max(a[0] ** 2, a[1] ** 2))];
function sqrt(a) {
  assert.ok(a[0] >= 0);
  let lo = Math.max(0, down(Math.sqrt(a[0]))), hi = up(Math.sqrt(a[1]));
  while (lo > 0 && sq(I(lo))[1] > a[0]) lo = down(lo);
  while (sq(I(hi))[0] < a[1]) hi = up(hi);
  return [lo, hi];
}
const va = (a, b) => a.map((x, i) => add(x, b[i]));
const vs = (a, b) => a.map((x, i) => sub(x, b[i]));
const vm = (a, k) => a.map(x => mul(x, k));
const dot = (a, b) => a.map((x, i) => mul(x, b[i])).reduce(add, I(0));
const norm2 = a => a.map(sq).reduce(add, I(0));
const iv = a => a.map(x => I(x));
const hull = a => [Math.min(...a.map(x => x[0])), Math.max(...a.map(x => x[1]))];
// 32deg < 1rad; Taylor terms through degree23/22. The next alternating
// term bounds the remainder. pi is enclosed by explicit decimal bounds.
const angle = div(mul(I(32), I(3.141592653589793, 3.141592653589794)), I(180));
function trig(sine) {
  let term = sine ? angle : I(1), total = term;
  for (let k = 1; k <= 11; k++) {
    term = div(mul(term, mul(I(-1), sq(angle))), I(sine ? (2 * k) * (2 * k + 1) : (2 * k - 1) * (2 * k)));
    total = add(total, term);
  }
  const next = div(mul(term, mul(I(-1), sq(angle))), I(sine ? 24 * 25 : 23 * 24));
  const e = Math.max(Math.abs(next[0]), Math.abs(next[1]));
  return add(total, I(-e, e));
}
const sn = trig(true), cs = trig(false), T = [cs, I(0), sn], N = [mul(I(-1), sn), I(0), cs];
assert.ok(Math.sin(32 * Math.PI / 180) >= sn[0] && Math.sin(32 * Math.PI / 180) <= sn[1]);
assert.ok(Math.cos(32 * Math.PI / 180) >= cs[0] && Math.cos(32 * Math.PI / 180) <= cs[1]);
const headX = add(mul(sub(I(B.motion.pivotImage[0]), I(npc.operatingRoot[0])), I(S)), mul(I(B.motion.ropeLengthWorld), sn));
const gripX = add(headX, mul(I(handles.gripTangentWorld), cs));
const gripLowZ = add(sub(I(420), mul(I(B.motion.ropeLengthWorld), cs)), mul(I(handles.gripTangentWorld), sn));
function pose(q, lift, side) {
  const g = [gripX, I(handles.sideOffsetsWorld[side]), add(gripLowZ, lift)];
  const sh = vs(iv([...npc.shoulderOffsetsWorld[side], npc.shoulderZWorld]), g);
  const rest = vs(iv([...npc.restHandOffsetsWorld[side].slice(0, 2), npc.restHandZWorld]), g);
  // Grip is the origin; eliminate the repeated rest/grip dependency algebraically.
  const hand = vm(rest, sub(I(1), q)), d = vs(hand, sh);
  const perp = [mul(I(-1), d[2]), I(0), d[0]];
  const h2 = sub(I(24 ** 2), mul(I(.25), norm2(d)));
  const n2 = add(sq(d[0]), sq(d[2]));
  assert.ok(h2[0] > 0 && n2[0] > 0, 'IK has real nonzero denominator throughout cell');
  const elbow = va(vm(va(sh, hand), I(.5)), vm(perp, div(sqrt(h2), sqrt(n2))));
  const wrist = va(hand, vm(vs(elbow, hand), I(.25)));
  return { hand, elbow, wrist, rest, shoulder: sh };
}

// Exact geometric lemma: P in the radius2 handle capsule =>
// b^2+y^2+distance(a,[-9,3])^2 <= 4, for P-G=aT+bN+yY.
// In a radius3 arm capsule, a lies between endpoint a extrema +/-3.
// Thus EVERY solid-intersection point lies within sqrt(max|a|^2+4).
// If both endpoint b maxima+3 < -2, the solid intersection is empty.
// No use of one closest-point witness as a substitute for full-set containment.
const families = [
  { id: 'approach-and-withdrawal', parameter: 'q', range: [0, 1], cells: 256,
    phases: [{ timeMs: [5000, 5800], formula: 'q=s((t-5000)/800)' }, { timeMs: [10600, 11200], formula: 'q=1-s((t-10600)/600)' }] },
  { id: 'grip', parameter: 'liftWorld', range: [0, 8], cells: 256,
    phases: [{ timeMs: [5800, 10600], formula: 'q=1; lift in [0,8]; relative Y translation cancels' }] },
];
const certificate = [], summary = [];
for (const family of families) for (const side of [0, 1]) {
  const stats = Object.fromEntries(['hand', 'wrist-distal', 'forearm-proximal'].map(id => [id, {
    component: `${id}-${side}`, obstacle: `handle-${side}`, emptyCells: 0, localizedCells: 0,
    axialRangeWorld: null, radialDistanceUpperWorld: 0, minimumNormalSeparationWorld: null,
  }]));
  for (let j = 0; j < family.cells; j++) {
    const lo = family.range[0] + (family.range[1] - family.range[0]) * j / family.cells;
    const hi = family.range[0] + (family.range[1] - family.range[0]) * (j + 1) / family.cells;
    const p = pose(family.parameter === 'q' ? I(lo, hi) : I(1), family.parameter === 'q' ? I(0) : I(lo, hi), side);
    // Needed for the exact onset formula below: moving along hand->elbow
    // strictly decreases b. y is analytic: side0 H_y=-2(1-q), E_y=-3+q;
    // side1 is its reflection. Therefore distance to the infinite rod axis
    // is minimized at the hand for the distal segment, in every cell.
    const towardElbowNormal = dot(vs(p.elbow, p.hand), N);
    assert.ok(towardElbowNormal[1] < 0, 'forearm must point away from handle axis');
    const endpoints = { hand: [p.hand], 'wrist-distal': [p.hand, p.wrist], 'forearm-proximal': [p.wrist, p.elbow] };
    const entries = {};
    for (const [name, points] of Object.entries(endpoints)) {
      const normal = hull(points.map(x => dot(x, N))), axial = add(hull(points.map(x => dot(x, T))), I(-3, 3));
      const gap = down(-2 - up(normal[1] + 3));
      const radius = sqrt(add(sq(axial), I(4)))[1];
      const empty = gap > 0;
      assert.ok(empty || (name !== 'forearm-proximal' && radius < 6), `unclosed ${family.id} ${name}-${side} cell${j}`);
      const s = stats[name];
      if (empty) {
        s.emptyCells++;
        s.minimumNormalSeparationWorld = Math.min(s.minimumNormalSeparationWorld ?? Infinity, gap);
      } else {
        s.localizedCells++;
        s.axialRangeWorld = s.axialRangeWorld ? hull([s.axialRangeWorld, axial]) : axial;
        s.radialDistanceUpperWorld = Math.max(s.radialDistanceUpperWorld, radius);
      }
      entries[name] = { centerlineNormalRangeWorld: normal, solidAxialRangeWorld: axial,
        separationLowerWorld: gap, intersectionRadiusUpperWorld: empty ? null : radius,
        conclusion: empty ? 'empty-by-strict-separating-plane' : 'entire-intersection-inside-radius6' };
    }
    certificate.push({ family: family.id, side, parameterRange: [lo, hi], towardElbowNormalWorld: towardElbowNormal, entries });
  }
  summary.push({ family: family.id, side, components: Object.values(stats) });
}

// Hand projection lies in finite rod throughout approach, not merely its infinite
// supporting line. Hence exact hand/wrist first contact is (1-q)*rho=3+2.
const rest = pose(I(0), I(0), 0).rest, restAxial = dot(rest, T);
assert.ok(restAxial[0] > 0 && restAxial[1] < 3);
assert.ok(dot(rest, N)[1] < 0);
const rho = sqrt(add(sq(dot(rest, N)), sq(rest[1])));
const qContact = sub(I(1), div(I(5), rho));
function smooth(u) { return mul(sq(u), sub(I(3), mul(I(2), u))); }
function inverseSmooth(target) {
  let lo = 0, hi = 1;
  for (let j = 0; j < 60; j++) {
    const mid = (lo + hi) / 2, v = smooth(I(mid));
    if (v[1] < target[0]) lo = mid;
    else if (v[0] > target[1]) hi = mid;
    else break;
  }
  return I(lo, hi);
}
const startMs = add(I(5000), mul(I(800), inverseSmooth(qContact)));
const endMs = add(I(10600), mul(I(600), inverseSmooth(sub(I(1), qContact))));

// Reuse run02 exact diagnostic positions as an independent provenance crosscheck,
// not as the continuous proof. Absolute-world vs grip-relative arithmetic may
// differ at tiny binary64 rounding scale; this check tolerates at most1e-7world.
const crosschecks = [];
for (const s of prior.snapshots.filter(s => s.roots.postTimeMs >= 5000)) {
  const t = s.roots.postTimeMs;
  const q = t <= 5800 ? ((t - 5000) / 800) ** 2 * (3 - 2 * ((t - 5000) / 800)) : t <= 10600 ? 1 : 0;
  const lift = t >= 7000 && t <= 9400 ? 8 : 0;
  assert.ok([5000, 5800, 7600, 8400, 9200, 11200].includes(t), 'unexpected prior snapshot; derive its exact phase before using');
  for (const old of s.dual24) {
    const p = pose(I(q), I(lift), old.side);
    let maxError = 0;
    for (const key of ['hand', 'elbow', 'shoulder']) for (let axis = 0; axis < 3; axis++) {
      const actual = old[key + 'World'][axis] - old.gripWorld[axis], expected = p[key][axis];
      const error = Math.max(0, expected[0] - actual, actual - expected[1]);
      maxError = Math.max(maxError, error);
      assert.ok(error < 1e-7, `run02 model mismatch ${t} ${key} ${axis}`);
    }
    crosschecks.push({ postTimeMs: t, side: old.side, maximumIntervalExcessWorld: maxError });
  }
}
for (const b of bindings) assert.equal(sha(b.path), b.sha256, `source changed during audit ${b.path}`);
const output = {
  id: 'bell-grip-contact-v5', status: 'GREEN-finite-own-handle-containment-only', humanReview: 'pending',
  geometryChanged: false, productionApproved: false, recordedAt: new Date().toISOString(),
  scope: 'Only the six run02 own-handle groups, post5000..11200, dual24 radius3 arm/hand and radius2 handle. No rig/support/dynamics certification.',
  bindings, script: { path: dir + 'bell-grip-contact-v5-audit.mjs', sha256: sha(dir + 'bell-grip-contact-v5-audit.mjs') },
  priorUnresolvedRetained: prior.continuous.armUnresolved,
  coordinates: { origin: 'instantaneous grip G for the SAME side', aAxis: 'T=[cos32,0,sin32]', bAxis: 'N=[-sin32,0,cos32]', yAxis: '[0,1,0]', units: 'world', sin32: sn, cos32: cs },
  proof: {
    handleSolidExact: 'b^2+y^2+distance(a,[-9,3])^2 <= 4',
    handSolidExact: '|P-H|^2 <=9',
    wristSolidExact: 'min(lambda in [0,1/4]) |P-H-lambda*(E-H)|^2 <=9',
    proximalSolidExact: 'min(lambda in [1/4,1]) |P-H-lambda*(E-H)|^2 <=9',
    domainReduction: 'Approach/withdrawal: q in[0,1], lift0. Grip: q1,lift in[0,8]. Equal translation in Y cancels for G,shoulder,rest,elbow and hand. Sides are reflections, each is also independently enclosed.',
    localization: 'If centerline b_max+3 < -2 then empty. Otherwise the full intersection has a in endpoint_projection+[-3,3] and b^2+y^2<=4; norm upper=sqrt(max(a^2)+4)<6.',
    numericalMethod: 'Closed dyadic cells cover the whole parameter range, outward IEEE754 intervals; sqrt bracket checked with outward squares; sin/cos Taylor with alternating remainder and pi interval. No endpoint sampling inference.',
    limitation: 'Enclosing position ranges, not minimal/tight intersection extrema; all boundary contacts included. Analytic ideal schema geometry; run02 binary64 positions crosschecked separately.',
  },
  families, summary,
  exactContactTimeline: {
    rhoWorld: rho, restAxialWorld: restAxial, firstContactQ: qContact,
    formula: 'q*=1-5/sqrt(rest_b^2+rest_y^2). Hand and wrist intersect iff q>=q* during approach/withdrawal, and throughout grip. Proximal forearm never intersects.',
    approachFirstContactMs: startMs, withdrawalLastContactMs: endMs,
    contactMeaning: 'Closed solid intersection (includes tangent boundaries); exact onset applies to BOTH sides and hand/wrist only. It is not a physical contact-force or gripping event.',
  },
  crosschecks, intervalCellCount: certificate.length, certificate,
};
console.log(JSON.stringify(output, null, 2));
