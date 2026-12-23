// Candidate spatial study only: a prescribed rope pendulum, not a dynamics solver.
// XY uses source-image pixels; every Z, radius and rope length uses world units.
const finite = v => typeof v === 'number' && Number.isFinite(v);
const positive = v => finite(v) && v > 0;
const vector = (v, length) => Array.isArray(v) && v.length === length && v.every(finite);
const radians = degrees => degrees * Math.PI / 180;
const smooth = u => u * u * (3 - 2 * u);
const mix = (a, b, u) => a + (b - a) * u;

export function compileBellMotion(input) {
  const m = structuredClone(input);
  if (!m || !positive(m.worldPerImage) || !vector(m.pivotImage, 2) || !vector(m.horizontalAxis, 2)
    || Math.abs(Math.hypot(...m.horizontalAxis) - 1) > 1e-9
    || !positive(m.ropeLengthWorld) || !positive(m.headRadiusWorld) || !positive(m.actorBodyHeightWorld)) {
    throw new Error('Invalid bell mechanism dimensions or axis');
  }
  m.slideAxis ??= [0, -1];
  if (!vector(m.slideAxis, 2) || Math.abs(Math.hypot(...m.slideAxis) - 1) > 1e-9) throw new Error('Invalid slide axis');
  m.exposedRopeLengthWorld ??= m.ropeLengthWorld - m.headRadiusWorld;
  if (!positive(m.exposedRopeLengthWorld) || Math.abs(m.exposedRopeLengthWorld - (m.ropeLengthWorld - m.headRadiusWorld)) > 1e-9) {
    throw new Error('Invalid exposed rope length');
  }
  const f = m.floor;
  if (!f || ![f.groundHeightWorld, f.halfHeightWorld, f.stairBottomY, f.stairTopY].every(finite)
    || f.halfHeightWorld <= f.groundHeightWorld || f.stairBottomY <= f.stairTopY) throw new Error('Invalid stair elevation');
  f.rampTopY ??= f.stairTopY;
  if (!finite(f.rampTopY) || f.rampTopY < f.stairTopY || f.rampTopY >= f.stairBottomY) throw new Error('Invalid ramp top');
  f.supportPatches ??= [];
  if (!Array.isArray(f.supportPatches) || f.supportPatches.some(p => !p || !['ground', 'half', 'stair'].includes(p.layerId)
    || !vector(p.bounds, 4) || !positive(p.bounds[2]) || !positive(p.bounds[3]) || !finite(p.topHeightWorld))) throw new Error('Invalid support patch');
  if (!Array.isArray(m.keyframes) || m.keyframes.length < 2 || m.keyframes[0].timeMs !== 0
    || new Set(m.keyframes.map(k => k.id)).size !== m.keyframes.length) throw new Error('Invalid mechanism keyframes');
  for (const [i, k] of m.keyframes.entries()) {
    k.slideWorld ??= 0;
    if (typeof k.id !== 'string' || !k.id || ![k.timeMs, k.angleDegrees, k.pivotHeightWorld].every(finite)
      || !finite(k.slideWorld) || Math.abs(k.angleDegrees) > 180 || (i > 0 && k.timeMs <= m.keyframes[i - 1].timeMs)) {
      throw new Error('Invalid mechanism keyframe');
    }
  }
  const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
  return freeze({ ...m, durationMs: m.keyframes.at(-1).timeMs });
}

function timeAt(m, t) {
  if (!finite(t)) throw new Error('Nonfinite mechanism time');
  return Math.max(0, Math.min(m.durationMs, t));
}

export function sampleBellMotion(m, milliseconds) {
  const t = timeAt(m, milliseconds);
  let index = m.keyframes.findIndex((k, i) => i < m.keyframes.length - 1 && t < m.keyframes[i + 1].timeMs);
  if (index < 0) index = m.keyframes.length - 2;
  const a = m.keyframes[index], b = m.keyframes[index + 1], u = (t - a.timeMs) / (b.timeMs - a.timeMs), eased = smooth(u);
  const angleDegrees = mix(a.angleDegrees, b.angleDegrees, eased);
  const pivotZ = mix(a.pivotHeightWorld, b.pivotHeightWorld, eased), angle = radians(angleDegrees);
  const slideWorld = mix(a.slideWorld, b.slideWorld, eased);
  const pivot = { x: m.pivotImage[0] + m.slideAxis[0] * slideWorld / m.worldPerImage,
    y: m.pivotImage[1] + m.slideAxis[1] * slideWorld / m.worldPerImage, z: pivotZ };
  const at = radius => ({ x: pivot.x + m.horizontalAxis[0] * radius * Math.sin(angle) / m.worldPerImage,
    y: pivot.y + m.horizontalAxis[1] * radius * Math.sin(angle) / m.worldPerImage,
    z: pivot.z - radius * Math.cos(angle) });
  return { timeMs: t, intervalId: a.id, nextKeyframe: b.id, fraction: u, angleDegrees, slideWorld,
    pivot, head: at(m.ropeLengthWorld), ropeEnd: at(m.exposedRopeLengthWorld),
    headRadiusWorld: m.headRadiusWorld, finished: t === m.durationMs };
}

export function floorHeightAt(m, layerId, y) {
  if (!finite(y)) throw new Error('Nonfinite floor position');
  const f = m.floor;
  if (layerId === 'ground') return f.groundHeightWorld;
  if (layerId === 'half') return f.halfHeightWorld;
  if (layerId !== 'stair') throw new Error('Unknown physical floor layer');
  const u = Math.max(0, Math.min(1, (f.stairBottomY - y) / (f.stairBottomY - f.rampTopY)));
  return mix(f.groundHeightWorld, f.halfHeightWorld, u);
}

export function actorVolume(m, actor) {
  if (!actor || !vector(actor.position, 2) || !positive(actor.halfSizeWorld)
    || (actor.bodyHeightWorld !== undefined && !positive(actor.bodyHeightWorld))) throw new Error('Invalid actor volume');
  const [x, y] = actor.position, half = actor.halfSizeWorld / m.worldPerImage;
  const minZ = floorHeightAt(m, actor.layerId, y + half), maxZ = floorHeightAt(m, actor.layerId, y - half);
  const box = { min: [x - half, y - half, minZ], max: [x + half, y + half, maxZ + (actor.bodyHeightWorld ?? m.actorBodyHeightWorld)] };
  // Full-foot height envelope, not a skeleton or a center-height upright box.
  // A support patch raises the upper bound; the base support stays included.
  includeSupportHeights(m, box, [actor.layerId], actor.bodyHeightWorld ?? m.actorBodyHeightWorld);
  return box;
}

function includeSupportHeights(m, box, layers, bodyHeight) {
  for (const patch of m.floor.supportPatches) {
    const [x, y, w, h] = patch.bounds;
    if (layers.includes(patch.layerId) && box.min[0] <= x + w && box.max[0] >= x && box.min[1] <= y + h && box.max[1] >= y) {
      box.max[2] = Math.max(box.max[2], patch.topHeightWorld + bodyHeight);
    }
  }
}

export function headTouchesActor(m, milliseconds, actor) {
  const { head } = sampleBellMotion(m, milliseconds), box = actorVolume(m, actor), point = [head.x, head.y, head.z];
  const deltas = point.map((p, i) => Math.max(box.min[i] - p, 0, p - box.max[i]) * (i < 2 ? m.worldPerImage : 1));
  return Math.hypot(...deltas) <= m.headRadiusWorld;
}

const union = (a, b) => ({ min: a.min.map((v, i) => Math.min(v, b.min[i])), max: a.max.map((v, i) => Math.max(v, b.max[i])) });
const boxesTouch = (a, b) => a.min.every((v, i) => v <= b.max[i] && a.max[i] >= b.min[i]);
function trigRange(fn, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b), values = [fn(lo), fn(hi)];
  for (let k = Math.ceil(lo / (Math.PI / 2)); k * Math.PI / 2 <= hi; k++) values.push(fn(k * Math.PI / 2));
  return [Math.min(...values), Math.max(...values)];
}

// Single monotonic keyframe interval. Smoothstep is monotone; trig critical
// points and independent pivot-height extrema give a conservative continuous box.
function intervalHeadBounds(m, fromMs, toMs) {
  const a = sampleBellMotion(m, fromMs), b = sampleBellMotion(m, toMs);
  const sin = trigRange(Math.sin, radians(a.angleDegrees), radians(b.angleDegrees));
  const cos = trigRange(Math.cos, radians(a.angleDegrees), radians(b.angleDegrees));
  const min = [], max = [];
  for (let axis = 0; axis < 2; axis++) {
    const displacement = sin.map(v => m.horizontalAxis[axis] * m.ropeLengthWorld * v / m.worldPerImage);
    const pivot = axis === 0 ? [a.pivot.x, b.pivot.x] : [a.pivot.y, b.pivot.y];
    min.push(Math.min(...pivot) + Math.min(...displacement) - m.headRadiusWorld / m.worldPerImage);
    max.push(Math.max(...pivot) + Math.max(...displacement) + m.headRadiusWorld / m.worldPerImage);
  }
  min.push(Math.min(a.pivot.z, b.pivot.z) - m.ropeLengthWorld * cos[1] - m.headRadiusWorld);
  max.push(Math.max(a.pivot.z, b.pivot.z) - m.ropeLengthWorld * cos[0] + m.headRadiusWorld);
  return { min, max };
}

export function headSweepBounds(m, fromMs, toMs) {
  if (!finite(fromMs) || !finite(toMs) || fromMs > toMs) throw new Error('Invalid sweep interval');
  const start = timeAt(m, fromMs), end = timeAt(m, toMs);
  const cuts = [start, ...m.keyframes.map(k => k.timeMs).filter(t => t > start && t < end), end];
  return cuts.slice(1).map((to, i) => ({ fromMs: cuts[i], toMs: to, bounds: intervalHeadBounds(m, cuts[i], to) }));
}

/** Conservative exposure, not an exact collision or damage verdict.
 * Actor motion must stay within the componentwise envelope of its endpoints;
 * real resolveMove's monotonic X-then-Y substep has this property. An arbitrary
 * bent path which leaves that envelope must be supplied as separate calls.
 * The clock is external: crossing layers must never reset the mechanism.
 */
export function inspectBellExposure(m, fromMs, toMs, actorFrom, actorTo = actorFrom, intervalMs = 4) {
  if (!positive(intervalMs) || intervalMs > 20 || !finite(fromMs) || !finite(toMs) || toMs < fromMs || toMs - fromMs > 250) {
    throw new Error('Exposure requires a finite <=250ms step and <=20ms interval');
  }
  const from = actorVolume(m, actorFrom), to = actorVolume(m, actorTo);
  const envelope = union(from, to), possible = [];
  // The swept footprint can cross a raised patch between two clear endpoints.
  includeSupportHeights(m, envelope, [actorFrom.layerId, actorTo.layerId],
    Math.max(actorFrom.bodyHeightWorld ?? m.actorBodyHeightWorld, actorTo.bodyHeightWorld ?? m.actorBodyHeightWorld));
  const start = timeAt(m, fromMs), end = timeAt(m, toMs);
  if (start === end) {
    for (const r of headSweepBounds(m, start, end)) if (boxesTouch(r.bounds, envelope)) possible.push(r);
  } else for (let t = start; t < end;) {
    const next = Math.min(end, t + intervalMs);
    for (const r of headSweepBounds(m, t, next)) if (boxesTouch(r.bounds, envelope)) possible.push(r);
    t = next;
  }
  return { fromMs, toMs, actorEnvelope: envelope, possibleExposure: possible.length > 0, intervals: possible,
    exactEndpointContacts: { from: headTouchesActor(m, fromMs, actorFrom), to: headTouchesActor(m, toMs, actorTo) },
    kind: 'conservative-continuous-sphere-bounds-not-damage', physicalPoseApproved: false };
}
