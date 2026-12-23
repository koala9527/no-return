import { compileBellMotion, sampleBellMotion } from './bell-mechanism-study.mjs';

// Candidate kinematic volumes only. XY = original-image pixels; Z = world.
// The caller must bind the raw plan bytes to a SHA-256 before compiling: a
// parsed object cannot authenticate its original file. No JSON text is executed.
const finite = v => typeof v === 'number' && Number.isFinite(v);
const fail = name => { throw new Error(`Invalid bell assembly: ${name}`); };
const requireThat = (ok, name) => { if (!ok) fail(name); };
const number = (v, name) => requireThat(finite(v), name);
const positive = (v, name) => requireThat(finite(v) && v > 0, name);
const vector = (v, n, name) => requireThat(Array.isArray(v) && v.length === n && v.every(finite), name);
const range = (v, name) => { vector(v, 2, name); requireThat(v[1] > v[0], name); };
const rect = (v, name) => { vector(v, 4, name); positive(v[2], name); positive(v[3], name); };
const list = (v, name) => requireThat(Array.isArray(v) && v.length > 0 && v.length <= 4096, name);
const id = (v, name) => requireThat(typeof v === 'string' && v.length > 0, name);
const rad = v => v * Math.PI / 180;
const freeze = o => {
  if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); }
  return o;
};
const compiled = new WeakSet();

function jsonCopy(value) {
  let count = 0;
  const visit = (v, depth) => {
    requireThat(++count <= 100000 && depth <= 64, 'input size/depth or cyclic data');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return;
    if (typeof v === 'number') return number(v, 'nonfinite input');
    requireThat(v && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype), 'plain JSON data required');
    for (const d of Object.values(Object.getOwnPropertyDescriptors(v))) {
      requireThat(!d.get && !d.set, 'accessor input');
      visit(d.value, depth + 1);
    }
  };
  visit(value, 0);
  return structuredClone(value);
}

function validateMechanism(p, m) {
  const g = p.mechanism, u = g?.undergroove, f = g?.frame, r = g?.suspension;
  requireThat(g && u && f && r, 'mechanism sections');
  requireThat(g.head?.shape === 'sphere', 'head shape');
  positive(g.head.radiusWorld, 'head radius');
  positive(g.rope?.radiusWorld, 'rope radius');
  requireThat(g.head.radiusWorld === m.headRadiusWorld && g.rope.visibleLengthWorld === m.exposedRopeLengthWorld
    && g.rope.radiusWorld === m.ropeRadiusWorld, 'head/rope motion binding');
  number(u.yOffsetImage, 'guide offset'); positive(u.yThicknessWorld, 'guide thickness');
  range(u.angleRangeDegrees, 'guide angles');
  requireThat(u.angleRangeDegrees[0] >= -180 && u.angleRangeDegrees[1] <= 180, 'guide angle range');
  list(u.solidRadialBandsWorld, 'guide bands');
  requireThat(u.solidRadialBandsWorld.length === 2, 'two guide bands required');
  u.solidRadialBandsWorld.forEach(b => { range(b, 'guide radial band'); positive(b[0], 'guide radius'); });
  range(u.slotRadialRangeWorld, 'slot');
  requireThat(u.solidRadialBandsWorld[0][1] === u.slotRadialRangeWorld[0]
    && u.solidRadialBandsWorld[1][0] === u.slotRadialRangeWorld[1], 'slot/bands binding');
  positive(u.followerCenterRadiusWorld, 'follower radius from pivot'); positive(u.followerRadiusWorld, 'follower body radius');
  requireThat(u.followerCenterRadiusWorld - u.followerRadiusWorld >= u.slotRadialRangeWorld[0]
    && u.followerCenterRadiusWorld + u.followerRadiusWorld <= u.slotRadialRangeWorld[1], 'follower inside slot');
  const link = u.headConnection, brace = u.sideBraces, top = u.topCrossbar, rackLink = u.rackLink;
  requireThat(link && brace && top && rackLink, 'guide connections');
  for (const key of ['fromRadiusWorld', 'toRadiusWorld', 'rodRadiusWorld']) positive(link[key], `head link ${key}`);
  for (const key of ['fromYOffsetImage', 'toYOffsetImage']) number(link[key], `head link ${key}`);
  requireThat(link.toRadiusWorld === u.followerCenterRadiusWorld && link.toYOffsetImage === u.yOffsetImage, 'link/follower binding');
  range(brace.xOffsetsImage, 'brace offsets'); range(brace.zRelativeWorld, 'brace heights');
  number(brace.yOffsetImage, 'brace plane'); positive(brace.radiusWorld, 'brace/tie radius');
  rect(top.boundsRelativeImage, 'guide crossbar'); range(top.zRelativeWorld, 'guide crossbar height');
  vector(rackLink.fromRelative, 3, 'rack link from'); vector(rackLink.toRelative, 3, 'rack link to'); positive(rackLink.radiusWorld, 'rack link radius');
  requireThat(r.kind === 'rigid-guided-telescopic-rack' && r.centerXY === 'pivotXY', 'rack model');
  positive(r.radiusWorld, 'rack radius');
  // This is a small declarative legacy field, NOT a JavaScript expression.
  const rackZ = typeof r.zWorld === 'string' && /^\[pivotZ,(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\]$/.exec(r.zWorld);
  requireThat(rackZ, 'rack zWorld must be [pivotZ,finite-number]');
  const rackTopWorld = Number(rackZ[1]); number(rackTopWorld, 'rack top');
  const c = r.carriageCrossbar; requireThat(c, 'carriage');
  range(c.xOffsetsImage, 'carriage x'); positive(c.yHalfImage, 'carriage half y'); range(c.zWorld, 'carriage z');
  requireThat(rackTopWorld >= c.zWorld[0] && rackTopWorld <= c.zWorld[1], 'rack/carriage attachment');
  for (const k of m.keyframes) requireThat(k.angleDegrees >= u.angleRangeDegrees[0] && k.angleDegrees <= u.angleRangeDegrees[1]
    && k.pivotHeightWorld <= rackTopWorld, 'keyframe outside guide/rack model');
  for (const k of ['columnHeightWorld', 'beamThicknessWorld']) positive(f[k], `frame ${k}`);
  number(f.beamCenterHeightWorld, 'beam center'); range(f.beamZWorld, 'beam height');
  requireThat(Math.abs(f.beamZWorld[0] - (f.beamCenterHeightWorld - f.beamThicknessWorld / 2)) < 1e-9
    && Math.abs(f.beamZWorld[1] - (f.beamCenterHeightWorld + f.beamThicknessWorld / 2)) < 1e-9, 'beam thickness/height binding');
  for (const name of ['bridges', 'longitudinalBeams']) {
    list(f[name], name);
    for (const a of f[name]) { id(a.id, name); vector(a.fromImage, 2, name); vector(a.toImage, 2, name); }
  }
  list(f.carriageTracks, 'tracks'); list(f.trackHangers, 'hangers');
  for (const a of [...f.carriageTracks, f.frontTrackBridge, f.rearTrackBridge]) {
    requireThat(a, 'track bridge'); rect(a.bounds, 'track bounds'); range(a.zWorld, 'track heights');
  }
  for (const h of f.trackHangers) { vector(h.positionImage, 2, 'hanger position'); range(h.zWorld, 'hanger heights'); positive(h.radiusWorld, 'hanger radius'); }
  rect(g.footBeam?.bounds, 'foot beam');
  for (const k of ['deckHeightWorld', 'topHeightWorld']) number(g.footBeam[k], `foot beam ${k}`);
  positive(g.footBeam.thicknessWorld, 'foot beam thickness');
  requireThat(g.footBeam.topHeightWorld - g.footBeam.thicknessWorld === g.footBeam.deckHeightWorld, 'neutral foot beam height');
  return rackTopWorld;
}

function assertAssembly(a) { requireThat(compiled.has(a), 'use compileBellAssembly result'); }
function checkedBounds(b) {
  requireThat(b && Array.isArray(b.min) && Array.isArray(b.max), 'bounds');
  vector(b.min, 3, 'bounds.min'); vector(b.max, 3, 'bounds.max');
  requireThat(b.min.every((v, i) => v <= b.max[i]), 'inverted bounds');
  return b;
}
function pointBounds(points, radius, scale) {
  const pad = [radius / scale, radius / scale, radius];
  return checkedBounds({ min: pad.map((r, i) => Math.min(...points.map(p => p[i])) - r),
    max: pad.map((r, i) => Math.max(...points.map(p => p[i])) + r) });
}
const xyz = p => ({ x: p[0], y: p[1], z: p[2] });
function segment(id, a, b, radius, scale, group = 'moving', angularRadiusWorld = 0) {
  return { id, group, shape: 'capsule-bound', bounds: pointBounds([a, b], radius, scale),
    lines: [[xyz(a), xyz(b)]], radiusWorld: radius, angularRadiusWorld };
}
function box(id, r, z, group) {
  return { id, group, shape: 'box', bounds: checkedBounds({ min: [r[0], r[1], z[0]], max: [r[0] + r[2], r[1] + r[3], z[1]] }) };
}
function trigRange(fn, lo, hi) {
  const values = [fn(lo), fn(hi)];
  for (let n = Math.ceil(lo / (Math.PI / 2)); n * Math.PI / 2 <= hi; n++) values.push(fn(n * Math.PI / 2));
  return [Math.min(...values), Math.max(...values)];
}
function guideCells(u) {
  const cells = [], [lo, hi] = u.angleRangeDegrees, steps = Math.ceil((hi - lo) / 2);
  for (const [bandIndex, radii] of u.solidRadialBandsWorld.entries()) for (let i = 0; i < steps; i++) {
    const a = lo + (hi - lo) * i / steps, b = lo + (hi - lo) * (i + 1) / steps;
    const sin = trigRange(Math.sin, rad(a), rad(b)), cos = trigRange(Math.cos, rad(a), rad(b));
    const x = radii.flatMap(r => sin.map(s => r * s)), z = radii.flatMap(r => cos.map(c => -r * c));
    cells.push({ id: `guide-${bandIndex}-${a}`, bandIndex, anglesDegrees: [a, b], radii,
      radialX: [Math.min(...x), Math.max(...x)], radialZ: [Math.min(...z), Math.max(...z)] });
  }
  return cells;
}

function staticGeometry(p, m) {
  const f = p.mechanism.frame, v = p.verticalSemantics, out = [], support = [];
  requireThat(v && p.baseline?.unit && p.baseline.stair, 'baseline/height semantics');
  for (const k of ['halfRailHeightWorld', 'stairRailHeightWorld', 'groundWallHeightWorld']) positive(v[k], k);
  requireThat(v.columnHeightWorld === f.columnHeightWorld, 'column height binding');
  list(p.baseline.unit.layers, 'baseline layers');
  const half = p.baseline.unit.layers.find(l => l.id === 'half'), ground = p.baseline.unit.layers.find(l => l.id === 'ground');
  requireThat(half && ground, 'ground and half layers');
  const validateObstacles = layer => {
    list(layer.obstacles, `${layer.id} obstacles`);
    for (const o of layer.obstacles) { id(o.id, 'obstacle id'); rect(o.bounds, 'obstacle rectangle'); }
  };
  validateObstacles(half); validateObstacles(ground); validateObstacles(p.baseline.stair);
  for (const o of half.obstacles) {
    requireThat(['column-base', 'edge-rail'].includes(o.kind), 'unknown half obstacle kind');
    out.push(box(o.id, o.bounds, o.kind === 'column-base' ? [m.floor.groundHeightWorld, f.columnHeightWorld]
      : [m.floor.halfHeightWorld, m.floor.halfHeightWorld + v.halfRailHeightWorld], 'static'));
  }
  for (const o of ground.obstacles) {
    requireThat(['wall-foot', 'support-column-base', 'stair-rail-foot'].includes(o.kind), 'unknown ground obstacle kind');
    if (o.kind === 'wall-foot') out.push(box(o.id, o.bounds, [m.floor.groundHeightWorld, m.floor.groundHeightWorld + v.groundWallHeightWorld], 'static'));
    // Ground supports and stair feet are the same physical columns/rails, not
    // independent short duplicates. Reject a changed footprint instead of hiding it.
    if (o.kind === 'support-column-base') requireThat(half.obstacles.some(h => h.kind === 'column-base'
      && h.bounds.every((n, i) => n === o.bounds[i])), 'ground/half column footprint binding');
    if (o.kind === 'stair-rail-foot') requireThat(p.baseline.stair.obstacles.some(h => h.bounds.every((n, i) => n === o.bounds[i])), 'stair foot binding');
  }
  const h = y => m.floor.groundHeightWorld + (m.floor.halfHeightWorld - m.floor.groundHeightWorld)
    * Math.max(0, Math.min(1, (m.floor.stairBottomY - y) / (m.floor.stairBottomY - m.floor.rampTopY)));
  for (const o of p.baseline.stair.obstacles) {
    requireThat(o.kind === 'stair-rail', 'unknown stair obstacle kind');
    const [x, y, w, length] = o.bounds, count = Math.ceil(length);
    requireThat(count <= 4096, 'stair subdivision size');
    for (let i = 0; i < count; i++) {
      const a = y + length * i / count, b = y + length * (i + 1) / count;
      out.push(box(`${o.id}@${i}`, [x, a, w, b - a], [h(b), h(a) + v.stairRailHeightWorld], 'static'));
    }
  }
  for (const a of [...f.bridges, ...f.longitudinalBeams]) out.push(segment(a.id, [...a.fromImage, f.beamCenterHeightWorld],
    [...a.toImage, f.beamCenterHeightWorld], f.beamThicknessWorld / 2, m.worldPerImage, 'static'));
  f.carriageTracks.forEach((a, i) => out.push(box(`top-track-${i}`, a.bounds, a.zWorld, 'static')));
  f.trackHangers.forEach((a, i) => out.push(segment(`track-hanger-${i}`, [...a.positionImage, a.zWorld[0]],
    [...a.positionImage, a.zWorld[1]], a.radiusWorld, m.worldPerImage, 'static')));
  for (const [key, name] of [['frontTrackBridge', 'front-track-bridge'], ['rearTrackBridge', 'rear-track-bridge']]) out.push(box(name, f[key].bounds, f[key].zWorld, 'static'));
  // Supporting solids are separately visible, never classified as moving
  // hazards. Their valid floor contact/step legality belongs to the caller.
  list(half.floors, 'half floors');
  const deck = half.floors.find(a => a.id === 'bell-half-deck'); requireThat(deck, 'deck'); rect(deck.bounds, 'deck rectangle');
  positive(m.floor.deckThicknessWorld, 'deck thickness');
  support.push(box('deck-slab', deck.bounds, [m.floor.halfHeightWorld - m.floor.deckThicknessWorld, m.floor.halfHeightWorld], 'support-reference'));
  list(p.baseline.stair.floors, 'stair floors');
  for (const floor of p.baseline.stair.floors) {
    id(floor.id, 'stair floor id'); rect(floor.bounds, 'stair floor');
    const [x, y, w, length] = floor.bounds, count = Math.ceil(length); requireThat(count <= 4096, 'floor subdivision size');
    for (let i = 0; i < count; i++) {
      const a = y + length * i / count, b = y + length * (i + 1) / count;
      support.push(box(`${floor.id}-slab@${i}`, [x, a, w, b - a], [h(b) - m.floor.deckThicknessWorld, h(a)], 'support-reference'));
    }
  }
  const beam = p.mechanism.footBeam;
  support.push({ ...box('foot-beam-neutral-reference', beam.bounds, [beam.deckHeightWorld, beam.topHeightWorld], 'support-reference'),
    motionUnspecified: true, note: 'Neutral pose only; depression/cam/locking is not specified by the motion keyframes.' });
  return { staticComponents: out, supportComponents: support };
}

/** Compile numeric geometry. motion is the object from compileBellMotion.
 * Its angle/slide/Z/floor fields must match plan.motion; caller-added support
 * patches are permitted. Returns immutable descriptors, without IO or eval.
 */
export function compileBellAssembly(plan, motion) {
  const p = jsonCopy(plan), m = compileBellMotion(jsonCopy(motion)), original = compileBellMotion(p.motion);
  requireThat(p.schemaVersion === 1 && p.status === 'proposal-not-approved' && p.productionApproved === false, 'candidate plan status');
  for (const key of ['worldPerImage', 'pivotImage', 'horizontalAxis', 'slideAxis', 'ropeLengthWorld', 'exposedRopeLengthWorld',
    'headRadiusWorld', 'ropeRadiusWorld']) requireThat(JSON.stringify(m[key]) === JSON.stringify(original[key]), `motion binding ${key}`);
  for (const key of ['groundHeightWorld', 'halfHeightWorld', 'stairBottomY', 'stairTopY', 'rampTopY', 'deckThicknessWorld']) {
    requireThat(m.floor[key] === original.floor[key], `floor binding ${key}`);
  }
  requireThat(m.keyframes.length === original.keyframes.length && m.keyframes.length <= 4096, 'keyframe binding');
  for (let i = 0; i < m.keyframes.length; i++) for (const key of ['id', 'timeMs', 'angleDegrees', 'slideWorld', 'pivotHeightWorld']) {
    requireThat(m.keyframes[i][key] === original.keyframes[i][key], `keyframe binding ${i}.${key}`);
  }
  requireThat(m.durationMs <= Number.MAX_SAFE_INTEGER, 'time precision');
  requireThat((m.easing === undefined || m.easing === 's(u)=3*u*u-2*u*u*u')
    && (original.easing === undefined || original.easing === 's(u)=3*u*u-2*u*u*u'), 'only smoothstep easing is supported');
  requireThat(p.source && typeof p.source.path === 'string' && /^[a-f\d]{64}$/i.test(p.source.sha256), 'source binding');
  positive(p.source.width, 'image width'); positive(p.source.height, 'image height');
  const rackTopWorld = validateMechanism(p, m), geometry = staticGeometry(p, m);
  const maxAngularRadius = Math.max(m.ropeLengthWorld, m.exposedRopeLengthWorld,
    p.mechanism.undergroove.followerCenterRadiusWorld, p.mechanism.undergroove.headConnection.fromRadiusWorld,
    p.mechanism.undergroove.headConnection.toRadiusWorld);
  for (let i = 1; i < m.keyframes.length; i++) {
    const from = m.keyframes[i - 1], to = m.keyframes[i], peakRate = 1.5 / (to.timeMs - from.timeMs);
    number(peakRate, 'nonfinite keyframe derivative');
    const slide = Math.abs(to.slideWorld - from.slideWorld) * peakRate,
      height = Math.abs(to.pivotHeightWorld - from.pivotHeightWorld) * peakRate,
      angular = maxAngularRadius * Math.abs(rad(to.angleDegrees - from.angleDegrees)) * peakRate;
    // Reserve the full2ms midpoint-to-edge inflation, in both coordinate units.
    number(2 * (slide + height + angular), 'nonfinite world derivative envelope');
    number(2 * (slide + angular) / m.worldPerImage, 'nonfinite image derivative envelope');
  }
  const a = { schemaVersion: 1, source: p.source, sourceHashVerification: 'caller-must-verify-image-and-plan-file-bytes',
    motion: m, mechanism: p.mechanism, rackTopWorld, guideCells: guideCells(p.mechanism.undergroove), ...geometry,
    units: { xy: 'source-image-pixels', z: 'world', time: 'milliseconds' },
    limits: [
      'Conservative closed AABB exposure includes tangency; possibleExposure is not an exact collision or damage.',
      'Caller must supply a full continuous actor envelope, including feet, slope, raised supports and motion between endpoints.',
      'Guide arcs are analytic <=2-degree cell bounds, not filled rectangles across the hollow slot.',
      'End ties use the side-brace radius, as in the frozen plan; offsets stay in global image XY.',
      'Support slabs and neutral foot beam are drawing references excluded from hazard exposure; floor/step legality is external.',
      'No foot-depression law, drive-force/rope-tension, self-collision, latch, anatomy, held release or bell strike validation.',
      'No retained RED, contact-plan incompatibility or human/art approval is closed by this module.'
    ], productionApproved: false, physicsVerified: false, userReview: 'pending', artReview: 'pending' };
  const ids = [...a.staticComponents, ...a.supportComponents].map(c => c.id);
  requireThat(new Set(ids).size === ids.length, 'duplicate component ids');
  compiled.add(a);
  // Catch overflow and binding omissions at all extrema before returning.
  for (const k of m.keyframes) {
    const parts = sampleBellAssembly(a, k.timeMs).components;
    requireThat(new Set([...ids, ...parts.map(c => c.id)]).size === ids.length + parts.length, 'duplicate moving ids');
    parts.forEach(c => checkedBounds(c.bounds));
  }
  return freeze(a);
}

export function sampleBellAssembly(assembly, timeMs) {
  assertAssembly(assembly); number(timeMs, 'sample time');
  const a = assembly, m = a.motion, s = sampleBellMotion(m, timeMs), S = m.worldPerImage;
  const g = a.mechanism, u = g.undergroove, p = [s.pivot.x, s.pivot.y, s.pivot.z], theta = rad(s.angleDegrees);
  const at = (r, y = 0, angle = theta) => [p[0] + m.horizontalAxis[0] * r * Math.sin(angle) / S,
    p[1] + m.horizontalAxis[1] * r * Math.sin(angle) / S + y, p[2] - r * Math.cos(angle)];
  const relative = r => r.map((v, i) => v + p[i]), components = [];
  const head = [s.head.x, s.head.y, s.head.z];
  components.push({ id: 'head', group: 'moving', shape: 'sphere-bound', center: s.head, radiusWorld: m.headRadiusWorld,
    angularRadiusWorld: m.ropeLengthWorld, bounds: pointBounds([head], m.headRadiusWorld, S) });
  components.push(segment('rope', p, [s.ropeEnd.x, s.ropeEnd.y, s.ropeEnd.z], g.rope.radiusWorld, S, 'moving', m.exposedRopeLengthWorld));
  components.push(segment('suspension-rack', p, [p[0], p[1], a.rackTopWorld], g.suspension.radiusWorld, S));
  const carriage = g.suspension.carriageCrossbar;
  components.push({ ...box('carriage-crossbar', [p[0] + carriage.xOffsetsImage[0], p[1] - carriage.yHalfImage,
    carriage.xOffsetsImage[1] - carriage.xOffsetsImage[0], 2 * carriage.yHalfImage], carriage.zWorld, 'moving'), fixedZ: true });
  for (const c of a.guideCells) {
    const xy = m.horizontalAxis.map((axis, i) => c.radialX.map(x => p[i] + axis * x / S + (i === 1 ? u.yOffsetImage : 0)));
    const bounds = checkedBounds({ min: [Math.min(...xy[0]), Math.min(...xy[1]) - u.yThicknessWorld / (2 * S), p[2] + c.radialZ[0]],
      max: [Math.max(...xy[0]), Math.max(...xy[1]) + u.yThicknessWorld / (2 * S), p[2] + c.radialZ[1]] });
    const vertices = [at(c.radii[0], u.yOffsetImage, rad(c.anglesDegrees[0])), at(c.radii[1], u.yOffsetImage, rad(c.anglesDegrees[0])),
      at(c.radii[1], u.yOffsetImage, rad(c.anglesDegrees[1])), at(c.radii[0], u.yOffsetImage, rad(c.anglesDegrees[1]))];
    components.push({ id: c.id, group: 'moving', shape: 'arc-cell-bound', bandIndex: c.bandIndex, anglesDegrees: c.anglesDegrees,
      radialRangeWorld: c.radii, bounds, lines: vertices.map((v, i) => [xyz(v), xyz(vertices[(i + 1) % 4])]), angularRadiusWorld: 0 });
  }
  const follower = at(u.followerCenterRadiusWorld, u.yOffsetImage), link = u.headConnection;
  components.push({ id: 'follower', group: 'moving', shape: 'sphere-bound', center: xyz(follower), radiusWorld: u.followerRadiusWorld,
    angularRadiusWorld: u.followerCenterRadiusWorld, bounds: pointBounds([follower], u.followerRadiusWorld, S) });
  components.push(segment('head-guide-link', at(link.fromRadiusWorld, link.fromYOffsetImage), at(link.toRadiusWorld, link.toYOffsetImage),
    link.rodRadiusWorld, S, 'moving', Math.max(link.fromRadiusWorld, link.toRadiusWorld)));
  for (const [i, x] of u.sideBraces.xOffsetsImage.entries()) {
    const b = u.sideBraces, bottom = [p[0] + x, p[1] + b.yOffsetImage, p[2] + b.zRelativeWorld[0]],
      top = [bottom[0], bottom[1], p[2] + b.zRelativeWorld[1]], suffix = i === 0 ? '-1' : '1';
    components.push(segment(`guide-side-brace-${suffix}`, bottom, top, b.radiusWorld, S));
    components.push(segment(`guide-end-tie-${suffix}`, bottom, at(u.followerCenterRadiusWorld, u.yOffsetImage, rad(u.angleRangeDegrees[i])), b.radiusWorld, S));
  }
  const r = u.topCrossbar.boundsRelativeImage;
  components.push(box('guide-top-crossbar', [p[0] + r[0], p[1] + r[1], r[2], r[3]], u.topCrossbar.zRelativeWorld.map(z => p[2] + z), 'moving'));
  components.push(segment('guide-rack-link', relative(u.rackLink.fromRelative), relative(u.rackLink.toRelative), u.rackLink.radiusWorld, S));
  return { timeMs: s.timeMs, motion: s, components, staticComponents: a.staticComponents, supportComponents: a.supportComponents,
    productionApproved: false, physicsVerified: false, kind: 'candidate-kinematic-assembly-bounds' };
}

function derivativeBounds(a, start, end) {
  const m = a.motion, middle = (start + end) / 2;
  if (middle <= 0 || middle >= m.durationMs) return { slide: 0, height: 0, angle: 0 };
  const i = m.keyframes.findIndex((k, j) => j + 1 < m.keyframes.length && middle < m.keyframes[j + 1].timeMs);
  const from = m.keyframes[i], to = m.keyframes[i + 1], dt = to.timeMs - from.timeMs;
  const lo = Math.max(0, (start - from.timeMs) / dt), hi = Math.min(1, (end - from.timeMs) / dt);
  const peakU = Math.max(lo, Math.min(hi, 0.5)), rate = 6 * peakU * (1 - peakU) / dt;
  return { slide: Math.abs(to.slideWorld - from.slideWorld) * rate, height: Math.abs(to.pivotHeightWorld - from.pivotHeightWorld) * rate,
    angle: Math.abs(rad(to.angleDegrees - from.angleDegrees)) * rate };
}
const touches = (a, b) => a.min.every((n, i) => n <= b.max[i] && a.max[i] >= b.min[i]);

/** One external-clock step <=250ms. actorEnvelope = {min:[xpx,ypx,zw],
 * max:[xpx,ypx,zw]} enclosing the ENTIRE actor motion over this call.
 * Every interval splits at keys and <=4ms. Midpoint volumes are expanded by
 * max |smoothstep derivative| on that interval times its half duration.
 * Static frame/rails are included without layer exemptions. Supports are not.
 */
export function inspectBellAssemblyExposure(assembly, fromMs, toMs, actorEnvelope) {
  assertAssembly(assembly);
  requireThat(finite(fromMs) && finite(toMs) && fromMs >= 0 && toMs >= fromMs && toMs - fromMs <= 250
    && toMs <= Number.MAX_SAFE_INTEGER, 'exposure needs a finite nonnegative <=250ms interval');
  const actor = checkedBounds(jsonCopy(actorEnvelope)), a = assembly, m = a.motion, intervals = [];
  const start = Math.min(fromMs, m.durationMs), end = Math.min(toMs, m.durationMs);
  const cuts = [start, ...m.keyframes.map(k => k.timeMs).filter(t => t > start && t < end), end];
  const staticHits = a.staticComponents.filter(c => touches(c.bounds, actor)).map(c => c.id);
  const inspect = (lo, hi) => {
    const dt = (hi - lo) / 2, rates = derivativeBounds(a, lo, hi), components = sampleBellAssembly(a, lo + dt).components, hits = [];
    for (const c of components) {
      const angular = (c.angularRadiusWorld ?? 0) * rates.angle;
      const velocity = [0, 1].map(i => (Math.abs(m.slideAxis[i]) * rates.slide + Math.abs(m.horizontalAxis[i]) * angular) / m.worldPerImage);
      velocity.push((c.fixedZ ? 0 : rates.height) + angular);
      // Outward numerical pad; no epsilon that can erase a small overlap.
      const pad = velocity.map((v, i) => v * dt + 16 * Number.EPSILON * Math.max(1, Math.abs(c.bounds.min[i]), Math.abs(c.bounds.max[i])));
      const bound = checkedBounds({ min: c.bounds.min.map((v, i) => v - pad[i]), max: c.bounds.max.map((v, i) => v + pad[i]) });
      if (touches(bound, actor)) hits.push(c.id);
    }
    intervals.push({ fromMs: lo, toMs: hi, componentIds: [...hits, ...staticHits], movingComponentIds: hits, staticComponentIds: [...staticHits],
      derivativeBounds: { slideWorldPerMs: rates.slide, pivotWorldPerMs: rates.height, angleRadiansPerMs: rates.angle } });
  };
  if (start === end) inspect(start, end);
  else for (let i = 1; i < cuts.length; i++) {
    const count = Math.ceil((cuts[i] - cuts[i - 1]) / 4);
    for (let j = 0; j < count; j++) inspect(cuts[i - 1] + (cuts[i] - cuts[i - 1]) * j / count,
      cuts[i - 1] + (cuts[i] - cuts[i - 1]) * (j + 1) / count);
  }
  const componentIds = [...new Set(intervals.flatMap(i => i.componentIds))];
  return { fromMs, toMs, sampledFromMs: start, sampledToMs: end, actorEnvelope: actor, possibleExposure: componentIds.length > 0,
    componentIds, intervals, staticComponentIds: staticHits, intervalLimitMs: 4,
    kind: 'conservative-continuous-assembly-AABB-exposure-not-damage',
    supportReferencesExcluded: true, source: a.source, physicalPoseApproved: false, productionApproved: false };
}
