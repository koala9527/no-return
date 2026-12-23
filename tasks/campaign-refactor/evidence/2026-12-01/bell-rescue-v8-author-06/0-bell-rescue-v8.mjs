// V8 authored continuation; no old source mutation, I/O, eval or private clock.
// XY image pixels; Z, bone lengths, capsule radii world; time global milliseconds.
import { compileBellSequenceV7, sampleBellSequenceV7 } from './bell-sequence-v7.mjs';
import { compileBellMotion, sampleBellMotion } from './bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from './bell-assembly-study.mjs';
import { sampleBellCharacter } from './bell-character-profile.mjs';
const models = new WeakSet(), finite = Number.isFinite;
const need = (q, why) => { if (!q) throw Error('Invalid bell rescue v8: ' + why); };
const vec = (v, n) => Array.isArray(v) && v.length === n && v.every(finite);
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = u => (u = clamp(u), u * u * (3 - 2 * u));
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const xyz = a => ({ x: a[0], y: a[1], z: a[2] });
const array = a => [a.x, a.y, a.z];
function copy(input) {
  let count = 0; const seen = new Set();
  function check(v, depth) {
    need(++count <= 250000 && depth < 64, 'input size');
    if (v === null || ['string', 'boolean'].includes(typeof v)) return;
    if (typeof v === 'number') return need(finite(v), 'finite data');
    need(v && typeof v === 'object' && !seen.has(v) && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype), 'plain acyclic data');
    seen.add(v); for (const d of Object.values(Object.getOwnPropertyDescriptors(v))) { need(!d.get && !d.set, 'no accessors'); check(d.value, depth + 1); } seen.delete(v);
  } check(input, 0); return structuredClone(input);
}
function bounds(points, radius, S) {
  const pad = [radius / S, radius / S, radius];
  return { min: pad.map((r, i) => Math.min(...points.map(p => p[i])) - r), max: pad.map((r, i) => Math.max(...points.map(p => p[i])) + r) };
}
function capsule(id, from, to, radiusWorld, S, group = 'moving') {
  return { id, shape: 'capsule', group, from, to, radiusWorld, bounds: bounds([from, to], radiusWorld, S),
    lines: [[xyz(from), xyz(to)]], boundsMeaning: 'conservative-AABB-not-material' };
}
function pointAt(c, theta, r, S) { return [c.x, c.y - r * Math.cos(theta) / S, c.z - r * Math.sin(theta)]; }
function handlesAt(g, m) {
  const h = g.base.handles, a = m.angleDegrees * Math.PI / 180, S = g.worldPerImage;
  return h.sideOffsetsWorld.map((side, i) => {
    const at = r => { const v = pointAt(m.head, a, r, S); v[0] += side / S; return v; };
    return { ...capsule(`permanent-handle-${i}`, at(h.fromTangentWorld), at(h.toTangentWorld), h.radiusWorld, S), grip: at(h.gripTangentWorld) };
  });
}
function install(g, original) {
  const i = g.plan.installation, S = g.worldPerImage;
  return original.map(source => {
    const c = structuredClone(source);
    if (['bell-lower-band', 'bell-shoulder', 'bell-crown', 'bell-short-hanger'].includes(c.id)) {
      const [dx, dy] = i.bellTranslationImage;
      for (const a of [c.bounds.min, c.bounds.max, c.centerImage, c.from, c.to].filter(Boolean)) { a[0] += dx; a[1] += dy; }
      if (c.lines) c.lines = c.lines.map(l => l.map(p => ({ x: p.x + dx, y: p.y + dy, z: p.z })));
    }
    if (c.id === 'bell-yoke-crossbar') {
      const dz = i.yokeCrossbarCenterZWorld - c.from[2]; c.from[2] += dz; c.to[2] += dz;
      c.bounds.min[2] += dz; c.bounds.max[2] += dz; c.lines = [[xyz(c.from), xyz(c.to)]];
    }
    if (['bell-yoke-west-post', 'bell-yoke-east-post'].includes(c.id)) { c.zWorld[1] = i.yokePostTopZWorld; c.bounds.max[2] = i.yokePostTopZWorld; }
    if (c.id === 'bell-short-hanger') { c.to[2] = i.hangerEndZWorld; c.bounds = bounds([c.from, c.to], c.radiusWorld, S); c.lines = [[xyz(c.from), xyz(c.to)]]; }
    if (c.id.startsWith('bell-') && !c.id.includes('half') && !c.id.includes('ground')) c.installationBasis = i.basis;
    return c;
  });
}
function surface(g, x, y) {
  if (x >= 942 && x <= 956 && y >= 587 && y <= 597) return { z: 248, slope: 0, id: 'foot-beam-neutral-reference' };
  if (y <= 608) return { z: 240, slope: 0, id: 'deck-slab' };
  const z = 240 * clamp((652 - y) / 44);
  return { z, slope: y < 652 ? -240 / (44 * g.worldPerImage) : 0, id: y < 652 ? 'original-ramp-surface' : 'ground-floor' };
}
const facingAt = degrees => [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
function solesAt(g, root, degrees) {
  const f = facingAt(degrees), d = g.profile.dimensions;
  return [-1, 1].map(side => {
    const x = root[0] - f[1] * side * d.hipHalfWidth / g.worldPerImage, y = root[1] + f[0] * side * d.hipHalfWidth / g.worldPerImage;
    return [x, y, surface(g, x, y).z];
  });
}
function pathCenters(points, maxStep) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxStep);
    for (let j = 1; j <= n; j++) out.push(mix(a, b, j / n));
  } return out;
}
function walkTrack(g, w) {
  const centers = pathCenters(w.waypoints, 2.4).filter(center => solesAt(g, center, w.facingDegrees).every(sole => {
    const s = surface(g, sole[0], sole[1]), n = Math.hypot(1, s.slope), half = 7 / g.worldPerImage / n;
    return [-1, 1].every(sign => Math.abs(surface(g, sole[0], sole[1] + sign * half).z - (sole[2] + sign * half * g.worldPerImage * s.slope)) < 1e-7);
  })), initial = solesAt(g, centers[0], w.facingDegrees), steps = [];
  let feet = initial;
  // Move each foot in turn to every new center. Root follows feet midpoint:
  // one finite stance sole is retained, no centre-only floor assertion.
  for (const center of centers.slice(1)) {
    const targets = solesAt(g, center, w.facingDegrees);
    for (let side = 0; side < 2; side++) { const next = feet.map(v => [...v]); next[side] = targets[side]; steps.push({ fromFeet: feet, toFeet: next, side }); feet = next; }
  }
  return { ...w, initial, final: feet, steps: steps.map((s, i) => ({ ...s, fromMs: w.fromMs + (w.toMs - w.fromMs) * i / steps.length, toMs: w.fromMs + (w.toMs - w.fromMs) * (i + 1) / steps.length })) };
}
function carryTrack(g) {
  const p = g.plan, root = p.character.carryRootStart;
  let feet = solesAt(g, root, 180); const steps = [];
  for (let i = 0; i < 8; i++) {
    const next = feet.map(v => [...v]); next[i % 2][1] = p.carry.footLandingsY[i]; next[i % 2][2] = 240;
    steps.push({ side: i % 2, fromFeet: feet, toFeet: next, fromMs: p.carry.fromMs + i * 500, toMs: p.carry.fromMs + (i + 1) * 500 }); feet = next;
  }
  const backwards = [...steps].reverse().map((s, i) => ({ side: s.side, fromFeet: s.toFeet, toFeet: s.fromFeet, fromMs: p.carry.returnStartMs + i * 500, toMs: p.carry.returnStartMs + (i + 1) * 500 }));
  return { steps: [...steps, ...backwards], initial: steps[0].fromFeet, contactFeet: feet, final: steps[0].fromFeet };
}
function sampleSteps(g, track, t) {
  const step = track.steps.find(s => t >= s.fromMs && t < s.toMs);
  if (!step) {
    let feet = track.initial;
    for (const s of track.steps) if (t >= s.toMs) feet = s.toFeet;
    return { feet: feet.map(v => [...v]), root: mix(feet[0], feet[1], .5), swingSide: null, swingFraction: 0 };
  }
  const u = clamp((t - step.fromMs) / (step.toMs - step.fromMs)), q = smooth(u);
  const feet = step.fromFeet.map((f, i) => mix(f, step.toFeet[i], q)), root = mix(feet[0], feet[1], .5);
  // Early smooth lift / high traverse / late smooth lower keeps the full sole
  // above the existing receiver corner. Same XY/clock and same24world lift.
  const lift = Math.min(smooth(u / g.plan.character.footLiftRampFraction), smooth((1 - u) / g.plan.character.footLiftRampFraction));
  feet[step.side][2] += g.plan.character.footLiftWorld * lift;
  const normals = feet.map((f, side) => {
    const n = point => { const slope = surface(g, point[0], point[1]).slope, z = 1 / Math.hypot(1, slope); return [0, -slope * z, z]; };
    const mixed = mix(n(step.fromFeet[side]), n(step.toFeet[side]), q), length = Math.hypot(...mixed); return mixed.map(v => v / length);
  });
  return { feet, root, swingSide: step.side, swingFraction: u, footNormals: normals };
}
function restHands(g, root, degrees, height = 48) {
  const f = facingAt(degrees), S = g.worldPerImage;
  return [-12, 12].map(side => [root[0] + (5 * f[0] - side * f[1]) / S, root[1] + (5 * f[1] + side * f[0]) / S, root[2] + height]);
}
function posed(g, t, desc) {
  const S = g.worldPerImage, d = g.profile.dimensions, facing = facingAt(desc.degrees);
  // A pitched finite foot uses ankle = sole + 4world along surface normal.
  // Feed that actual ankle through the frozen profile's sole+vertical4 API.
  const normals = desc.footNormals ?? desc.feet.map(f => {
    const slope = surface(g, f[0], f[1]).slope, z = 1 / Math.hypot(1, slope); return [0, -slope * z, z];
  });
  const feetWorld = desc.feet.map((f, i) => [f[0], f[1] + normals[i][1] * d.footHeight / S, f[2] + normals[i][2] * d.footHeight - d.footHeight]);
  const c = sampleBellCharacter(g.profile, t, { keyframes: [{ timeMs: t, pose: 'stand', root: desc.root, facing,
    pelvisLocal: desc.pelvisLocal ?? [0, 0, 52 - 6 * Math.max(...normals.map(n => Math.abs(n[1])))], torsoPitchDegrees: desc.pitch ?? 0,
    handsWorld: desc.hands ?? restHands(g, desc.root, desc.degrees), feetWorld }] });
  const feet = c.feet.map((f, i) => {
    const n = normals[i], actualAnkle = c.joints[`ankle-${i}`], sole = [actualAnkle[0], actualAnkle[1] - n[1] * d.footHeight / S, actualAnkle[2] - n[2] * d.footHeight];
    const yaw = desc.degrees * Math.PI / 180, tangent = [Math.cos(yaw), Math.sin(yaw) * n[2], -Math.sin(yaw) * n[1]], left = [-Math.sin(yaw), Math.cos(yaw) * n[2], -Math.cos(yaw) * n[1]];
    const vertices = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [0, d.footHeight].map(z => sole.map((v, j) => v + (a * d.footLength / 2 * tangent[j] + b * d.footWidth / 2 * left[j] + z * n[j]) / (j < 2 ? S : 1)))));
    return { ...f, centerSole: sole, normalWorld: n, tangentWorld: tangent, vertices, bounds: bounds(vertices, 0, S),
      dimensionsWorld: [14, 7, 4], basis: 'same-profile-finite-foot-oriented-to-source-ramp', boundsMeaning: 'conservative-oriented-box-AABB' };
  });
  c.feet = feet; c.components = c.components.map(x => feet.find(f => f.id === x.id) ?? x);
  const h = 20 / S, low = Math.min(surface(g, c.root[0], c.root[1] - h).z, surface(g, c.root[0], c.root[1] + h).z), high = Math.max(surface(g, c.root[0], c.root[1] - h).z, surface(g, c.root[0], c.root[1] + h).z);
  c.movementEnvelope = { min: [c.root[0] - h, c.root[1] - h, Math.min(c.root[2], low)], max: [c.root[0] + h, c.root[1] + h, Math.max(c.root[2], high) + 102] };
  c.gait = { swingSide: desc.swingSide ?? null, swingFraction: desc.swingFraction ?? 0, authoredOnly: true };
  return c;
}
function characterAt(g, t, m, handles) {
  const p = g.plan, a = p.character, rise = a.riseRoot, stand = a.gaitPelvisHeightWorld;
  if (t <= a.riseEndMs) {
    const q = smooth((t - 9000) / (a.riseEndMs - 9000)), root = mix(a.initialRoot, rise, q);
    return posed(g, t, { root, degrees: 90, feet: g.initial.character.feet.map(f => f.centerSole),
      pelvisLocal: mix([-8, 0, 36], [0, 0, stand], q), hands: mixHands(g.initial.character.hands.map(h => array(h.center)), restHands(g, rise, 90), q) });
  }
  const walk = g.walks.find(w => t >= w.fromMs && t <= w.toMs);
  if (walk) return posed(g, t, { ...sampleSteps(g, walk, t), degrees: walk.facingDegrees });
  if (t < 18700) {
    const hands = restHands(g, a.pillarRoot, 90), q = t < 16000 ? smooth((t - 15200) / 800) : t <= 18000 ? 1 : 1 - smooth((t - 18000) / 700);
    hands[a.pillarHandIndex] = mix(hands[a.pillarHandIndex], a.pillarHand, q);
    return posed(g, t, { root: a.pillarRoot, feet: solesAt(g, a.pillarRoot, 90), degrees: 90, hands });
  }
  if (t <= 36100) {
    const turning = smooth((t - 21100) / 800), degrees = 90 + 90 * turning;
    const carry = sampleSteps(g, g.carry, t), root = t < 23900 || t > 32300 ? a.carryRootStart : carry.root;
    let feet = carry.feet;
    if (t < 21900) feet = mixHands(solesAt(g, a.carryRootStart, 90), g.carry.initial, turning);
    const gripQ = t < 22900 ? smooth((t - 21900) / 1000) : t <= 33300 ? 1 : 1 - smooth((t - 33300) / 800);
    const palm = a.cradlePalm.headOffsetWorld.map((v, i) => array(m.head)[i] + v / (i < 2 ? g.worldPerImage : 1));
    const targets = [palm, handles[0].grip.map((v, i) => v + a.carryGrip.palmCenterOffsetWorld[i] / (i < 2 ? g.worldPerImage : 1))];
    return posed(g, t, { root, feet, degrees, pitch: a.carryTorsoPitchDegrees * gripQ,
      hands: mixHands(restHands(g, root, degrees), targets, gripQ), swingSide: carry.swingSide, swingFraction: carry.swingFraction });
  }
  if (t < 36700) {
    const q = smooth((t - 36100) / 600), root = a.carryRootStart;
    return posed(g, t, { root, degrees: 180 - 90 * q, feet: mixHands(solesAt(g, root, 180), solesAt(g, root, 90), q) });
  }
  if (t < 40700) {
    const q = smooth((t - 40000) / 700), root = [959, 646, surface(g, 959, 646).z];
    return posed(g, t, { root, degrees: 90 + 180 * q, feet: solesAt(g, root, 90 + 180 * q) });
  }
  const root = a.carryRootStart, degrees = 270, hands = restHands(g, root, degrees);
  const offer = [961, 600, 311], q = smooth((t - p.key.reachStartMs) / (p.key.inHandMs - p.key.reachStartMs));
  hands[0] = mix(hands[0], offer, q);
  return posed(g, t, { root, feet: solesAt(g, root, degrees), degrees, hands });
}
function mixHands(a, b, q) { return a.map((v, i) => mix(v, b[i], q)); }
function supports(g, c) {
  const feet = c.feet.map((f, side) => {
    const soleVertices = f.vertices.filter((_, i) => i % 2 === 0), gaps = soleVertices.map(v => v[2] - surface(g, v[0], v[1]).z);
    const surfaceIds = [...new Set(soleVertices.map(v => surface(g, v[0], v[1]).id))];
    const fullProjectionInFloor = soleVertices.every(v => v[1] <= 608 ? v[0] >= 910 && v[0] <= 984 && v[1] >= 540 : v[0] >= 931 && v[0] <= 967 && v[1] <= 664);
    return { id: f.id, side, surfaceIds, minGapWorld: Math.min(...gaps), maxGapWorld: Math.max(...gaps), fullProjectionInFloor,
      allSoleVerticesTangent: gaps.every(x => Math.abs(x) < 1e-7) && fullProjectionInFloor, belowSurface: gaps.some(x => x < -1e-7),
      swing: c.gait?.swingSide === side, loadApproved: false };
  });
  return { feet, atLeastOneFullSoleSupported: feet.some(f => f.allSoleVerticesTangent), noSoleBelowSurface: feet.every(f => !f.belowSurface), loadApproved: false };
}
function rampSupports(original) {
  return original.map(c => {
    if (!c.id.startsWith('bell-continuous-stair-slab@')) return structuredClone(c);
    const [x0, y0] = c.bounds.min, [x1, y1] = c.bounds.max;
    const height = y => 240 * clamp((652 - y) / 44);
    const vertices = [x0, x1].flatMap(x => [y0, y1].flatMap(y => [height(y) - 12, height(y)].map(z => [x, y, z])));
    return { ...structuredClone(c), shape: 'ramp-prism', vertices, topPlane: { formula: '240*clamp((652-y)/44,0,1)', rampTopY: 608, rampBottomY: 652 },
      boundsMeaning: 'conservative-AABB-around-original-slope-prism-not-a-solid-step',
      basis: 'v8 explicit rendering of unchanged source ramp surface; same slab ID/XY/thickness, no floor added or deleted' };
  });
}

export function compileBellRescueV8(input, profile, v7Input, v6Input) {
  const p = copy(input), v7p = copy(v7Input), base = copy(v6Input);
  need(p.schemaVersion === 1 && p.id === 'bell-rescue-v8' && p.status === 'proposal-not-approved' && p.productionApproved === false && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  need(p.profileId === profile.id && p.worldPerImage === profile.worldPerImage && p.startMs === 9000 && p.durationMs === 47000, 'identity/clock');
  need(profile.movementFullSizeWorld === 40 && ['upperArm', 'forearm', 'upperLeg', 'lowerLeg'].every((k, i) => profile.dimensions[k] === [20, 18, 24, 32][i]), 'one frozen skeleton');
  need(JSON.stringify(p.motion.keyframes.slice(0, v7p.motion.keyframes.length)) === JSON.stringify(v7p.motion.keyframes), 'unchanged v7 motion prefix');
  for (const k of ['pivotImage', 'horizontalAxis', 'slideAxis', 'ropeLengthWorld', 'headRadiusWorld', 'exposedRopeLengthWorld']) need(JSON.stringify(p.motion[k]) === JSON.stringify(v7p.motion[k]), 'same motion identity ' + k);
  const v7 = compileBellSequenceV7(v7p, profile, base), initial = sampleBellSequenceV7(v7, 9000), motion = compileBellMotion(p.motion);
  need(motion.durationMs === p.durationMs, 'duration');
  for (const k of ['initialRoot', 'riseRoot', 'pillarRoot', 'pillarHand', 'carryRootStart']) need(vec(p.character[k], 3), 'character ' + k);
  need(JSON.stringify(p.character.initialRoot) === JSON.stringify(v7p.npc.root), 'exact seated root');
  need(p.character.riseEndMs === 10800 && p.character.gaitPelvisHeightWorld === 52 && p.character.footLiftWorld === 24
    && p.character.footLiftRampFraction === .12
    && p.character.fullMovementSizeWorld === 40 && p.character.pillarHandIndex === 0
    && finite(p.character.carryTorsoPitchDegrees) && Math.abs(p.character.carryTorsoPitchDegrees) <= 75
    && vec(p.character.carryGrip?.palmCenterOffsetWorld, 3) && vec(p.character.cradlePalm?.headOffsetWorld, 3), 'finite fixed pose contract');
  need(p.carry.fromMs === 23900 && p.carry.strikeMs === 27900 && p.carry.returnStartMs === 28300 && p.carry.returnEndMs === 32300
    && p.contact.atMs === 27900 && p.contact.holdEndMs === 28300, 'bound carry/contact clock');
  need(p.key?.id === 'v8-side-door-key' && p.key.radiusWorld === 1 && p.key.lengthWorld === 7 && p.key.handIndex === 0
    && p.key.reachStartMs === 44000 && p.key.inHandMs === 44800 && p.key.releaseMs === 45300 && p.key.arrivalMs === 46100
    && vec(p.key.target, 3) && finite(p.key.arcHeightWorld) && p.key.arcHeightWorld >= 0, 'finite key/clock');
  need(vec(p.installation.bellCenterImage, 2) && vec(p.installation.bellTranslationImage, 2)
    && [p.installation.yokeCrossbarCenterZWorld, p.installation.yokePostTopZWorld, p.installation.hangerEndZWorld].every(finite), 'installation');
  need(Array.isArray(p.walks) && p.walks.length === 4 && p.walks.every(w => finite(w.fromMs) && finite(w.toMs) && w.toMs > w.fromMs && finite(w.facingDegrees)
    && w.waypoints.length >= 2 && w.waypoints.every(v => vec(v, 2))), 'walk tracks');
  need(Array.isArray(p.carry.footLandingsY) && p.carry.footLandingsY.length === 8 && p.carry.footLandingsY.every(finite), 'eight explicit carry landings');
  need(Array.isArray(p.phases) && p.phases[0].fromMs === p.startMs && p.phases.at(-1).toMs === p.durationMs
    && new Set(p.phases.map(k => k.id)).size === p.phases.length && p.phases.every((k, i) => typeof k.id === 'string' && finite(k.fromMs) && finite(k.toMs) && k.toMs > k.fromMs && (!i || k.fromMs === p.phases[i - 1].toMs)), 'phases');
  const canonical = structuredClone(base.assemblyPlan); canonical.mechanism.undergroove = structuredClone(v7p.guide);
  canonical.motion = { ...p.motion, horizontalAxis: [1, 0] };
  const assembly = compileBellAssembly(canonical, compileBellMotion(canonical.motion));
  const g = { plan: p, profile, base, v7, initial, motion, assembly, worldPerImage: p.worldPerImage, durationMs: p.durationMs, units: p.units, productionApproved: false };
  g.staticComponents = install(g, initial.staticComponents); g.walks = p.walks.map(w => walkTrack(g, w)); g.carry = carryTrack(g);
  const ids = [...initial.components, ...initial.staticComponents, ...initial.supportComponents].map(c => c.id);
  g.baselineComponentIds = ids; need(new Set(ids).size === 335 && !ids.includes(p.key.id), '335 retained IDs and one explicit key');
  models.add(g); return freeze(g);
}

export function sampleBellRescueV8(g, timeMs) {
  need(models.has(g) && finite(timeMs), 'compiled model/finite time');
  const t = Math.max(0, Math.min(g.durationMs, timeMs)), p = g.plan, S = g.worldPerImage;
  let scene;
  if (t <= 9000) scene = sampleBellSequenceV7(g.v7, t);
  else {
    const m = sampleBellMotion(g.motion, t), raw = sampleBellAssembly(g.assembly, t), pivot = m.pivot;
    const rotate = a => ({ x: pivot.x - (a.y - pivot.y), y: pivot.y + (a.x - pivot.x), z: a.z });
    const components = raw.components.map(c => {
      if (['suspension-rack', 'carriage-crossbar'].includes(c.id)) return c;
      const lo = c.bounds.min, hi = c.bounds.max;
      return { ...c, bounds: { min: [pivot.x - (hi[1] - pivot.y), pivot.y + lo[0] - pivot.x, lo[2]], max: [pivot.x - (lo[1] - pivot.y), pivot.y + hi[0] - pivot.x, hi[2]] },
        ...(c.center ? { center: rotate(c.center) } : {}), ...(c.lines ? { lines: c.lines.map(l => l.map(rotate)) } : {}) };
    });
    const handles = handlesAt(g, m), character = characterAt(g, t, m, handles);
    components.push(...handles, structuredClone(g.initial.slot.sheath));
    scene = { ...structuredClone(g.initial), timeMs: t, motion: m, components, handles, character,
      supportDiagnostics: supports(g, character), phase: p.phases.find(k => t < k.toMs)?.id ?? p.phases.at(-1).id };
  }
  scene.staticComponents = structuredClone(g.staticComponents); scene.supportComponents = rampSupports(scene.supportComponents); scene.durationMs = p.durationMs;
  // Key exists throughout, attached at belt; no hidden material creation.
  const c = scene.character, belt = [c.root[0] + 9 / S, c.root[1], c.root[2] + 42], k = p.key;
  const hand = array(c.hands[k.handIndex].center), transfer = smooth((t - k.reachStartMs) / (k.inHandMs - k.reachStartMs));
  let keyCenter = mix(belt, hand, transfer);
  if (t > k.releaseMs) {
    const startScene = characterAt(g, k.releaseMs, sampleBellMotion(g.motion, k.releaseMs), handlesAt(g, sampleBellMotion(g.motion, k.releaseMs)));
    const start = array(startScene.hands[k.handIndex].center), u = clamp((t - k.releaseMs) / (k.arrivalMs - k.releaseMs));
    keyCenter = mix(start, k.target, u); keyCenter[2] += 4 * k.arcHeightWorld * u * (1 - u);
  }
  const key = capsule(k.id, keyCenter.map((v, i) => v - (i === 0 ? k.lengthWorld / (2 * S) : 0)), keyCenter.map((v, i) => v + (i === 0 ? k.lengthWorld / (2 * S) : 0)), k.radiusWorld, S, 'authored-prop');
  scene.components.push(key);
  const gripWeight = t < 22900 ? smooth((t - 21900) / 1000) : t <= 33300 ? 1 : 1 - smooth((t - 33300) / 800);
  const head = scene.motion.head, bell = p.installation.bellCenterImage;
  const bellRadialGap = Math.hypot((head.x - bell[0]) * S, (head.y - bell[1]) * S) - 52;
  const palmCenter = array(c.hands[0].center), pillarHand = array(c.hands[p.character.pillarHandIndex].center);
  const palmHeadGap = Math.hypot((palmCenter[0] - head.x) * S, (palmCenter[1] - head.y) * S, palmCenter[2] - head.z) - 23;
  const carryHandle = scene.handles[0], hCenter = array(c.hands[1].center), ha = carryHandle.from, hb = carryHandle.to;
  const hv = hb.map((v, i) => (v - ha[i]) * (i < 2 ? S : 1)), hw = hCenter.map((v, i) => (v - ha[i]) * (i < 2 ? S : 1));
  const hq = clamp(hw.reduce((n, v, i) => n + v * hv[i], 0) / hv.reduce((n, v) => n + v * v, 0));
  const handHandleGap = Math.hypot(...hw.map((v, i) => v - hq * hv[i])) - c.hands[1].radiusWorld - carryHandle.radiusWorld;
  if (t > 9000) scene.grip = { closed: t >= 22900 && t <= 33300, fraction: gripWeight,
    sameHandleId: 'permanent-handle-0', handIndex: 1, palmSupportsHeadHandIndex: 0,
    handHandleGapWorld: handHandleGap, cradlePalmHeadGapWorld: palmHeadGap,
    contactCertification: 'v8-authored-finite-tangency-only-not-force-or-human-approval' };
  return { ...scene, units: p.units, sourceBindings: p.sourceBindings, sameHeadId: 'head',
    rescue: { active: t >= 9000, globalTimeMs: t, phase: scene.phase, installationChangedFromTimeZero: true,
      continuityBoundaryMs: 9000, support: t > 9000 ? scene.supportDiagnostics : null,
      contact: { pillarId: p.character.pillarId, pillarHandIndex: p.character.pillarHandIndex, pillarTarget: p.character.pillarHand,
        pillarRequested: t >= 16000 && t <= 18000, gripWeight, sameHandleId: 'permanent-handle-0', palmHeadId: 'head',
        handHandleGapWorld: handHandleGap, cradlePalmHeadGapWorld: palmHeadGap,
        pillarTargetErrorWorld: Math.hypot(...pillarHand.map((v, i) => (v - p.character.pillarHand[i]) * (i < 2 ? S : 1))),
        bellId: 'bell-lower-band', bellRadialGapWorld: bellRadialGap, bellContactWindow: t >= p.contact.atMs && t <= p.contact.holdEndMs,
        geometricContactOnly: true, soundOrDamageEmitted: false },
      occupancy: { npcFull40: c.movementEnvelope, playerContract: structuredClone(p.playerOccupancy), playerNeedsExternalFinitePose: true },
      key: { componentId: k.id, center: keyCenter, state: t < k.reachStartMs ? 'belt' : t < k.inHandMs ? 'transfer-to-hand' : t <= k.releaseMs ? 'in-hand' : t < k.arrivalMs ? 'airborne-candidate' : 'target-not-catch', catchApproved: false },
      baselineRetainedIds: g.baselineComponentIds, remaining: [...p.remaining],
    },
    status: p.status, userReview: 'pending', artReview: 'pending', productionApproved: false, physicsVerified: false, poseApproved: false,
    player: { ...scene.player, inheritedV7EnvelopeOnly: true, mustReplaceWithParfitFinitePose: true },
    diagnostics: [...c.diagnostics, ...p.remaining],
  };
}
