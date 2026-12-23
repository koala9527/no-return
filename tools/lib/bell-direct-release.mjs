import { compileBellMotion, sampleBellMotion } from './bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from './bell-assembly-study.mjs';
import { sampleBellCharacter } from './bell-character-profile.mjs';

const studies = new WeakSet();
const need = (ok, s) => { if (!ok) throw Error(`Invalid direct release: ${s}`); };
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const vector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const smooth = u => (u = Math.max(0, Math.min(1, u)), u * u * (3 - 2 * u));
const xyz = a => ({ x: a[0], y: a[1], z: a[2] });
const mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
function copy(input) {
  const seen = new Set(); let n = 0;
  function visit(v, depth) {
    need(++n < 100000 && depth < 48, 'JSON size');
    if (v === null || ['string', 'boolean'].includes(typeof v)) return;
    if (typeof v === 'number') return need(Number.isFinite(v), 'finite JSON');
    need(v && typeof v === 'object' && !seen.has(v) && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype), 'plain JSON');
    seen.add(v); for (const d of Object.values(Object.getOwnPropertyDescriptors(v))) { need(!d.get && !d.set, 'accessors'); visit(d.value, depth + 1); } seen.delete(v);
  } visit(input, 0); return structuredClone(input);
}
function box(id, r, z, group) {
  need(vector(r, 4) && r[2] > 0 && r[3] > 0 && vector(z, 2) && z[1] > z[0], 'box');
  return { id, group, shape: 'box', bounds: { min: [r[0], r[1], z[0]], max: [r[0] + r[2], r[1] + r[3], z[1]] }, boundsMeaning: 'exact-box' };
}
function capsule(id, a, b, radius, S) {
  const pad = [radius / S, radius / S, radius];
  return { id, group: 'moving', shape: 'capsule', from: a, to: b, radiusWorld: radius,
    bounds: { min: a.map((v, i) => Math.min(v, b[i]) - pad[i]), max: a.map((v, i) => Math.max(v, b[i]) + pad[i]) },
    lines: [[xyz(a), xyz(b)]], boundsMeaning: 'conservative-AABB-not-material' };
}
function handlesAt(p, motion) {
  const H = motion.head, theta = motion.angleDegrees * Math.PI / 180, S = p.motion.worldPerImage, h = p.handles;
  return h.sideOffsetsWorld.map((side, i) => {
    const at = r => [H.x + side / S, H.y + h.tangentSign * r * Math.cos(theta) / S, H.z + h.tangentSign * r * Math.sin(theta)];
    return { ...capsule(`permanent-handle-${i}`, at(h.fromTangentWorld), at(h.toTangentWorld), h.radiusWorld, S), grip: at(h.gripTangentWorld) };
  });
}

export function compileBellDirectRelease(input, profile) {
  const p = copy(input);
  need(p.schemaVersion === 1 && p.status === 'proposal-not-approved' && p.productionApproved === false
    && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  sampleBellCharacter(profile, 0, 'sit'); // validates compiled profile identity
  need(p.profileId === profile.id && p.motion.worldPerImage === profile.worldPerImage, 'profile binding');
  need(JSON.stringify(p.motion.horizontalAxis) === '[0,1]' && JSON.stringify(p.motion.slideAxis) === '[0,-1]', 'YZ plane');
  need(Number.isFinite(p.releaseTimeMs) && p.releaseTimeMs > 0 && Number.isFinite(p.withdrawEndMs) && p.withdrawEndMs > p.releaseTimeMs, 'release/withdraw times');
  const motion = compileBellMotion(p.motion);
  need(p.withdrawEndMs < motion.durationMs && p.motion.keyframes.some(k => k.timeMs === p.releaseTimeMs), 'release key');
  need(Number.isFinite(p.firstSwingEndMs) && p.firstSwingEndMs >= p.withdrawEndMs
    && p.firstSwingEndMs <= motion.durationMs
    && p.motion.keyframes.some(k => k.timeMs === p.firstSwingEndMs), 'first swing end key');
  need(motion.keyframes.every(k => k.slideWorld === 0 && k.pivotHeightWorld === motion.keyframes[0].pivotHeightWorld), 'direct fixed pivot, no pre-release hoist or slide');
  need(motion.keyframes.filter(k => k.timeMs <= p.releaseTimeMs).every(k => k.angleDegrees === motion.keyframes[0].angleDegrees), 'lap hold');
  const h = p.handles;
  need(h && vector(h.sideOffsetsWorld, 2) && [h.fromTangentWorld, h.toTangentWorld, h.radiusWorld, h.gripTangentWorld].every(Number.isFinite)
    && h.fromTangentWorld > 0 && h.toTangentWorld > h.fromTangentWorld && h.radiusWorld > 0
    && h.gripTangentWorld >= h.fromTangentWorld && h.gripTangentWorld <= h.toTangentWorld
    && [-1, 1].includes(h.tangentSign), 'permanent grips');
  // Keep original component IDs; authored v6 connection dimensions are explicit
  // in the candidate plan. Rotate swing/guide subassembly
  // XZ->YZ about fixed pivot. Vertical rack stays identical; carriage crossbar
  // stays east-west to engage the unchanged longitudinal overhead tracks.
  const canonical = structuredClone(p.assemblyPlan);
  canonical.motion = { ...p.motion, horizontalAxis: [1, 0] };
  const assembly = compileBellAssembly(canonical, compileBellMotion(canonical.motion));
  const retainedFixed = p.retainedFixedComponents;
  need(Array.isArray(retainedFixed), 'retained fixed inventory');
  for (const c of retainedFixed) need(c.id && vector(c.bounds?.min, 3) && vector(c.bounds?.max, 3)
    && c.bounds.min.every((v, i) => v <= c.bounds.max[i]), 'fixed descriptor');
  const plate = box('foot-beam-neutral-reference', p.footPlate.bounds, p.footPlate.zWorld, 'support-reference');
  const seat = box('v6-seat-pan', p.seat.bounds, p.seat.zWorld, 'support-reference');
  const seatLegs = p.seat.legs.map((r, i) => box(`v6-seat-leg-${i}`, r, [motion.floor.halfHeightWorld, p.seat.zWorld[0]], 'static'));
  const receiver = box('retained-v5-receiver-envelope', p.retainedReceiver.bounds, p.retainedReceiver.zWorld, 'static');
  const g = { plan: p, profile, motion, assembly, retainedFixed, plate, seat, seatLegs, receiver, durationMs: motion.durationMs,
    units: { xy: 'source-image-px', z: 'world', time: 'slice-local-ms' }, sourceBindings: p.sourceBindings,
    productionApproved: false, physicsVerified: false, poseApproved: false };
  studies.add(g);
  const initial = sampleBellDirectRelease(g, 0), ids = [...initial.components, ...initial.staticComponents, ...initial.supportComponents].map(c => c.id);
  need(new Set(ids).size === ids.length, 'component IDs unique');
  return freeze(g);
}

export function sampleBellDirectRelease(g, timeMs) {
  need(studies.has(g) && Number.isFinite(timeMs), 'compiled study/finite time');
  const p = g.plan, motion = sampleBellMotion(g.motion, timeMs), t = motion.timeMs;
  const raw = sampleBellAssembly(g.assembly, t), pivot = motion.pivot;
  const rotate = a => [pivot.x - (a[1] - pivot.y), pivot.y + (a[0] - pivot.x), a[2]];
  const rotatePoint = a => xyz(rotate([a.x, a.y, a.z]));
  const components = raw.components.map(c => {
    if (['suspension-rack', 'carriage-crossbar'].includes(c.id)) return c;
    const lo = c.bounds.min, hi = c.bounds.max;
    return { ...c, bounds: { min: [pivot.x - (hi[1] - pivot.y), pivot.y + (lo[0] - pivot.x), lo[2]],
      max: [pivot.x - (lo[1] - pivot.y), pivot.y + (hi[0] - pivot.x), hi[2]] },
      ...(c.center ? { center: rotatePoint(c.center) } : {}),
      ...(c.lines ? { lines: c.lines.map(line => line.map(rotatePoint)) } : {}), basis: 'v6-rotated-YZ-candidate' };
  });
  const handles = handlesAt(p, motion); components.push(...handles);
  const lapMotion = sampleBellMotion(g.motion, 0), lapHandles = handlesAt(p, lapMotion);
  const rest = sampleBellCharacter(g.profile, 0, 'withdraw');
  const withdraw = smooth((t - p.releaseTimeMs) / (p.withdrawEndMs - p.releaseTimeMs));
  const handsWorld = lapHandles.map((h, i) => mix(h.grip, [rest.hands[i].center.x, rest.hands[i].center.y, rest.hands[i].center.z], withdraw));
  const character = sampleBellCharacter(g.profile, t, { keyframes: [{ timeMs: t, pose: 'sit', handsWorld }] });
  const supportComponents = [...raw.supportComponents.map(c => c.id === 'foot-beam-neutral-reference' ? g.plate : c), g.seat];
  const staticComponents = [...raw.staticComponents, ...g.retainedFixed, ...g.seatLegs, g.receiver];
  const supports = character.feet.map(f => {
    const b = f.bounds, plate = g.plate.bounds;
    const contained = b.min[0] >= plate.min[0] && b.max[0] <= plate.max[0] && b.min[1] >= plate.min[1] && b.max[1] <= plate.max[1];
    const gap = f.centerSole[2] - plate.max[2];
    return { id: f.id, supportId: g.plate.id, soleZWorld: f.centerSole[2], surfaceZWorld: plate.max[2], gapWorld: gap,
      fullFootProjectionContained: contained, geometricContact: contained && Math.abs(gap) <= 1e-8, loadApproved: false };
  });
  const pelvisPart = character.components.find(c => c.id === 'pelvis'), seatGap = pelvisPart.bounds.min[2] - g.seat.bounds.max[2];
  const seatContained = [0, 1].every(i => pelvisPart.bounds.min[i] >= g.seat.bounds.min[i] && pelvisPart.bounds.max[i] <= g.seat.bounds.max[i]);
  const phase = t < p.releaseTimeMs ? 'seated-lap-grip' : t < p.withdrawEndMs ? 'direct-release-and-withdraw'
    : t < p.firstSwingEndMs ? 'first-stair-swing' : 'first-swing-end-hold';
  return { timeMs: t, durationMs: g.durationMs, phase, releaseTimeMs: p.releaseTimeMs,
    lapHead: lapMotion.head, sameHeadId: 'head', motion, character, components, handles, staticComponents, supportComponents,
    supportDiagnostics: { feet: supports, seat: { supportId: g.seat.id, pelvisBottomZWorld: pelvisPart.bounds.min[2],
      surfaceZWorld: g.seat.bounds.max[2], gapWorld: seatGap, pelvisProjectionContained: seatContained,
      geometricContact: seatContained && Math.abs(seatGap) <= 1e-8, loadApproved: false } },
    grip: { closed: t <= p.releaseTimeMs, withdrawFraction: withdraw, intendedOwnHandleContactOnly: true,
      targets: handsWorld, contactCertification: 'pending-new-rig-no-v5-certificate-transfer' },
    diagnostics: [...character.diagnostics, ...p.knownConflicts], sourceBindings: p.sourceBindings, units: g.units,
    status: 'proposal-not-approved', userReview: 'pending', artReview: 'pending', productionApproved: false,
    physicsVerified: false, poseApproved: false, deterministicAnimationAllowed: true };
}
