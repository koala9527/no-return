import { inspectBellAssemblyExposure } from './bell-assembly-study.mjs';
import { sampleBellHeldGeometry } from './bell-held-geometry.mjs';

// CORE-only additive diagnostics. No clock, damage, pose approval or IO.
// Coordinates: XY original-image pixels, Z world; actorEnvelope must enclose
// the actor's entire motion (including support heights) during this call.
const bindings = new WeakMap();
const must = (ok, message) => { if (!ok) throw new Error(`Invalid bell held exposure: ${message}`); };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const unique = items => [...new Set(items)];
const touches = (a, b) => a.min.every((v, i) => v <= b.max[i] && a.max[i] >= b.min[i]);
const checked = bounds => {
  must(bounds && ['min', 'max'].every(k => Array.isArray(bounds[k]) && bounds[k].length === 3
    && bounds[k].every(Number.isFinite)) && bounds.min.every((v, i) => v <= bounds.max[i]), 'finite ordered bounds');
  return bounds;
};

function binding(held, assembly) {
  // Both upstream samplers enforce their own compiled-object identity. The
  // assembly inspector has already checked assembly before this is called.
  let byAssembly = bindings.get(held);
  if (byAssembly?.has(assembly)) return byAssembly.get(assembly);
  const initial = sampleBellHeldGeometry(held, 'core', 0);
  const core = held.clips.core.assembly, m = core.motion, other = assembly.motion;
  for (const key of ['worldPerImage', 'pivotImage', 'horizontalAxis', 'slideAxis', 'ropeLengthWorld',
    'exposedRopeLengthWorld', 'headRadiusWorld', 'ropeRadiusWorld', 'durationMs']) {
    must(equal(m[key], other[key]), `core/assembly motion mismatch: ${key}`);
  }
  const keys = motion => motion.keyframes.map(k => [k.id, k.timeMs, k.angleDegrees, k.slideWorld, k.pivotHeightWorld]);
  must(equal(keys(m), keys(other)), 'core/assembly keyframes mismatch');
  for (const key of ['groundHeightWorld', 'halfHeightWorld', 'stairBottomY', 'stairTopY', 'rampTopY', 'deckThicknessWorld']) {
    must(m.floor[key] === other.floor[key], `core/assembly floor mismatch: ${key}`);
  }
  // Caller-added supportPatches are deliberately allowed: actorEnvelope owns
  // their height effects. They must never become extra diagnostic hazards.
  must(equal(core.source, assembly.source) && equal(core.mechanism, assembly.mechanism)
    && equal(core.staticComponents, assembly.staticComponents), 'core/assembly source or geometry mismatch');
  must(equal(m.horizontalAxis, [1, 0]) && equal(m.slideAxis, [0, -1]), 'supported held XZ swing / -Y slide');
  const rods = held.plan.handles.rods;
  // Endpoint vector from pivot is L*(sinθ,0,-cosθ) + r*(cosθ,0,sinθ).
  // Its angular speed radius is hypot(L,r), NOT r alone or L alone. All
  // points on17..29 lie inside the maximum endpoint radius. Capsule radius
  // is already in the sampled AABB; spherical padding does not rotate.
  const angularRadiusWorld = Math.hypot(m.ropeLengthWorld, Math.max(Math.abs(rods.fromTangentWorld), Math.abs(rods.toTangentWorld)));
  must(Number.isFinite(angularRadiusWorld), 'finite handle rotation radius');
  must(initial.handles.length === 2 && initial.handles.every((h, i) => h.id === `permanent-handle-${i}`), 'two permanent handles');
  const allIds = [...initial.components, ...initial.staticComponents, ...initial.supportComponents,
    ...initial.handles, ...initial.fixedComponents].map(c => c.id);
  must(new Set(allIds).size === allIds.length, 'duplicate component IDs');
  initial.fixedComponents.forEach(c => checked(c.bounds));
  const result = { angularRadiusWorld, worldPerImage: m.worldPerImage, fixedComponents: held.fixedComponents,
    sourceBinding: held.sourceBinding };
  if (!byAssembly) { byAssembly = new WeakMap(); bindings.set(held, byAssembly); }
  byAssembly.set(assembly, result);
  return result;
}

/** Add permanent handles and new fixed props to original assembly diagnostics.
 * 0 <= fromMs <= toMs, toMs-fromMs <=250; times past core end hold that pose.
 * Reuses upstream keyframe/<=4ms cuts and local smoothstep derivative maxima.
 * Closed AABB tests include tangency and may flag hollow bell space: this is
 * possible exposure, not exact material contact, damage or a clearance proof.
 * Support components (including low-beam-v4-support) and authored NPC/arms are
 * excluded. The supplied actor envelope is the moving subject, not a new rig.
 */
export function inspectBellHeldCoreExposure(heldGeometry, assembly, fromMs, toMs, actorEnvelope) {
  const base = inspectBellAssemblyExposure(assembly, fromMs, toMs, actorEnvelope);
  const b = binding(heldGeometry, assembly), actor = base.actorEnvelope;
  const fixedIds = b.fixedComponents.filter(c => touches(c.bounds, actor)).map(c => c.id);
  const intervals = base.intervals.map(interval => {
    const halfDuration = (interval.toMs - interval.fromMs) / 2;
    const handles = sampleBellHeldGeometry(heldGeometry, 'core', interval.fromMs + halfDuration).handles;
    const rate = interval.derivativeBounds;
    const angularSpeed = b.angularRadiusWorld * rate.angleRadiansPerMs;
    const speed = [angularSpeed / b.worldPerImage, rate.slideWorldPerMs / b.worldPerImage,
      rate.pivotWorldPerMs + angularSpeed];
    must(speed.every(Number.isFinite), 'finite derivative envelope');
    const handleEnvelopes = handles.map(h => {
      const pad = speed.map((v, i) => v * halfDuration
        + 16 * Number.EPSILON * Math.max(1, Math.abs(h.bounds.min[i]), Math.abs(h.bounds.max[i])));
      const bounds = checked({ min: h.bounds.min.map((v, i) => v - pad[i]), max: h.bounds.max.map((v, i) => v + pad[i]) });
      return { id: h.id, bounds, angularRadiusWorld: b.angularRadiusWorld, capsuleRadiusWorld: h.radiusWorld,
        padding: pad, possibleExposure: touches(bounds, actor), boundsMeaning: 'conservative-continuous-AABB-not-material' };
    });
    const handleIds = handleEnvelopes.filter(h => h.possibleExposure).map(h => h.id);
    return { ...interval, componentIds: unique([...interval.componentIds, ...handleIds, ...fixedIds]),
      movingComponentIds: unique([...interval.movingComponentIds, ...handleIds]),
      staticComponentIds: unique([...interval.staticComponentIds, ...fixedIds]),
      heldHandleComponentIds: handleIds, heldFixedComponentIds: [...fixedIds], handleEnvelopes };
  });
  const componentIds = unique(intervals.flatMap(i => i.componentIds));
  return { ...base, possibleExposure: componentIds.length > 0, componentIds, intervals,
    staticComponentIds: unique([...base.staticComponentIds, ...fixedIds]),
    heldHandleComponentIds: unique(intervals.flatMap(i => i.heldHandleComponentIds)), heldFixedComponentIds: [...fixedIds],
    kind: 'conservative-continuous-held-core-AABB-exposure-not-damage', clipId: 'core',
    sourceBinding: b.sourceBinding, supportReferencesExcluded: true, actorRigComponentsExcluded: true,
    physicalPoseApproved: false, physicsVerified: false, productionApproved: false,
    limits: ['Caller must provide the entire actor motion/height envelope; endpoint centers alone are insufficient.',
      'Original assembly plus permanent handles and fixed prop bounds only; no pre/post/impact override audit.',
      'All support slabs/low plate are excluded; support collision and step legality remain with the caller.',
      'Fixed hollow-bell exterior AABBs can flag empty cavity; possibleExposure is not exact contact or damage.',
      'NPC bodies/arms, slot receiver and retained shaft are not added here; external colliders remain separate.'] };
}
