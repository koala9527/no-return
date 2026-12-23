// Candidate authored skeleton only; no inferred anatomy, damage or physics.
// Output XY=image px; Z/radii/lengths=world. All IK arithmetic is world XYZ.
const compiled = new WeakSet();
const need = (ok, label) => { if (!ok) throw Error(`Invalid bell character: ${label}`); };
const finite = Number.isFinite;
const vector = (v, n, label) => need(Array.isArray(v) && v.length === n && v.every(finite), label);
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
function copy(v) {
  let count = 0; const active = new Set();
  const check = (o, depth) => {
    need(++count < 100000 && depth < 48, 'input size');
    if (o === null || ['string', 'boolean'].includes(typeof o)) return;
    if (typeof o === 'number') return need(finite(o), 'finite numbers');
    need(o && typeof o === 'object' && !active.has(o) && (Array.isArray(o) || Object.getPrototypeOf(o) === Object.prototype), 'plain JSON');
    active.add(o);
    for (const d of Object.values(Object.getOwnPropertyDescriptors(o))) { need(!d.get && !d.set, 'accessors'); check(d.value, depth + 1); }
    active.delete(o);
  }; check(v, 0); return structuredClone(v);
}
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, n) => a.map(v => v * n);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const norm = a => Math.hypot(...a);
const unit = a => mul(a, 1 / norm(a));
const mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
const smooth = u => (u = Math.min(1, Math.max(0, u)), u * u * (3 - 2 * u));
const xyz = a => ({ x: a[0], y: a[1], z: a[2] });

export function compileBellCharacterProfile(input) {
  const p = copy(input);
  need(p.schemaVersion === 1 && p.status === 'proposal-not-approved' && p.productionApproved === false
    && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  need(typeof p.id === 'string' && p.id && p.worldPerImage > 0, 'identity/scale');
  need(p.movementFullSizeWorld === 40, 'full40 retained');
  const d = p.dimensions;
  for (const k of ['upperArm', 'forearm', 'upperLeg', 'lowerLeg', 'torsoLength', 'neckLength', 'headRadius',
    'hipHalfWidth', 'shoulderHalfWidth', 'upperArmRadius', 'forearmRadius', 'upperLegRadius', 'lowerLegRadius',
    'pelvisRadius', 'torsoRadius', 'neckRadius', 'handRadius', 'footLength', 'footWidth', 'footHeight', 'movementHeight']) {
    need(finite(d?.[k]) && d[k] > 0, `dimension ${k}`);
  }
  vector(p.defaultRoot, 3, 'root'); vector(p.defaultFacing, 2, 'facing');
  need(Math.abs(Math.hypot(...p.defaultFacing) - 1) < 1e-9, 'unit facing');
  for (const name of ['stand', 'sit', 'grip', 'withdraw', 'pillar']) validatePose(p.poses?.[name], name);
  compiled.add(p); return freeze(p);
}
function validatePose(p, name) {
  need(p, `pose ${name}`); vector(p.pelvisLocal, 3, 'pelvis');
  need(finite(p.torsoPitchDegrees) && Math.abs(p.torsoPitchDegrees) <= 75, 'torso pitch');
  for (const key of ['feetLocal', 'handsLocal']) { need(Array.isArray(p[key]) && p[key].length === 2, key); p[key].forEach(v => vector(v, 3, key)); }
}
function resolveKey(p, key) {
  need(typeof key.pose === 'string' && p.poses[key.pose], 'named pose');
  // Pose overrides move joints/targets, never dimensions or bone lengths.
  const allowed = ['timeMs', 'pose', 'root', 'facing', 'handsWorld', 'feetWorld', 'pelvisLocal', 'torsoPitchDegrees', 'note'];
  need(Object.keys(key).every(k => allowed.includes(k)), 'unknown pose field; dimensions cannot vary by action');
  const pose = { ...p.poses[key.pose], ...(key.pelvisLocal ? { pelvisLocal: key.pelvisLocal } : {}),
    ...(key.torsoPitchDegrees !== undefined ? { torsoPitchDegrees: key.torsoPitchDegrees } : {}) };
  validatePose(pose, key.pose);
  const root = key.root ?? p.defaultRoot, facing = key.facing ?? p.defaultFacing;
  vector(root, 3, 'track root'); vector(facing, 2, 'track facing'); need(Math.abs(norm(facing) - 1) < 1e-9, 'unit track facing');
  const rootWorld = [root[0] * p.worldPerImage, root[1] * p.worldPerImage, root[2]];
  const basis = local => [facing[0] * local[0] - facing[1] * local[1], facing[1] * local[0] + facing[0] * local[1], local[2]];
  const targets = (overrides, local) => {
    if (overrides !== undefined) { need(Array.isArray(overrides) && overrides.length === 2, 'two targets'); overrides.forEach(v => vector(v, 3, 'target')); }
    return overrides ? overrides.map(v => [v[0] * p.worldPerImage, v[1] * p.worldPerImage, v[2]])
      : local.map(v => add(rootWorld, basis(v)));
  };
  return { rootWorld, facing, pelvisLocal: pose.pelvisLocal, pitch: pose.torsoPitchDegrees,
    hands: targets(key.handsWorld, pose.handsLocal), soles: targets(key.feetWorld, pose.feetLocal), name: key.pose };
}
function twoLink(start, requested, a, b, pole) {
  const delta = sub(requested, start), requestedDistance = norm(delta), min = Math.abs(a - b), max = a + b;
  const reachable = requestedDistance >= min - 1e-9 && requestedDistance <= max + 1e-9;
  const direction = requestedDistance > 1e-12 ? mul(delta, 1 / requestedDistance) : [0, 0, -1];
  const distance = Math.max(Math.max(min, 1e-10), Math.min(max, requestedDistance));
  const end = add(start, mul(direction, distance));
  let perp = sub(pole, mul(direction, dot(pole, direction)));
  if (norm(perp) < 1e-10) {
    const axis = Math.abs(direction[0]) < .8 ? [1, 0, 0] : [0, 1, 0];
    perp = sub(axis, mul(direction, dot(axis, direction)));
  }
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const elbow = add(add(start, mul(direction, along)), mul(unit(perp), Math.sqrt(Math.max(0, a * a - along * along))));
  return { start, middle: elbow, end, requested, requestedDistance, reachable,
    targetErrorWorld: norm(sub(end, requested)), lengthsWorld: [a, b] };
}

/** Named pose or {keyframes:[{timeMs,pose,root?,facing?,handsWorld?,feetWorld?}]}
 * root/targets use mixed imageXY/worldZ. Local pose vectors are world
 * [forward,left,+Z]. Track target interpolation is smoothstep, fixed lengths
 * are enforced by IK at every sample. Unreachable targets are NOT stretched:
 * actual limb endpoint is clamped and the request/error is returned as RED.
 */
export function sampleBellCharacter(p, timeMs, poseTrack = 'stand') {
  need(compiled.has(p), 'compiled profile'); need(finite(timeMs), 'time');
  const track = typeof poseTrack === 'string' ? { keyframes: [{ timeMs: 0, pose: poseTrack }] } : copy(poseTrack);
  need(Array.isArray(track?.keyframes) && track.keyframes.length > 0 && track.keyframes.length <= 1024, 'track keys');
  const keys = track.keyframes;
  keys.forEach((k, i) => need(finite(k.timeMs) && k.timeMs >= 0 && (!i || k.timeMs > keys[i - 1].timeMs), 'ordered key times'));
  const t = Math.max(keys[0].timeMs, Math.min(keys.at(-1).timeMs, timeMs));
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1].timeMs) i++;
  const a = resolveKey(p, keys[i]), b = resolveKey(p, keys[Math.min(i + 1, keys.length - 1)]);
  const q = keys.length === 1 ? 0 : smooth((t - keys[i].timeMs) / (keys[i + 1].timeMs - keys[i].timeMs));
  need(dot(a.facing, b.facing) > -.999, 'split180-degree turns into intermediate facing keys');
  const root = mix(a.rootWorld, b.rootWorld, q), facing = unit(mix(a.facing, b.facing, q)), d = p.dimensions;
  const local = v => [facing[0] * v[0] - facing[1] * v[1], facing[1] * v[0] + facing[0] * v[1], v[2]];
  const pelvis = add(root, local(mix(a.pelvisLocal, b.pelvisLocal, q))), pitch = (a.pitch + (b.pitch - a.pitch) * q) * Math.PI / 180;
  const up = local([Math.sin(pitch), 0, Math.cos(pitch)]), chest = add(pelvis, mul(up, d.torsoLength));
  const neckTop = add(chest, mul(up, d.neckLength)), head = add(neckTop, mul(up, d.headRadius));
  const toImage = v => [v[0] / p.worldPerImage, v[1] / p.worldPerImage, v[2]], components = [], joints = {}, diagnostics = [];
  const segment = (id, from, to, radius, group = 'character') => {
    const bounds = { min: [0, 1, 2].map(j => (Math.min(from[j], to[j]) - radius) / (j < 2 ? p.worldPerImage : 1)),
      max: [0, 1, 2].map(j => (Math.max(from[j], to[j]) + radius) / (j < 2 ? p.worldPerImage : 1)) };
    const c = { id, shape: 'capsule', group, from: toImage(from), to: toImage(to), radiusWorld: radius, bounds,
      lines: [[xyz(toImage(from)), xyz(toImage(to))]], boundsMeaning: 'conservative-AABB-not-material' };
    components.push(c); return c;
  };
  joints.pelvis = toImage(pelvis); joints.chest = toImage(chest); joints.head = toImage(head);
  const hip = [-1, 1].map(side => add(pelvis, local([0, side * d.hipHalfWidth, 0])));
  const shoulder = [-1, 1].map(side => add(chest, local([0, side * d.shoulderHalfWidth, 0])));
  segment('pelvis', hip[0], hip[1], d.pelvisRadius);
  segment('torso', add(pelvis, mul(up, d.torsoRadius)), chest, d.torsoRadius);
  segment('clavicle', shoulder[0], shoulder[1], d.neckRadius);
  segment('neck', chest, neckTop, d.neckRadius);
  const headPart = segment('character-head', head, head, d.headRadius); headPart.shape = 'sphere'; headPart.center = xyz(toImage(head));
  const hands = [], feet = [], limbs = [];
  for (const side of [0, 1]) {
    const handRequest = mix(a.hands[side], b.hands[side], q), arm = twoLink(shoulder[side], handRequest, d.upperArm, d.forearm, local([0, side ? 1 : -1, -1]));
    const soleRequest = mix(a.soles[side], b.soles[side], q), ankleRequest = add(soleRequest, [0, 0, d.footHeight]);
    const leg = twoLink(hip[side], ankleRequest, d.upperLeg, d.lowerLeg, local([1, 0, 0]));
    for (const [kind, limb] of [['arm', arm], ['leg', leg]]) {
      limbs.push({ id: `${kind}-${side}`, ...limb, start: toImage(limb.start), middle: toImage(limb.middle), end: toImage(limb.end), requested: toImage(limb.requested) });
      if (!limb.reachable) diagnostics.push({ id: `${kind}-${side}`, status: 'RED-unreachable-target', targetErrorWorld: limb.targetErrorWorld });
    }
    for (const [name, point] of [['shoulder', shoulder[side]], ['elbow', arm.middle], ['wrist', arm.end], ['hip', hip[side]], ['knee', leg.middle], ['ankle', leg.end]]) joints[`${name}-${side}`] = toImage(point);
    segment(`upper-arm-${side}`, arm.start, arm.middle, d.upperArmRadius);
    segment(`forearm-${side}`, arm.middle, arm.end, d.forearmRadius);
    const hand = segment(`hand-${side}`, arm.end, arm.end, d.handRadius); hand.shape = 'sphere'; hand.center = xyz(toImage(arm.end)); hands.push(hand);
    segment(`upper-leg-${side}`, leg.start, leg.middle, d.upperLegRadius);
    segment(`lower-leg-${side}`, leg.middle, leg.end, d.lowerLegRadius);
    const sole = sub(leg.end, [0, 0, d.footHeight]);
    const corners = [-1, 1].flatMap(f => [-1, 1].flatMap(l => [0, d.footHeight].map(z => add(sole, local([f * d.footLength / 2, l * d.footWidth / 2, z])))));
    const foot = { id: `foot-${side}`, shape: 'oriented-box', group: 'character', centerSole: toImage(sole),
      facing: [...facing], dimensionsWorld: [d.footLength, d.footWidth, d.footHeight], vertices: corners.map(toImage),
      bounds: { min: [0, 1, 2].map(j => Math.min(...corners.map(v => v[j])) / (j < 2 ? p.worldPerImage : 1)),
        max: [0, 1, 2].map(j => Math.max(...corners.map(v => v[j])) / (j < 2 ? p.worldPerImage : 1)) }, boundsMeaning: 'conservative-oriented-box-AABB' };
    components.push(foot); feet.push(foot);
  }
  const r = toImage(root), half = p.movementFullSizeWorld / (2 * p.worldPerImage);
  return { profileId: p.id, timeMs: t, requestedTimeMs: timeMs, poseFrom: a.name, poseTo: b.name, fraction: q,
    root: r, facing, joints, components, hands, feet, limbs, diagnostics, targetsReachable: diagnostics.length === 0,
    movementEnvelope: { min: [r[0] - half, r[1] - half, r[2]], max: [r[0] + half, r[1] + half, r[2] + d.movementHeight] },
    dimensionsWorld: p.dimensions, units: { xy: 'source-image-px', z: 'world', time: 'ms' },
    geometryOnly: true, physicsVerified: false, poseApproved: false, productionApproved: false };
}
