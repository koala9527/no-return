// Read-only boundary witnesses against frozen v7, not a v8 acceptance run.
import fs from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { compileBellCharacterProfile, sampleBellCharacter } from '../../../../../tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from '../../../../../tools/lib/bell-sequence-v7.mjs';

const root = fileURLToPath(new URL('../../../../../', import.meta.url));
const day = 'tasks/campaign-refactor/evidence/2026-12-01/';
const paths = [
  'design/narrative/01-blood-night.md',
  'tools/lib/bell-character-profile.mjs', 'tools/lib/bell-sequence-v7.mjs',
  'tools/lib/bell-direct-release.mjs', 'tools/lib/bell-mechanism-study.mjs', 'tools/lib/bell-assembly-study.mjs',
  day + 'bell-character-profile-v6.json', day + 'bell-sequence-v7.json', day + 'direct-release-v6.json',
];
const sources = () => paths.map(path => ({ path, sha256: createHash('sha256').update(fs.readFileSync(resolve(root, path))).digest('hex') }));
const before = sources();
const read = name => JSON.parse(fs.readFileSync(resolve(root, day + name)));
const plan = read('bell-sequence-v7.json'), profile = compileBellCharacterProfile(read('bell-character-profile-v6.json'));
const model = compileBellSequenceV7(plan, profile, read('direct-release-v6.json'));
const end = sampleBellSequenceV7(model, 9000), S = plan.worldPerImage;
const distance = (a, b) => Math.hypot((a[0] - b[0]) * S, (a[1] - b[1]) * S, a[2] - b[2]);
const reach = end.handles.map((h, i) => ({ id: h.id, shoulder: end.character.joints['shoulder-' + i], grip: h.grip,
  distanceWorld: distance(end.character.joints['shoulder-' + i], h.grip), availableWorld: 38 }));
assert.ok(reach.every(r => r.distanceWorld > r.availableWorld));
const stand = sampleBellCharacter(profile, 9000, { keyframes: [{ timeMs: 9000, root: end.character.root, pose: 'stand' }] });
const standFeet = stand.feet.map(f => ({ id: f.id, bounds: f.bounds,
  plateNorthGapWorld: (end.plate.bounds.min[1] - f.bounds.max[1]) * S }));
assert.ok(standFeet.every(f => f.plateNorthGapWorld > 0));
const t = 4006.9462403704556, motion = sampleBellSequenceV7(model, t).motion, half = 22 / S;
const at = [949, 612], floor = y => 240 * Math.max(0, Math.min(1, (652 - y) / 44));
const bounds = { min: [at[0] - half, at[1] - half, floor(at[1] + half)],
  max: [at[0] + half, at[1] + half, floor(at[1] - half) + 102] };
const head = [motion.head.x, motion.head.y, motion.head.z];
const closestDistance = Math.hypot(...head.map((v, i) => Math.max(bounds.min[i] - v, 0, v - bounds.max[i]) * (i < 2 ? S : 1)));
assert.ok(closestDistance < 20);
assert.deepEqual(before, sources());
console.log(JSON.stringify({ kind: 'v8-preflight-witnesses-not-new-module-RED', sources: before, changedDuringRun: [],
  v7End: { timeMs: 9000, head: end.motion.head, pivot: end.motion.pivot, npcRoot: end.character.root,
    npcJoints: end.character.joints, soles: end.character.feet.map(f => f.centerSole), player: end.player,
    sheath: { id: end.slot.sheath.id, tip: end.slot.sheath.tip, grip: end.slot.sheath.grip },
    counts: [end.components.length, end.staticComponents.length, end.supportComponents.length] },
  witnesses: { stationaryShoulderCannotReachParkedHandles: reach,
    sameRootStandDoesNotInheritPlateSupport: standFeet,
    thirdSwingVersusUprightFull44: { timeMs: t, rootXY: at, bounds, head, headRadiusWorld: 20,
      distanceToBoxWorld: closestDistance, clearanceWorld: closestDistance - 20,
      scope: 'Exact sphere-versus-conservative-upright-box counterexample, not a claim about new leaning finite anatomy.' } },
  humanReview: 'pending', productionApproved: false }, null, 2));
