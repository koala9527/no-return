import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { compileBellCharacterProfile } from '../../../../tools/lib/bell-character-profile.mjs';
import { compileBellRescueV8, sampleBellRescueV8 } from '../../../../tools/lib/bell-rescue-v8.mjs';
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/';
const out = dir + (process.argv[2] ?? 'bell-rescue-v8-author-01');
if (fs.existsSync(out)) throw Error('Fresh directory required'); fs.mkdirSync(out);
const sha = b => createHash('sha256').update(b).digest('hex');
const paths = ['tools/lib/bell-rescue-v8.mjs', dir + 'bell-rescue-v8.json', dir + 'bell-rescue-v8-plan.mjs', dir + 'bell-rescue-v8-check.mjs',
  'tools/lib/bell-sequence-v7.mjs', dir + 'bell-sequence-v7.json', 'tools/lib/bell-character-profile.mjs', dir + 'bell-character-profile-v6.json'];
const bindings = paths.map((path, i) => { const bytes = fs.readFileSync(path); const snapshot = `${i}-${path.split('/').at(-1)}`; fs.writeFileSync(out + '/' + snapshot, bytes); return { path, sha256: sha(bytes), snapshot }; });
const read = n => JSON.parse(fs.readFileSync(dir + n + '.json'));
const g = compileBellRescueV8(read('bell-rescue-v8'), compileBellCharacterProfile(read('bell-character-profile-v6')), read('bell-sequence-v7'), read('direct-release-v6'));
const S = g.worldPerImage, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = t => Math.min(1, Math.max(0, t));
const world = p => [p[0] * S, p[1] * S, p[2]], arr = p => [p.x, p.y, p.z];
function segments(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w);
  let s = 0, t = 0;
  if (A < 1e-18 && C < 1e-18) return Math.hypot(...w);
  if (A < 1e-18) t = clamp(E / C);
  else if (C < 1e-18) s = clamp(-D / A);
  else { const den = A * C - B * B; s = den > 1e-18 ? clamp((B * E - C * D) / den) : 0; t = (B * s + E) / C; if (t < 0) { t = 0; s = clamp(-D / A); } else if (t > 1) { t = 1; s = clamp((B - D) / A); } }
  return Math.hypot(...sub(mix(a, b, s), mix(c, d, t)));
}
function segmentBox(a, b, lo, hi) {
  const cuts = [0, 1], v = sub(b, a);
  for (let i = 0; i < 3; i++) if (v[i]) for (const edge of [lo[i], hi[i]]) { const t = (edge - a[i]) / v[i]; if (t > 0 && t < 1) cuts.push(t); }
  cuts.sort((a, b) => a - b); let best = Infinity;
  const evalAt = t => { const p = mix(a, b, t); best = Math.min(best, Math.hypot(...p.map((x, i) => Math.max(lo[i] - x, 0, x - hi[i])))); };
  for (let j = 1; j < cuts.length; j++) {
    const l = cuts[j - 1], h = cuts[j], middle = (l + h) / 2; let num = 0, den = 0;
    for (let i = 0; i < 3; i++) { const x = a[i] + middle * v[i], edge = x < lo[i] ? lo[i] : x > hi[i] ? hi[i] : null;
      if (edge !== null) { num += v[i] * (a[i] - edge); den += v[i] ** 2; } }
    evalAt(l); evalAt(h); if (den) evalAt(Math.max(l, Math.min(h, -num / den)));
  } return best;
}
function centerline(c) {
  if (c.from && c.to) return [world(c.from), world(c.to), c.radiusWorld];
  if (c.lines?.length === 1 && c.radiusWorld) return [...c.lines[0].map(p => world(arr(p))), c.radiusWorld];
  if (c.shape === 'sphere') return [world(arr(c.center)), world(arr(c.center)), c.radiusWorld ?? 20];
  if (c.shape === 'cylinder' && c.innerRadiusWorld === 0) return [world([...c.centerImage, c.zWorld[0]]), world([...c.centerImage, c.zWorld[1]]), c.outerRadiusWorld];
}
const exact = new Map(), conservative = new Map(), reservations = new Map(), unsupported = [], below = [], ik = [], boundary = [], contactErrors = [];
const overlaps = (a, b) => a.min.every((v, i) => v < b.max[i] - 1e-9 && a.max[i] > b.min[i] + 1e-9);
function remember(map, key, value) { const old = map.get(key); if (!old) map.set(key, { ...value, samples: 1 }); else { old.samples++; if (value.clearanceWorld < old.clearanceWorld) Object.assign(old, value); } }
let samples = 0, inventoryMismatches = 0;
for (let t = 9000; t <= g.durationMs; t += 20) {
  const f = sampleBellRescueV8(g, t); samples++;
  const ids = new Set([...f.components, ...f.staticComponents, ...f.supportComponents].map(c => c.id));
  if (g.baselineComponentIds.some(id => !ids.has(id)) || ids.size !== 336) inventoryMismatches++;
  if (f.character.diagnostics.length) ik.push({ timeMs: t, issues: f.character.diagnostics });
  if (t > 9000 && !f.supportDiagnostics.atLeastOneFullSoleSupported) unsupported.push({ timeMs: t, feet: f.supportDiagnostics.feet });
  if (t > 9000 && !f.supportDiagnostics.noSoleBelowSurface) below.push({ timeMs: t, feet: f.supportDiagnostics.feet });
  if (t >= 22900 && t <= 33300 && (Math.abs(f.rescue.contact.handHandleGapWorld) > 1e-7 || Math.abs(f.rescue.contact.cradlePalmHeadGapWorld) > 1e-7)) contactErrors.push({ timeMs: t, ...f.rescue.contact });
  if (t >= 16000 && t <= 18000 && f.rescue.contact.pillarTargetErrorWorld > 1e-7) contactErrors.push({ timeMs: t, ...f.rescue.contact });
  if (t >= 27900 && t <= 28300 && Math.abs(f.rescue.contact.bellRadialGapWorld) > 1e-7) contactErrors.push({ timeMs: t, ...f.rescue.contact });
  for (const c of [...f.staticComponents, ...f.components]) {
    if (c.id === 'v8-side-door-key' || !overlaps(f.character.movementEnvelope, c.bounds)) continue;
    remember(reservations, c.id, { timeMs: t, componentId: c.id, kind: 'full40-conservative-reservation-overlap-not-finite-body-collision' });
  }
  for (const foot of f.character.feet) for (const c of [...f.components, ...f.staticComponents]) {
    if (c.id === 'v8-side-door-key' || !overlaps(foot.bounds, c.bounds)) continue;
    const line = centerline(c), aligned = Math.abs(Math.sin(2 * Math.atan2(foot.facing[1], foot.facing[0]))) < 1e-8;
    if (line) {
      const gap = segmentBox(line[0], line[1], world(foot.bounds.min), world(foot.bounds.max)) - line[2];
      if (gap < -1e-6) remember(aligned && foot.normalWorld?.[2] === 1 ? exact : conservative, `${foot.id}/${c.id}`, { timeMs: t, limbId: foot.id, componentId: c.id, clearanceWorld: gap, kind: aligned ? 'capsule-axis-aligned-foot-box' : 'capsule-foot-AABB-conservative' });
    } else if (c.shape === 'box' && aligned && foot.normalWorld?.[2] === 1) remember(exact, `${foot.id}/${c.id}`, { timeMs: t, limbId: foot.id, componentId: c.id, clearanceWorld: -Math.min(...foot.bounds.min.map((v, i) => (Math.min(foot.bounds.max[i], c.bounds.max[i]) - Math.max(v, c.bounds.min[i])) * (i < 2 ? S : 1))), kind: 'exact-foot-box-vs-box' });
    else if (c.shape === 'box-with-bore' && aligned && foot.normalWorld?.[2] === 1) {
      const min = foot.bounds.min.map((v, i) => Math.max(v, c.bounds.min[i])), max = foot.bounds.max.map((v, i) => Math.min(v, c.bounds.max[i]));
      const point = mix(min, max, .5), radial = Math.hypot((point[1] - c.bore.centerYZ[0]) * S, point[2] - c.bore.centerYZ[1]);
      remember(radial > c.bore.radiusWorld ? exact : conservative, `${foot.id}/${c.id}`, { timeMs: t, limbId: foot.id, componentId: c.id, point, radialDistanceWorld: radial, boreRadiusWorld: c.bore.radiusWorld,
        kind: radial > c.bore.radiusWorld ? 'strict-point-inside-foot-and-outside-bore-in-solid-receiver' : 'foot-bore-unresolved' });
    } else remember(conservative, `${foot.id}/${c.id}`, { timeMs: t, limbId: foot.id, componentId: c.id, kind: 'foot-OBB-vs-nonbox-unresolved' });
  }
  for (const limb of f.character.components) {
    const a = centerline(limb); if (!a) continue;
    for (const c of [...f.components, ...f.staticComponents, ...f.supportComponents]) {
      if (c.id === 'v8-side-door-key' || c.id.startsWith('guide-0-') || c.id.startsWith('guide-1-')) continue;
      // Intended hand/handle interlocking is listed explicitly, never limbs.
      if (limb.id === 'hand-1' && c.id === 'permanent-handle-0' && t >= 21900 && t <= 34100) continue;
      const b = centerline(c); let gap, kind;
      if (b) { gap = segments(a[0], a[1], b[0], b[1]) - a[2] - b[2]; kind = 'capsule-capsule'; }
      else if (c.shape === 'box') { gap = segmentBox(a[0], a[1], world(c.bounds.min), world(c.bounds.max)) - a[2]; kind = 'capsule-exact-box'; }
      else if (c.shape === 'box-with-bore') { gap = segmentBox(a[0], a[1], world(c.bounds.min), world(c.bounds.max)) - a[2]; kind = 'outer-box-conservative-bore-not-subtracted'; }
      else if (c.shape === 'ramp-prism') {
        const lo = world(c.bounds.min), hi = world(c.bounds.max), slope = -240 / (44 * S), normal = Math.hypot(1, slope);
        // Only assert a plane penetration when the center's perpendicular
        // projection lies inside this finite unchanged ramp slab footprint.
        const witnesses = [a[0], a[1]].map(pt => {
          const y = pt[1] / S, z = 240 * Math.max(0, Math.min(1, (652 - y) / 44));
          const m = y >= 608 && y <= 652 ? slope : 0, d = (pt[2] - z) / Math.hypot(1, m);
          const projection = [pt[0], pt[1] + m * d / Math.hypot(1, m)];
          return projection[0] >= lo[0] && projection[0] <= hi[0] && projection[1] >= lo[1] && projection[1] <= hi[1] ? d - a[2] : Infinity;
        });
        gap = Math.min(...witnesses); kind = 'capsule-endpoint-finite-ramp-plane-witness';
      }
      if (gap < -1e-6) remember(kind?.startsWith('outer-') ? conservative : exact, `${limb.id}/${c.id}`, { timeMs: t, limbId: limb.id, componentId: c.id, clearanceWorld: gap, kind });
    }
  }
}
const prefixInstallationOverlaps = [];
for (let t = 0; t <= 9000; t += 20) {
  const f = sampleBellRescueV8(g, t), changedIds = ['bell-lower-band', 'bell-shoulder', 'bell-crown', 'bell-yoke-west-post', 'bell-yoke-east-post', 'bell-yoke-crossbar', 'bell-short-hanger'];
  for (const fixed of f.staticComponents.filter(c => changedIds.includes(c.id))) for (const item of [...f.components, ...f.character.components]) {
    if (overlaps(fixed.bounds, item.bounds)) prefixInstallationOverlaps.push({ timeMs: t, fixedId: fixed.id, itemId: item.id, kind: 'conservative-AABB-only-needs-resolution' });
  }
}
for (const t of [...g.plan.phases.map(p => p.fromMs), ...g.plan.motion.keyframes.map(k => k.timeMs)].filter(t => t >= 9000)) {
  const a = sampleBellRescueV8(g, t - .001), b = sampleBellRescueV8(g, t + .001);
  const joints = Object.keys(a.character.joints), delta = Math.max(...joints.map(k => Math.hypot(...sub(world(a.character.joints[k]), world(b.character.joints[k])))));
  if (delta > .1) boundary.push({ timeMs: t, maxJointDeltaWorld: delta });
}
const result = { status: ik.length || unsupported.length || below.length || exact.size || boundary.length || inventoryMismatches || contactErrors.length ? 'FAILED' : 'PASS',
  binding: bindings, sampledEveryMs: 20, samples, ikCount: ik.length, ik: ik.slice(0, 12), unsupportedCount: unsupported.length, unsupported: unsupported.slice(0, 12), belowCount: below.length, below: below.slice(0, 8),
  exactCollisionPairs: [...exact.values()].sort((a, b) => a.clearanceWorld - b.clearanceWorld), conservativePairs: [...conservative.values()], boundary, inventoryMismatches, contactErrors,
  full40ReservationOverlaps: [...reservations.values()], changedDuringRun: bindings.filter(b => sha(fs.readFileSync(b.path)) !== b.sha256),
  prefixInstallation: { samples: 451, checked: 'only changed bell/yoke/hanger bounds against actual v7 NPC+moving+key, 0..9000; player owned by Parfit', overlaps: prefixInstallationOverlaps },
  limits: ['20ms samples, not continuous proof', 'Capsule-capsule exact; finite cylinder treated as capsule is conservative at caps', 'Hollow bell/frustum, guide cells, finite foot boxes and full player joint oracle require independent additional review', 'Explicit hand1/handle0 intended grasp is listed; all other limbs checked', 'No damage/art/user approval'] };
fs.writeFileSync(out + '/result.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ out, ...Object.fromEntries(['status', 'samples', 'ikCount', 'unsupportedCount', 'belowCount', 'boundary', 'inventoryMismatches'].map(k => [k, result[k]])), exactCollisionPairs: result.exactCollisionPairs, conservativePairs: result.conservativePairs }));
process.exitCode = result.status === 'PASS' ? 0 : 1;
