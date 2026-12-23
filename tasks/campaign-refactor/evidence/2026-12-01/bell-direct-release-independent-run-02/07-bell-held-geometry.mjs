import { compileBellMotion, sampleBellMotion } from './bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from './bell-assembly-study.mjs';
import { compileImpactLaw, sampleImpactLaw } from './bell-impact-law.mjs';

// Geometry/sampling only. XY=image px, Z=world. No IO, eval, collision verdict,
// clock ownership, force, damage, animation acceptance or production approval.
const finite = v => typeof v === 'number' && Number.isFinite(v);
const must = (ok, message) => { if (!ok) throw Error(`Invalid bell held geometry: ${message}`); };
const scalar = (v, label) => must(finite(v), label);
const positive = (v, label) => must(finite(v) && v > 0, label);
const vec = (v, n, label) => must(Array.isArray(v) && v.length === n && v.every(finite), label);
const span = (v, label) => { vec(v, 2, label); must(v[1] > v[0], label); };
const rect = (v, label) => { vec(v, 4, label); positive(v[2], label); positive(v[3], label); };
const list = (v, label) => must(Array.isArray(v) && v.length > 0 && v.length <= 4096, label);
const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const compiled = new WeakSet();
const clamp = u => Math.max(0, Math.min(1, u));
const smooth = u => (u = clamp(u), u * u * (3 - 2 * u));
const rad = d => d * Math.PI / 180;
const xyz = v => ({ x: v[0], y: v[1], z: v[2] });
const array = p => [p.x, p.y, p.z];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function dataCopy(input) {
  const seen = new Set(); let count = 0;
  const check = (v, depth) => {
    must(++count <= 150000 && depth < 64, 'JSON size/depth');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number') return scalar(v, 'finite JSON numbers');
    must(v && typeof v === 'object' && !seen.has(v)
      && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype), 'plain acyclic JSON only');
    seen.add(v);
    for (const d of Object.values(Object.getOwnPropertyDescriptors(v))) {
      must(!d.get && !d.set, 'no accessors'); check(d.value, depth + 1);
    }
    seen.delete(v);
  };
  check(input, 0); return structuredClone(input);
}
function bounds(min, max) {
  vec(min, 3, 'finite min'); vec(max, 3, 'finite max');
  must(min.every((v, i) => v <= max[i]), 'ordered bounds'); return { min, max };
}
function capsule(id, from, to, radiusWorld, S, group) {
  const pad = [radiusWorld / S, radiusWorld / S, radiusWorld];
  return { id, group, shape: 'capsule', from: [...from], to: [...to], radiusWorld,
    bounds: bounds(from.map((v, i) => Math.min(v, to[i]) - pad[i]), from.map((v, i) => Math.max(v, to[i]) + pad[i])),
    boundsMeaning: 'conservative-AABB-not-material', lines: [[xyz(from), xyz(to)]] };
}
function box(id, r, z, group) {
  return { id, group, shape: 'box', bounds: bounds([r[0], r[1], z[0]], [r[0] + r[2], r[1] + r[3], z[1]]), boundsMeaning: 'exact-box' };
}
function cylinder(id, centerImage, zWorld, outerRadiusWorld, innerRadiusWorld, S, group, shape = 'cylinder') {
  const radius = Array.isArray(outerRadiusWorld) ? Math.max(...outerRadiusWorld) : outerRadiusWorld;
  return { id, group, shape, centerImage: [...centerImage], zWorld: [...zWorld], outerRadiusWorld,
    innerRadiusWorld, endCaps: shape === 'cylinder' ? 'flat' : 'annular-material-ends',
    bounds: bounds([centerImage[0] - radius / S, centerImage[1] - radius / S, zWorld[0]],
      [centerImage[0] + radius / S, centerImage[1] + radius / S, zWorld[1]]), boundsMeaning: 'conservative-AABB-not-material' };
}
function validateRoute(route, label) {
  if (!route) return;
  scalar(route.fromMs, label); scalar(route.toMs, label); must(route.toMs > route.fromMs, label);
  list(route.path, label); route.path.forEach(p => vec(p, 2, label));
  must(route.sampling?.includes('smoothstep'), `${label} interpolation`);
}
function fixedGeometry(p, S) {
  const bell = p.bell, cradle = p.cradle;
  must(bell && cradle && bell.axis === 'world+z' && bell.openBottom === true, 'open vertical bell');
  vec(bell.centerImage, 2, 'bell axis');
  const lower = bell.lowerBand, shoulder = bell.shoulderFrustum, crown = bell.crown;
  for (const v of [lower, shoulder, crown]) must(v, 'bell sections');
  span(lower.zWorld, 'bell lower z'); span(shoulder.zWorld, 'bell shoulder z'); span(crown.zWorld, 'bell crown z');
  positive(lower.innerRadiusWorld, 'hollow radius'); positive(lower.outerRadiusWorld, 'outer radius');
  must(lower.outerRadiusWorld > lower.innerRadiusWorld, 'bell wall thickness');
  vec(shoulder.outerRadiusWorld, 2, 'frustum outer'); vec(shoulder.innerRadiusWorld, 2, 'frustum inner');
  shoulder.innerRadiusWorld.forEach((r, i) => must(r > 0 && shoulder.outerRadiusWorld[i] > r, 'frustum wall thickness'));
  positive(crown.radiusWorld, 'crown radius');
  must(lower.zWorld[1] === shoulder.zWorld[0] && shoulder.zWorld[1] === crown.zWorld[0]
    && lower.outerRadiusWorld === shoulder.outerRadiusWorld[0] && lower.innerRadiusWorld === shoulder.innerRadiusWorld[0]
    && crown.radiusWorld === shoulder.outerRadiusWorld[1], 'continuous bell sections');
  const out = [cylinder('bell-lower-band', bell.centerImage, lower.zWorld, lower.outerRadiusWorld, lower.innerRadiusWorld, S, 'fixed', 'hollow-cylinder'),
    cylinder('bell-shoulder', bell.centerImage, shoulder.zWorld, [...shoulder.outerRadiusWorld], [...shoulder.innerRadiusWorld], S, 'fixed', 'hollow-frustum'),
    cylinder('bell-crown', bell.centerImage, crown.zWorld, crown.radiusWorld, 0, S, 'fixed')];
  const foot = p => {
    must(typeof p.id === 'string' && p.id.length > 0, 'support id'); vec(p.positionImage, 2, 'support XY');
    span(p.zWorld, 'support height'); positive(p.radiusWorld, 'support radius');
    // Older candidate snapshots omitted shape and used rounded capsules. Keep
    // that historical geometry reproducible; never silently flatten its ends.
    must(p.shape === undefined || p.shape === 'flat-ended-cylinder', 'support shape');
    return p.shape === 'flat-ended-cylinder'
      ? cylinder(p.id, p.positionImage, p.zWorld, p.radiusWorld, 0, S, 'fixed')
      : capsule(p.id, [...p.positionImage, p.zWorld[0]], [...p.positionImage, p.zWorld[1]], p.radiusWorld, S, 'fixed');
  };
  must(bell.yoke, 'bell yoke'); list(bell.yoke.posts, 'yoke posts'); out.push(...bell.yoke.posts.map(foot));
  for (const v of [bell.yoke.crossbar, bell.yoke.hanger]) {
    must(v && typeof v.id === 'string' && v.id.length > 0, 'crossbar/hanger'); vec(v.from, 3, 'line from'); vec(v.to, 3, 'line to'); positive(v.radiusWorld, 'line radius');
    out.push(capsule(v.id, v.from, v.to, v.radiusWorld, S, 'fixed'));
  }
  must(cradle.plate, 'cradle plate'); rect(cradle.plate.bounds, 'plate XY'); span(cradle.plate.zWorld, 'plate z');
  out.push(box('cradle-plate', cradle.plate.bounds, cradle.plate.zWorld, 'fixed'));
  list(cradle.legs, 'cradle legs'); out.push(...cradle.legs.map(foot));
  must(new Set(out.map(c => c.id)).size === out.length, 'unique fixed IDs');
  return out;
}

/** The caller verifies plan/source byte hashes. Baseline is the unmodified v2
 * plan. Copies compile in memory only. String formulas are never evaluated.
 */
export function compileBellHeldGeometry(input, baselineInput) {
  const p = dataCopy(input), baseline = dataCopy(baselineInput);
  must(p.schemaVersion === 1 && p.productionApproved === false && p.userReview === 'pending' && p.artReview === 'pending', 'candidate status');
  const S = p.coordinates?.worldPerImage; positive(S, 'scale');
  must(S === baseline.motion?.worldPerImage, 'baseline scale');
  must(JSON.stringify(baseline.motion.horizontalAxis) === '[1,0]' && JSON.stringify(baseline.motion.slideAxis) === '[0,-1]', 'supported fixed XZ swing and -Y slide');
  const beam = p.supportOverride; must(beam, 'low beam'); rect(beam.bounds, 'beam XY');
  for (const k of ['floorWorld', 'neutralBottomWorld', 'neutralTopWorld']) scalar(beam[k], k);
  positive(beam.thicknessWorld, 'beam thickness');
  must(beam.neutralTopWorld - beam.neutralBottomWorld === beam.thicknessWorld && beam.floorWorld === baseline.motion.floor.halfHeightWorld, 'beam/floor binding');
  list(beam.states, 'beam states');
  for (const v of beam.states) must(finite(v.pressWorld) && v.pressWorld >= 0 && finite(v.bottomWorld) && finite(v.topWorld)
    && v.bottomWorld >= beam.floorWorld && v.bottomWorld === beam.neutralBottomWorld - v.pressWorld
    && v.topWorld === beam.neutralTopWorld - v.pressWorld, 'beam must not enter deck');
  const maxPressWorld = Math.max(...beam.states.map(s => s.pressWorld));
  must(p.actors?.npc && p.actors?.player, 'actors');
  for (const [name, width] of [['npc', 40], ['player', 44]]) {
    const a = p.actors[name]; must(a.fullFootWorld === width && a.halfWorld === width / 2, 'full40/44 dimensions'); positive(a.bodyHeightWorld, 'body height');
  }
  const npc = p.actors.npc; vec(npc.operatingRoot, 2, 'NPC root'); scalar(npc.shoulderZWorld, 'shoulder z'); scalar(npc.restHandZWorld, 'rest hand z');
  for (const key of ['upperArmLengthWorld', 'forearmLengthWorld', 'armRadiusWorld', 'handRadiusWorld']) positive(npc[key], key);
  must(npc.upperArmLengthWorld === npc.forearmLengthWorld, 'equal-length IK contract');
  must(npc.shoulderOffsetsWorld?.length === 2 && npc.restHandOffsetsWorld?.length === 2, 'two arms');
  npc.shoulderOffsetsWorld.forEach(v => vec(v, 2, 'shoulder offsets')); npc.restHandOffsetsWorld.forEach(v => vec(v, 3, 'rest hand offsets'));
  const h = p.handles; must(h?.rods, 'permanent handles'); vec(h.sideOffsetsWorld, 2, 'handle sides');
  for (const k of ['fromTangentWorld', 'toTangentWorld', 'radiusWorld']) positive(h.rods[k], k);
  must(h.rods.toTangentWorld > h.rods.fromTangentWorld, 'rod length'); positive(h.gripTangentWorld, 'grip');
  must(h.gripTangentWorld >= h.rods.fromTangentWorld && h.gripTangentWorld <= h.rods.toTangentWorld, 'grip on rod');
  const clips = {};
  for (const name of ['pre', 'core', 'post']) {
    must(p.clips?.[name], 'clip'); const plan = structuredClone(baseline);
    if (name !== 'core') plan.motion.keyframes = p.clips[name].keyframes;
    const motion = compileBellMotion(plan.motion), assembly = compileBellAssembly(plan, motion);
    clips[name] = { motion, assembly, durationMs: motion.durationMs };
    if (name !== 'core') {
      const phases = p.clips[name].handPhases; list(phases, 'hand phases');
      phases.forEach((v, i) => {
        must(finite(v.fromMs) && finite(v.toMs) && v.toMs > v.fromMs && ['grip', 'rest', 'rest-to-grip', 'grip-to-rest'].includes(v.mode), 'hand phase');
        must(v.fromMs === (i ? phases[i - 1].toMs : 0), 'contiguous hand phases');
      });
      must(phases.at(-1).toMs === motion.durationMs, 'hand phase duration');
    }
  }
  vec(p.clips.pre.npcRoot?.position, 2, 'pre NPC root'); vec(p.clips.pre.playerRoot?.position, 2, 'pre player root');
  validateRoute(p.clips.post.playerPreparation, 'player preparation'); validateRoute(p.clips.post.npcPreparation, 'NPC preparation');
  let impact = null;
  if (p.clips.post.impactOverride) {
    const o = p.clips.post.impactOverride, law = compileImpactLaw(o), follow = p.clips.post.followingRoot;
    for (const k of ['startMs', 'contactMs', 'endMs']) scalar(o[k], k);
    must(o.startMs >= 0 && o.contactMs === o.startMs + law.approachMs && o.endMs === o.startMs + law.durationMs, 'impact timing');
    must(follow && finite(follow.toMs) && follow.fromMs === o.startMs && follow.toMs >= o.endMs && follow.toMs < clips.post.durationMs, 'impact/follow window');
    scalar(follow.positionX, 'follow X'); scalar(follow.baseY, 'follow Y');
    must(follow.fullFootWorld === 40 && follow.bodyHeightWorld === npc.bodyHeightWorld, 'full following NPC');
    const start = sampleBellMotion(clips.post.motion, o.startMs), end = sampleBellMotion(clips.post.motion, follow.toMs);
    must(start.head.y === follow.baseY && ['angleDegrees', 'slideWorld'].every(k => start[k] === end[k])
      && start.pivot.z === end.pivot.z, 'override returns to same pose');
    impact = { ...o, law, holdUntilMs: follow.toMs };
  } else if (p.clips.post.followingRoot) {
    const f = p.clips.post.followingRoot;
    must(finite(f.fromMs) && finite(f.toMs) && f.toMs > f.fromMs && finite(f.positionX) && finite(f.baseY), 'following root');
  }
  const g = { plan: p, baseline, worldPerImage: S, clips, impact, maxPressWorld, fixedComponents: fixedGeometry(p, S),
    units: { xy: 'source-image-pixels', z: 'world', time: 'clip-local-ms' },
    sourceBinding: { source: p.source, baseline: p.baseline, rawByteHashVerification: 'required-at-caller-not-performed-here' },
    limits: ['Geometry snapshots only; bounds overlaps are candidates, not exact collisions or a continuous clearance certificate.',
      'Root positions and support envelope do not prove stepping, weight bearing, a seated lap pose or a human action.',
      'Inactive NPC preparation requires explicit external root; its old path is never silently used.',
      'Held 24/24 arm rig is not unified with the separate pillar 17/15 rig; their pose/route handoff remains pending.',
      'Slot/cheek/retained shaft and pillar actions are separate external geometry, not included in fixedComponents.',
      'No eval of plan formulas, self-contact exemptions, force model, clock, contact event or damage.'],
    productionApproved: false, physicsVerified: false, poseApproved: false };
  compiled.add(g); return freeze(g);
}

function pathPosition(path, fraction) {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let distance = lengths.reduce((a, b) => a + b, 0) * smooth(fraction);
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= lengths[i] || i === lengths.length - 1) return mix(path[i], path[i + 1], lengths[i] ? distance / lengths[i] : 0);
    distance -= lengths[i];
  }
  return [...path[0]];
}
function translation(frame, dy, timeMs) {
  const component = c => ({ ...c, bounds: bounds(c.bounds.min.map((v, i) => v + (i === 1 ? dy : 0)), c.bounds.max.map((v, i) => v + (i === 1 ? dy : 0))),
    ...(c.center ? { center: { ...c.center, y: c.center.y + dy } } : {}),
    ...(c.lines ? { lines: c.lines.map(line => line.map(p => ({ ...p, y: p.y + dy }))) } : {}) });
  const m = frame.motion;
  return { ...frame, timeMs, components: frame.components.map(component), motion: { ...m, timeMs,
    pivot: { ...m.pivot, y: m.pivot.y + dy }, head: { ...m.head, y: m.head.y + dy }, ropeEnd: { ...m.ropeEnd, y: m.ropeEnd.y + dy } } };
}
function floorAt(f, layerId, y) {
  if (layerId === 'half') return f.halfHeightWorld;
  if (layerId === 'ground') return f.groundHeightWorld;
  must(layerId === 'stair', 'actor layer');
  return f.groundHeightWorld + (f.halfHeightWorld - f.groundHeightWorld) * clamp((f.stairBottomY - y) / (f.stairBottomY - f.rampTopY));
}
function actor(g, name, root, layerId, press) {
  const spec = g.plan.actors[name], half = spec.halfWorld / g.worldPerImage, f = g.clips.core.motion.floor;
  const r = [root[0] - half, root[1] - half, 2 * half, 2 * half], beam = g.plan.supportOverride, b = beam.bounds;
  const minZ = floorAt(f, layerId, root[1] + half), baseMaxZ = floorAt(f, layerId, root[1] - half);
  const onBeam = layerId === 'half' && r[0] <= b[0] + b[2] && r[0] + r[2] >= b[0] && r[1] <= b[1] + b[3] && r[1] + r[3] >= b[1];
  const upper = onBeam ? Math.max(baseMaxZ, beam.neutralTopWorld - press) : baseMaxZ;
  return { ...box(`${name}-full${spec.fullFootWorld}`, r, [minZ, upper + spec.bodyHeightWorld], 'body'),
    root: [...root], layerId, fullFootWorld: spec.fullFootWorld, bodyHeightWorld: spec.bodyHeightWorld,
    supportEnvelopeWorld: [minZ, upper], overlapsBeamProjection: onBeam, supportVerified: false };
}
function handsAndArms(g, motion, root, amount) {
  const S = g.worldPerImage, h = g.plan.handles, npc = g.plan.actors.npc, theta = rad(motion.angleDegrees), T = [Math.cos(theta), 0, Math.sin(theta)];
  const H = array(motion.head), at = (r, y) => [H[0] + T[0] * r / S, H[1] + y / S, H[2] + T[2] * r];
  const handles = [], arms = [], armDiagnostics = [];
  for (let i = 0; i < 2; i++) {
    const y = h.sideOffsetsWorld[i], grip = at(h.gripTangentWorld, y);
    handles.push({ ...capsule(`permanent-handle-${i}`, at(h.rods.fromTangentWorld, y), at(h.rods.toTangentWorld, y), h.rods.radiusWorld, S, 'moving-handle'), grip: xyz(grip) });
    const off = npc.shoulderOffsetsWorld[i], rest = npc.restHandOffsetsWorld[i];
    const shoulder = [root[0] + off[0] / S, root[1] + off[1] / S, npc.shoulderZWorld], hand = mix([root[0] + rest[0] / S, root[1] + rest[1] / S, npc.restHandZWorld], grip, amount);
    const d = hand.map((v, j) => (v - shoulder[j]) * (j < 2 ? S : 1)), length = Math.hypot(...d), perpendicular = [-d[2], 0, d[0]], n = Math.hypot(...perpendicular), L = npc.upperArmLengthWorld;
    const reachable = length <= 2 * L && n > 1e-12;
    armDiagnostics.push({ side: i, shoulder: xyz(shoulder), hand: xyz(hand), distanceWorld: length, maximumReachWorld: 2 * L, reachable,
      reason: reachable ? 'finite-IK-only-not-contact-approval' : n <= 1e-12 ? 'undefined-elbow-plane' : 'out-of-reach-no-bone-stretch', gripBlend: amount });
    arms.push({ ...capsule(`hand-${i}`, hand, hand, npc.handRadiusWorld, S, 'arm'), shape: 'sphere', center: xyz(hand) });
    if (!reachable) continue;
    const height = Math.sqrt(Math.max(0, L * L - length * length / 4)), middle = mix(shoulder, hand, .5);
    const elbow = middle.map((v, j) => v + perpendicular[j] * height / n / (j < 2 ? S : 1));
    arms.push(capsule(`upper-arm-${i}`, shoulder, elbow, npc.armRadiusWorld, S, 'arm'), capsule(`forearm-${i}`, elbow, hand, npc.armRadiusWorld, S, 'arm'));
  }
  return { handles, arms, armDiagnostics };
}

/** Supply actual roots from the caller when available. The default post root
 * stays at operatingRoot if preparation is inactive, explicitly flagged below.
 * Following-root/impact applies only to authored defaults; explicit roots are
 * respected and marked so an auditor can compare actual vs authored movement.
 */
export function sampleBellHeldGeometry(g, clipId, timeMs, options = {}) {
  must(compiled.has(g), 'compiled geometry required'); must(['pre', 'core', 'post'].includes(clipId), 'clip id'); scalar(timeMs, 'sample time');
  const o = dataCopy(options), p = g.plan, clip = g.clips[clipId], t = Math.max(0, Math.min(clip.durationMs, timeMs));
  const press = o.beamPressWorld ?? 0; must(finite(press) && press >= 0 && press <= g.maxPressWorld, 'beam press range');
  let frame = sampleBellAssembly(clip.assembly, t), impact = null;
  if (clipId === 'post' && g.impact && t >= g.impact.startMs && t <= g.impact.holdUntilMs) {
    const law = sampleImpactLaw(g.impact.law, t - g.impact.startMs), base = sampleBellAssembly(clip.assembly, g.impact.startMs);
    frame = translation(base, -law.displacementWorld / g.worldPerImage, t);
    frame.motion.slideWorld = base.motion.slideWorld + law.displacementWorld;
    frame.motion.intervalId = 'held-impact-override'; frame.motion.fraction = null;
    impact = { ...law, localTimeMs: t - g.impact.startMs, active: true, contactMs: g.impact.contactMs,
      incomingSpeedWorldPerSecond: g.impact.law.incomingSpeedWorldPerSecond, restitution: g.impact.law.restitution,
      bounds: g.impact.law.bounds, velocityImageYPerSecond: -law.velocityWorldPerSecond / g.worldPerImage,
      physicalImpactVerified: false };
  }
  let npc = [...p.actors.npc.operatingRoot], player, playerLayerId, npcSource = 'authored-operating-root', playerSource;
  const diagnostics = [];
  if (clipId === 'pre') {
    npc = [...p.clips.pre.npcRoot.position]; player = [...p.clips.pre.playerRoot.position]; playerLayerId = p.clips.pre.playerRoot.layerId; playerSource = 'authored-pre-wait';
  } else if (clipId === 'post') {
    const route = p.clips.post.playerPreparation;
    player = pathPosition(route.path, (t - route.fromMs) / (route.toMs - route.fromMs)); playerLayerId = route.layerId; playerSource = 'authored-preparation-scaffold';
    const preparation = p.clips.post.npcPreparation;
    if (preparation?.active === true) { npc = pathPosition(preparation.path, (t - preparation.fromMs) / (preparation.toMs - preparation.fromMs)); npcSource = 'authored-active-preparation'; }
    else diagnostics.push('NPC preparation inactive/unconnected; operating root is a preview assumption, not a witnessed return from pillar.');
    const follow = p.clips.post.followingRoot;
    if (follow && t >= follow.fromMs && t <= follow.toMs) { npc = [follow.positionX, frame.motion.head.y]; npcSource = 'authored-same-headY-follow'; }
  } else {
    player = [...g.baseline.routes.player.waits[0].position]; playerLayerId = g.baseline.routes.player.waits[0].layerId;
    playerSource = 'default-lower-wait-not-core-route'; diagnostics.push('Core player defaults to lower wait; caller must supply actual core walking root.');
  }
  if (o.npcRoot !== undefined) { vec(o.npcRoot, 2, 'explicit NPC root'); npc = [...o.npcRoot]; npcSource = 'caller-explicit'; }
  if (o.playerRoot !== undefined) { vec(o.playerRoot, 2, 'explicit player root'); player = [...o.playerRoot]; playerSource = 'caller-explicit'; }
  if (o.playerLayerId !== undefined) playerLayerId = o.playerLayerId;
  const npcLayerId = o.npcLayerId ?? 'half';
  let amount = 0;
  if (clipId !== 'core') {
    const phase = p.clips[clipId].handPhases.find(ph => t >= ph.fromMs && t <= ph.toMs);
    if (phase) amount = phase.mode === 'grip' ? 1 : phase.mode === 'rest' ? 0
      : phase.mode === 'rest-to-grip' ? smooth((t - phase.fromMs) / (phase.toMs - phase.fromMs)) : 1 - smooth((t - phase.fromMs) / (phase.toMs - phase.fromMs));
  }
  const sampled = handsAndArms(g, frame.motion, npc, amount), bodies = [actor(g, 'npc', npc, npcLayerId, press), actor(g, 'player', player, playerLayerId, press)];
  const beam = p.supportOverride;
  const supportComponents = [...frame.supportComponents.filter(c => c.id !== 'foot-beam-neutral-reference'),
    { ...box('low-beam-v4-support', beam.bounds, [beam.neutralBottomWorld - press, beam.neutralTopWorld - press], 'support-reference'),
      pressWorld: press, supportVerified: false }];
  return { timeMs: t, clipId, motion: frame.motion, roots: { npc, player, npcLayerId, playerLayerId, npcSource, playerSource },
    components: frame.components, staticComponents: frame.staticComponents, supportComponents, fixedComponents: g.fixedComponents,
    ...sampled, bodies, impact, diagnostics, units: g.units,
    geometryOnly: true, continuousClearanceVerified: false, physicsVerified: false, productionApproved: false };
}
