// Authored v7 geometry/kinematics. XY=image pixels; Z/length/radius=world.
// All old samplers stay read-only. No physics, damage, eval, clock, or I/O here.
import { compileBellMotion, sampleBellMotion } from './bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from './bell-assembly-study.mjs';
import { compileBellDirectRelease, sampleBellDirectRelease } from './bell-direct-release.mjs';
import { sampleBellCharacter } from './bell-character-profile.mjs';

const compiled = new WeakSet();
const need = (ok, why) => { if (!ok) throw Error('Invalid bell sequence v7: ' + why); };
const finite = Number.isFinite;
const vec = (a, n) => Array.isArray(a) && a.length === n && a.every(finite);
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const clamp = u => Math.max(0, Math.min(1, u));
const smooth = u => (u = clamp(u), u * u * (3 - 2 * u));
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const xyz = a => ({ x: a[0], y: a[1], z: a[2] });
function copy(input) {
  let count = 0; const seen = new Set();
  function visit(v, depth) {
    need(++count < 250000 && depth < 64, 'input size');
    if (v === null || ['string', 'boolean'].includes(typeof v)) return;
    if (typeof v === 'number') return need(finite(v), 'finite JSON');
    need(v && typeof v === 'object' && !seen.has(v)
      && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype), 'plain acyclic JSON');
    seen.add(v);
    for (const d of Object.values(Object.getOwnPropertyDescriptors(v))) {
      need(!d.get && !d.set, 'no accessors'); visit(d.value, depth + 1);
    }
    seen.delete(v);
  }
  visit(input, 0); return structuredClone(input);
}
function keys(list, value) {
  need(Array.isArray(list) && list.length >= 2 && list[0].timeMs === 0, 'keys start0');
  list.forEach((k, i) => need(finite(k.timeMs) && (!i || k.timeMs > list[i - 1].timeMs) && value(k), 'ordered finite key'));
}
function interpolate(list, t, field) {
  if (t <= list[0].timeMs) return list[0][field];
  if (t >= list.at(-1).timeMs) return list.at(-1)[field];
  const i = list.findIndex((k, j) => j + 1 < list.length && t < list[j + 1].timeMs);
  const a = list[i], b = list[i + 1], u = smooth((t - a.timeMs) / (b.timeMs - a.timeMs));
  return Array.isArray(a[field]) ? mix(a[field], b[field], u) : a[field] + (b[field] - a[field]) * u;
}
const box = (id, r, z, group) => ({ id, shape: 'box', group,
  bounds: { min: [r[0], r[1], z[0]], max: [r[0] + r[2], r[1] + r[3], z[1]] }, boundsMeaning: 'exact-box' });
function capsule(id, from, to, radius, S) {
  const pad = [radius / S, radius / S, radius];
  return { id, shape: 'capsule', group: 'moving', from, to, radiusWorld: radius, lines: [[xyz(from), xyz(to)]],
    bounds: { min: from.map((v, i) => Math.min(v, to[i]) - pad[i]), max: from.map((v, i) => Math.max(v, to[i]) + pad[i]) },
    boundsMeaning: 'conservative-AABB-not-material' };
}
function handlesAt(base, motion, S) {
  const h = base.handles, H = motion.head, a = motion.angleDegrees * Math.PI / 180;
  return h.sideOffsetsWorld.map((side, i) => {
    const at = r => [H.x + side / S, H.y + h.tangentSign * r * Math.cos(a) / S, H.z + h.tangentSign * r * Math.sin(a)];
    return { ...capsule(`permanent-handle-${i}`, at(h.fromTangentWorld), at(h.toTangentWorld), h.radiusWorld, S), grip: at(h.gripTangentWorld) };
  });
}

export function compileBellSequenceV7(input, profile, v6Input) {
  const p = copy(input), base = copy(v6Input);
  need(p.schemaVersion === 1 && p.status === 'proposal-not-approved' && p.productionApproved === false
    && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  need(p.profileId === profile.id && p.worldPerImage === profile.worldPerImage && p.worldPerImage === base.motion.worldPerImage, 'profile scale');
  const old = compileBellDirectRelease(base, profile), template = sampleBellDirectRelease(old, 0);
  need(JSON.stringify(p.plate.bounds) === '[942,587,14,10]' && JSON.stringify(p.plate.neutralZWorld) === '[244,248]'
    && p.plate.deckZWorld === 240 && p.plate.maxStrokeWorld === 4, 'same complete plate and floor');
  keys(p.plate.pressureKeys, k => finite(k.depthWorld) && k.depthWorld >= 0 && k.depthWorld <= p.plate.maxStrokeWorld);
  need(finite(p.plate.cam.freeDepthWorld) && finite(p.plate.cam.pivotDropPerDepthWorld)
    && p.plate.cam.freeDepthWorld >= 0 && p.plate.cam.pivotDropPerDepthWorld > 0, 'cam');
  const motion = compileBellMotion(p.motion);
  need(p.worldPerImage === motion.worldPerImage && JSON.stringify(motion.horizontalAxis) === '[0,1]'
    && motion.ropeLengthWorld === 140 && motion.headRadiusWorld === 20 && motion.keyframes.every(k => k.slideWorld === 0), 'same head and YZ plane');
  need(motion.keyframes.filter(k => k.timeMs <= p.npc.releaseTimeMs).every(k => k.angleDegrees === -32 && k.pivotHeightWorld === 420), 'direct lap release');
  need(p.plate.pressureKeys.at(-1).timeMs === motion.durationMs, 'pressure duration');
  for (const t of [...motion.keyframes, ...p.plate.pressureKeys].map(k => k.timeMs).filter(t => t <= p.slot.insertEndMs)) {
    const d = interpolate(p.plate.pressureKeys, t, 'depthWorld');
    const z = 420 - p.plate.cam.pivotDropPerDepthWorld * Math.max(0, d - p.plate.cam.freeDepthWorld);
    need(Math.abs(sampleBellMotion(motion, t).pivot.z - z) < 1e-8, 'pressure/motion cam binding');
  }
  const s = p.slot;
  need(s.receiverId === 'retained-v5-receiver-envelope' && s.sheath.id === 'v7-retained-sheath', 'retained receiver and new sheath identity');
  need(vec(s.receiverBounds, 4) && s.receiverBounds[2] > 0 && s.receiverBounds[3] > 0
    && vec(s.receiverZWorld, 2) && s.receiverZWorld[0] >= 240 && s.receiverZWorld[1] > s.receiverZWorld[0], 'receiver');
  need(s.bore.axis === 'x' && vec(s.bore.centerYZ, 2) && vec(s.bore.xRange, 2) && s.bore.xRange[1] > s.bore.xRange[0]
    && finite(s.bore.radiusWorld) && s.bore.radiusWorld > s.sheath.radiusWorld, 'bore');
  need(vec(s.sheath.initialTip, 3) && vec(s.sheath.finalTip, 3) && JSON.stringify(s.sheath.axis) === '[-1,0,0]'
    && s.sheath.lengthWorld === 44 && s.sheath.radiusWorld === 1, 'full rigid sheath');
  need(s.sheath.initialTip[0] > s.sheath.finalTip[0] && [s.sheath.initialTip, s.sheath.finalTip].every(v =>
    v[1] === s.bore.centerYZ[0] && v[2] === s.bore.centerYZ[1]), 'insertion axis');
  need(Math.abs(s.latchCompressionWorld - (s.bore.radiusWorld - s.sheath.radiusWorld)) < 1e-9, 'real bore slack');
  need(s.latchCompressionWorld >= 0 && s.latchCompressionWorld < p.plate.maxStrokeWorld
    && Math.abs(s.sheath.finalTip[0] - s.sheath.radiusWorld / p.worldPerImage - s.bore.xRange[0]) < 1e-8, 'finite bore blind-end stop');
  need(s.bore.centerYZ[1] - s.bore.radiusWorld >= p.plate.neutralZWorld[0]
    && s.bore.centerYZ[1] + s.bore.radiusWorld <= p.plate.neutralZWorld[1], 'finite plate material around bore');
  const rest = s.rest;
  need(rest?.id === 'v7-sheath-rest' && vec(rest.bounds, 4) && rest.bounds[2] > 0 && rest.bounds[3] > 0
    && vec(rest.zWorld, 2) && rest.zWorld[0] === p.plate.deckZWorld && rest.zWorld[1] > rest.zWorld[0]
    && Math.abs(rest.zWorld[1] - (s.bore.centerYZ[1] - s.sheath.radiusWorld)) < 1e-8, 'explicit shaft lower rest');
  need(rest.bounds[0] > s.receiverBounds[0] + s.receiverBounds[2]
    && rest.bounds[0] + rest.bounds[2] < s.sheath.finalTip[0] + s.sheath.lengthWorld / p.worldPerImage
    && rest.bounds[0] + rest.bounds[2] > s.sheath.initialTip[0]
    && rest.bounds[1] <= s.bore.centerYZ[0] && rest.bounds[1] + rest.bounds[3] >= s.bore.centerYZ[0], 'rest contacts shaft outside cheek');
  need([s.readyTimeMs, s.insertStartMs, s.insertEndMs, s.retainedThroughMs].every(finite)
    && 0 <= s.readyTimeMs && s.readyTimeMs <= s.insertStartMs && s.insertStartMs < s.insertEndMs
    && s.insertEndMs < s.retainedThroughMs && s.retainedThroughMs === motion.durationMs, 'slot schedule');
  for (const t of [s.insertStartMs, s.insertEndMs, ...p.plate.pressureKeys.map(k => k.timeMs).filter(t => t > s.insertStartMs && t < s.insertEndMs)]) {
    need(interpolate(p.plate.pressureKeys, t, 'depthWorld') === 0, 'insertion requires aligned neutral plate');
  }
  need(p.player.fullSizeWorld === 44 && p.player.bodyHeightWorld === 102 && finite(p.player.activeFromMs)
    && p.player.activeFromMs === p.player.route[0]?.timeMs, 'player envelope');
  const route = p.player.route;
  need(Array.isArray(route) && route.length >= 2 && route.every((k, i) => finite(k.timeMs) && vec(k.position, 3)
    && (!i || k.timeMs > route[i - 1].timeMs)), 'player route');
  need(p.npc.releaseTimeMs === 800 && p.npc.withdrawEndMs === 1200 && vec(p.npc.root, 3)
    && JSON.stringify(p.npc.root) === JSON.stringify(base.lap.root), 'same initial seated profile');
  need(Array.isArray(p.phases) && p.phases.length > 0 && p.phases[0].fromMs === 0
    && p.phases.at(-1).toMs === motion.durationMs && new Set(p.phases.map(k => k.id)).size === p.phases.length
    && p.phases.every((k, i) => typeof k.id === 'string' && finite(k.fromMs) && finite(k.toMs)
      && k.fromMs < k.toMs && (!i || k.fromMs === p.phases[i - 1].toMs)), 'contiguous phases');
  const canonical = copy(base.assemblyPlan);
  canonical.mechanism.undergroove = p.guide;
  canonical.motion = { ...p.motion, horizontalAxis: [1, 0] };
  const assembly = compileBellAssembly(canonical, compileBellMotion(canonical.motion));
  const g = { plan: p, profile, base, template, motion, assembly, durationMs: motion.durationMs,
    worldPerImage: p.worldPerImage, units: { xy: 'source-image-px', z: 'world', time: 'ms' }, productionApproved: false };
  compiled.add(g);
  const f = sampleBellSequenceV7(g, 0), ids = [...f.components, ...f.staticComponents, ...f.supportComponents].map(c => c.id);
  need(new Set(ids).size === ids.length, 'unique full component inventory');
  return freeze(g);
}

/** Deterministic single global clock, clamped to clip bounds. No hidden reset. */
export function sampleBellSequenceV7(g, timeMs) {
  need(compiled.has(g) && finite(timeMs), 'compiled sequence/finite time');
  const p = g.plan, S = g.worldPerImage, motion = sampleBellMotion(g.motion, timeMs), t = motion.timeMs;
  const desiredDepthWorld = interpolate(p.plate.pressureKeys, t, 'depthWorld');
  const seated = t >= p.slot.insertEndMs;
  const actualDepthWorld = seated ? Math.min(desiredDepthWorld, p.slot.latchCompressionWorld) : desiredDepthWorld;
  const plateBox = box(p.plate.id, p.plate.bounds, p.plate.neutralZWorld.map(z => z - actualDepthWorld), 'support-reference');
  const bore = { ...p.slot.bore, centerYZ: [p.slot.bore.centerYZ[0], p.slot.bore.centerYZ[1] - actualDepthWorld] };
  const platePart = { ...plateBox, shape: 'box-with-bore', bore, boundsMeaning: 'outer-box-minus-explicit-X-cylinder' };
  const raw = sampleBellAssembly(g.assembly, t), pivot = motion.pivot;
  const rotate = a => ({ x: pivot.x - (a.y - pivot.y), y: pivot.y + (a.x - pivot.x), z: a.z });
  const components = raw.components.map(c => {
    if (['suspension-rack', 'carriage-crossbar'].includes(c.id)) return c;
    const lo = c.bounds.min, hi = c.bounds.max;
    return { ...c, bounds: { min: [pivot.x - (hi[1] - pivot.y), pivot.y + (lo[0] - pivot.x), lo[2]],
      max: [pivot.x - (lo[1] - pivot.y), pivot.y + (hi[0] - pivot.x), hi[2]] },
      ...(c.center ? { center: rotate(c.center) } : {}), ...(c.lines ? { lines: c.lines.map(l => l.map(rotate)) } : {}),
      basis: 'explicit-v7-YZ-guide-redesign' };
  });
  const handles = handlesAt(g.base, motion, S); components.push(...handles);
  const rest = sampleBellCharacter(g.profile, 0, 'withdraw'), lapHandles = handlesAt(g.base, sampleBellMotion(g.motion, 0), S);
  const withdraw = smooth((t - p.npc.releaseTimeMs) / (p.npc.withdrawEndMs - p.npc.releaseTimeMs));
  const handsWorld = lapHandles.map((h, i) => mix(h.grip, [rest.hands[i].center.x, rest.hands[i].center.y, rest.hands[i].center.z], withdraw));
  const feetWorld = rest.feet.map(f => [f.centerSole[0], f.centerSole[1], plateBox.bounds.max[2]]);
  const character = sampleBellCharacter(g.profile, t, { keyframes: [{ timeMs: t, pose: 'sit', root: p.npc.root, handsWorld, feetWorld }] });
  const insertion = smooth((t - p.slot.insertStartMs) / (p.slot.insertEndMs - p.slot.insertStartMs));
  const tip = mix(p.slot.sheath.initialTip, p.slot.sheath.finalTip, insertion), grip = [...tip];
  grip[0] += p.slot.sheath.lengthWorld / S;
  const sheath = { ...capsule(p.slot.sheath.id, grip, tip, p.slot.sheath.radiusWorld, S),
    grip, tip, retained: seated, preInsertionMeaning: 'authored waiting tool pose, player-hand support still pending' };
  components.push(sheath);
  const receiver = { ...box(p.slot.receiverId, p.slot.receiverBounds, p.slot.receiverZWorld, 'static'),
    shape: 'box-with-bore', bore: { ...p.slot.bore }, boundsMeaning: 'outer-box-minus-explicit-X-cylinder', basis: 'v7 relocated drilled receiver, no old slot approval' };
  const restComponent = { ...box(p.slot.rest.id, p.slot.rest.bounds, p.slot.rest.zWorld, 'static'), basis: p.slot.rest.basis };
  const staticComponents = [...g.template.staticComponents.map(c => c.id === receiver.id ? receiver : c), restComponent];
  const supportComponents = g.template.supportComponents.map(c => c.id === platePart.id ? platePart : c);
  const seat = supportComponents.find(c => c.id === 'v6-seat-pan');
  const pelvis = character.components.find(c => c.id === 'pelvis');
  const contained = (a, b) => [0, 1].every(i => a.min[i] >= b.min[i] - 1e-9 && a.max[i] <= b.max[i] + 1e-9);
  const feet = character.feet.map(f => ({ id: f.id, supportId: platePart.id,
    soleZWorld: f.centerSole[2], surfaceZWorld: platePart.bounds.max[2], gapWorld: f.centerSole[2] - platePart.bounds.max[2],
    fullFootProjectionContained: contained(f.bounds, platePart.bounds),
    geometricContact: contained(f.bounds, platePart.bounds) && Math.abs(f.centerSole[2] - platePart.bounds.max[2]) < 1e-8, loadApproved: false }));
  const seatGap = pelvis.bounds.min[2] - seat.bounds.max[2];
  const playerPosition = interpolate(p.player.route, t, 'position'), half = p.player.fullSizeWorld / (2 * S);
  const playerBounds = { min: [playerPosition[0] - half, playerPosition[1] - half, playerPosition[2]],
    max: [playerPosition[0] + half, playerPosition[1] + half, playerPosition[2] + p.player.bodyHeightWorld] };
  const phase = p.phases.find(k => t < k.toMs)?.id ?? p.phases.at(-1).id;
  return { timeMs: t, durationMs: g.durationMs, phase, motion, character, components, handles, staticComponents, supportComponents,
    sameHeadId: 'head', releaseTimeMs: p.npc.releaseTimeMs, units: g.units,
    plate: { componentId: platePart.id, desiredDepthWorld, actualDepthWorld, blocked: desiredDepthWorld > actualDepthWorld + 1e-9,
      topZWorld: platePart.bounds.max[2], bottomZWorld: platePart.bounds.min[2], bounds: platePart.bounds, bore,
      camPivotZWorld: 420 - p.plate.cam.pivotDropPerDepthWorld * Math.max(0, actualDepthWorld - p.plate.cam.freeDepthWorld) },
    slot: { state: seated ? 'retained-blocking' : t >= p.slot.insertStartMs ? 'inserting' : t >= p.slot.readyTimeMs ? 'ready' : 'not-ready',
      readyTimeMs: p.slot.readyTimeMs, insertStartMs: p.slot.insertStartMs, insertEndMs: p.slot.insertEndMs,
      insertionFraction: insertion, sheath, receiver, rest: restComponent, plateBore: bore, retained: seated,
      latchCompressionWorld: p.slot.latchCompressionWorld, noV5CertificateTransfer: true, playerHandPoseApproved: false },
    player: { active: t >= p.player.activeFromMs, position: playerPosition, bounds: playerBounds, fullSizeWorld: 44,
      shape: 'conservative-upright-envelope', scriptedOnly: true, collisionApproved: false },
    supportDiagnostics: { feet, seat: { supportId: seat.id, gapWorld: seatGap, pelvisProjectionContained: contained(pelvis.bounds, seat.bounds),
      geometricContact: contained(pelvis.bounds, seat.bounds) && Math.abs(seatGap) < 1e-8, loadApproved: false } },
    grip: { closed: t <= p.npc.releaseTimeMs, withdrawFraction: withdraw, targets: handsWorld, contactCertification: 'pending-new-rig' },
    diagnostics: [...character.diagnostics, ...p.remaining], status: p.status, userReview: 'pending', artReview: 'pending',
    productionApproved: false, physicsVerified: false, poseApproved: false, deterministicAnimationAllowed: true };
}
