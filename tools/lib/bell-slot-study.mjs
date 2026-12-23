// Candidate rigid sheath/receiver interaction. XY=image px, Z=world units.
// This checks authored geometry and state ordering, never force, a skeleton,
// combat outcomes, rewards or production progression.
const finite = n => typeof n === 'number' && Number.isFinite(n);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const vec = (a, n) => Array.isArray(a) && a.length === n && a.every(finite);
const requireThat = (v, why) => { if (!v) throw Error('Invalid bell slot: ' + why); };
const copy = o => structuredClone(o);

export function compileBellSlot(input) {
  const p = copy(input);
  requireThat(p?.productionApproved === false && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  requireThat(finite(p.worldPerImage) && p.worldPerImage > 0, 'scale');
  for (const k of ['lengthWorld', 'radiusWorld']) requireThat(finite(p.sheath?.[k]) && p.sheath[k] > 0, 'sheath size');
  requireThat(p.sheath.axis === '+x', 'supported rigid axis');
  requireThat(vec(p.beam?.bounds, 4) && p.beam.bounds[2] > 0 && p.beam.bounds[3] > 0, 'beam bounds');
  requireThat([p.beam.neutralTopWorld, p.beam.thicknessWorld, p.beam.deckWorld, p.beam.maxStrokeWorld].every(finite)
    && p.beam.thicknessWorld > 0 && p.beam.maxStrokeWorld > 0
    && p.beam.neutralTopWorld - p.beam.thicknessWorld - p.beam.maxStrokeWorld >= p.beam.deckWorld, 'stroke must not enter floor');
  requireThat(vec(p.receiver?.outerBounds, 4) && p.receiver.outerBounds[2] > 0 && p.receiver.outerBounds[3] > 0
    && vec(p.receiver.zWorld, 2) && p.receiver.zWorld[0] >= p.beam.deckWorld
    && p.receiver.zWorld[1] > p.receiver.zWorld[0], 'fixed cheek');
  requireThat(p.bore?.axis === '+x' && vec(p.bore.centerYZ, 2) && vec(p.bore.xRange, 2) && p.bore.xRange[1] > p.bore.xRange[0]
    && finite(p.bore.radiusWorld) && p.bore.radiusWorld > p.sheath.radiusWorld, 'bore');
  requireThat(vec(p.playerAnchor, 2) && finite(p.anchorToleranceImage) && p.anchorToleranceImage >= 0, 'actor anchor');
  requireThat(finite(p.readyTimeMs) && p.readyTimeMs >= 0, 'ready time');
  requireThat(Array.isArray(p.keys) && p.keys.length >= 2 && p.keys[0].timeMs === 0, 'keys');
  for (const [i, k] of p.keys.entries()) requireThat(typeof k.id === 'string' && vec(k.grip, 3) && finite(k.timeMs)
    && (i === 0 || k.timeMs > p.keys[i - 1].timeMs), 'continuous grip keys');
  const end = p.keys.at(-1).grip, S = p.worldPerImage;
  requireThat(Math.abs(end[0] + (p.sheath.lengthWorld + p.sheath.radiusWorld) / S - p.bore.xRange[1]) < 1e-7
    && end[1] === p.bore.centerYZ[0] && end[2] === p.bore.centerYZ[1], 'positive stop and axis alignment');
  return freeze({ ...p, durationMs: p.keys.at(-1).timeMs });
}

export function sampleBellSlot(p, elapsedMs) {
  requireThat(finite(elapsedMs), 'time');
  const t = Math.max(0, Math.min(p.durationMs, elapsedMs));
  let i = p.keys.findIndex((k, n) => n + 1 < p.keys.length && t < p.keys[n + 1].timeMs);
  if (i < 0) i = p.keys.length - 2;
  const a = p.keys[i], b = p.keys[i + 1], u = smooth((t - a.timeMs) / (b.timeMs - a.timeMs));
  const grip = a.grip.map((v, n) => mix(v, b.grip[n], u)), tip = [...grip];
  tip[0] += p.sheath.lengthWorld / p.worldPerImage;
  const r = p.sheath.radiusWorld, pad = [r / p.worldPerImage, r / p.worldPerImage, r];
  return { timeMs: t, phase: a.id, grip, tip,
    bounds: { min: grip.map((v, n) => Math.min(v, tip[n]) - pad[n]), max: grip.map((v, n) => Math.max(v, tip[n]) + pad[n]) },
    seated: t === p.durationMs, productionApproved: false };
}

const overlap = (a, b) => a.min.every((v, i) => v < b.max[i] && a.max[i] > b.min[i]);
const rectBox = (bounds, z) => ({ min: [bounds[0], bounds[1], z[0]], max: [bounds[0] + bounds[2], bounds[1] + bounds[3], z[1]] });
const union = (a, b) => ({ min: a.min.map((v, i) => Math.min(v, b.min[i])), max: a.max.map((v, i) => Math.max(v, b.max[i])) });

// Fixed +X capsule through a +X cylindrical bore. We use its whole AABB as
// conservative exterior occupancy; in the receiver we require the entire
// cross-section to fit the bore, including its rounded tip. No wholesale
// "beam collision disabled" exemption. Arbitrarily oriented shafts rejected.
export function inspectBellSlotSweep(p, fromMs, toMs, externalBoxes = []) {
  requireThat(finite(fromMs) && finite(toMs) && fromMs <= toMs && fromMs >= 0 && toMs <= p.durationMs, 'sweep times');
  requireThat(Array.isArray(externalBoxes), 'external boxes');
  for (const b of externalBoxes) requireThat(typeof b.id === 'string' && vec(b.min, 3) && vec(b.max, 3)
    && b.min.every((v, i) => v <= b.max[i]), 'external volume');
  const cuts = [fromMs, ...p.keys.map(k => k.timeMs).filter(t => t > fromMs && t < toMs), toMs], conflicts = [], intervals = [];
  const beam = rectBox(p.beam.bounds, [p.beam.neutralTopWorld - p.beam.thicknessWorld, p.beam.neutralTopWorld]);
  const cheek = rectBox(p.receiver.outerBounds, p.receiver.zWorld), S = p.worldPerImage;
  for (let i = 1; i < cuts.length; i++) {
    const from = sampleBellSlot(p, cuts[i - 1]), to = sampleBellSlot(p, cuts[i]), envelope = union(from.bounds, to.bounds);
    // Smoothstep grip components are monotone inside each key: endpoint
    // envelopes contain the entire translating, constant-axis rigid tool.
    const hit = [];
    for (const [id, b] of [['moving-beam-material', beam], ['fixed-cheek-material', cheek]]) {
      if (!overlap(envelope, b)) continue;
      const y = Math.max(Math.abs(from.grip[1] - p.bore.centerYZ[0]), Math.abs(to.grip[1] - p.bore.centerYZ[0])) * S;
      const z = Math.max(Math.abs(from.grip[2] - p.bore.centerYZ[1]), Math.abs(to.grip[2] - p.bore.centerYZ[1]));
      const fitsCrossSection = Math.hypot(y, z) + p.sheath.radiusWorld <= p.bore.radiusWorld;
      const intersectionX = [Math.max(envelope.min[0], b.min[0]), Math.min(envelope.max[0], b.max[0])];
      if (!fitsCrossSection || intersectionX[0] < p.bore.xRange[0] - 1e-9 || intersectionX[1] > p.bore.xRange[1] + 1e-9) hit.push(id);
    }
    if (envelope.min[2] < p.beam.deckWorld) hit.push('deck-material');
    for (const b of externalBoxes) if (overlap(envelope, b)) hit.push(b.id);
    intervals.push({ fromMs: cuts[i - 1], toMs: cuts[i], envelope, conflictIds: hit });
    conflicts.push(...hit);
  }
  return { conflict: conflicts.length > 0, conflictIds: [...new Set(conflicts)], intervals,
    kind: 'rigid-translation-conservative-material-check', physicsVerified: false, productionApproved: false };
}

export function createBellSlotInteraction(p) {
  let mode = 'carried', elapsedMs = 0, reason = null, lastExternalClock = null, held = true, lockEvents = 0;
  const snapshot = () => ({ mode, elapsedMs, reason, held, lockEvents, pose: sampleBellSlot(p, elapsedMs),
    beamStrokeWorld: 0, source: 'authored-latch-state-not-mechanical-force', productionApproved: false });
  const reset = () => { mode = 'carried'; elapsedMs = 0; reason = null; lastExternalClock = null; held = true; lockEvents = 0; return snapshot(); };
  const begin = ({ actor, clockMs, mechanismTimeMs = clockMs, assemblyClear, neutralBeam }) => {
    requireThat(actor && vec(actor.position, 2) && finite(clockMs) && finite(mechanismTimeMs)
      && typeof assemblyClear === 'boolean' && typeof neutralBeam === 'boolean', 'interaction input and explicit permissions');
    if (mode !== 'carried') { reason = 'already-engaged'; return snapshot(); }
    if (actor.layerId !== 'half' || Math.hypot(actor.position[0] - p.playerAnchor[0], actor.position[1] - p.playerAnchor[1]) > p.anchorToleranceImage) reason = 'outside-pose-anchor';
    else if (mechanismTimeMs < p.readyTimeMs || !assemblyClear) reason = 'entire-assembly-not-clear';
    else if (!neutralBeam) reason = 'bore-not-neutral';
    else { mode = 'inserting'; reason = null; elapsedMs = 0; lastExternalClock = clockMs; }
    return snapshot();
  };
  const cancel = () => { if (mode === 'inserting') { mode = 'withdrawing'; reason = 'user-cancelled-before-release'; } return snapshot(); };
  const advance = (deltaMs, { clockMs, assemblyClear, neutralBeam } = {}) => {
    requireThat(finite(deltaMs) && deltaMs >= 0 && deltaMs <= 250 && finite(clockMs)
      && typeof assemblyClear === 'boolean' && typeof neutralBeam === 'boolean', 'bounded step and explicit permissions');
    requireThat(lastExternalClock === null || clockMs >= lastExternalClock, 'clock cannot rewind while holding tool');
    requireThat(lastExternalClock === null || deltaMs <= clockMs - lastExternalClock + 1e-7, 'step exceeds elapsed external time');
    lastExternalClock = clockMs;
    // A displaced receiver cannot authorize a translation through its walls.
    // Hold the current pose until neutral registration is restored; the held
    // tool stays owned and no latch event can be emitted in this state.
    if (['inserting', 'withdrawing'].includes(mode) && !neutralBeam) {
      mode = 'withdrawing'; reason = 'bore-not-neutral-hold'; return snapshot();
    }
    if (mode === 'inserting' && !assemblyClear) { mode = 'withdrawing'; reason = 'clearance-lost-withdraw'; }
    if (mode === 'inserting') {
      elapsedMs = Math.min(p.durationMs, elapsedMs + deltaMs);
      if (elapsedMs === p.durationMs) { mode = 'latched'; held = false; lockEvents++; }
    } else if (mode === 'withdrawing') {
      elapsedMs = Math.max(0, elapsedMs - deltaMs);
      if (elapsedMs === 0) { mode = 'carried'; held = true; }
    }
    return snapshot();
  };
  const press = strokeWorld => {
    requireThat(finite(strokeWorld) && strokeWorld >= 0 && strokeWorld <= p.beam.maxStrokeWorld, 'press range');
    return { requestedStrokeWorld: strokeWorld, allowedStrokeWorld: mode === 'carried' ? strokeWorld : 0,
      retriggerAllowed: mode === 'carried', latchConstraintOnly: true, forceVerified: false };
  };
  return { snapshot, reset, begin, cancel, advance, press };
}
