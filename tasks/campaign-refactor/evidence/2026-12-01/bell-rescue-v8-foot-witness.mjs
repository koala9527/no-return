import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { compileBellCharacterProfile } from '../../../../tools/lib/bell-character-profile.mjs';
import { compileBellRescueV8, sampleBellRescueV8 } from '../../../../tools/lib/bell-rescue-v8.mjs';
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = n => JSON.parse(fs.readFileSync(dir + n + '.json'));
const g = compileBellRescueV8(read('bell-rescue-v8'), compileBellCharacterProfile(read('bell-character-profile-v6')), read('bell-sequence-v7'), read('direct-release-v6'));
const witnesses = [];
for (let t = 25940; t <= 26060; t += 20) {
  const f = sampleBellRescueV8(g, t), a = f.character.feet[0], b = f.slot.receiver;
  const min = a.bounds.min.map((v, i) => Math.max(v, b.bounds.min[i])), max = a.bounds.max.map((v, i) => Math.min(v, b.bounds.max[i]));
  if (min.every((v, i) => v < max[i])) {
    const point = min.map((v, i) => (v + max[i]) / 2), distanceToBoreAxisWorld = Math.hypot((point[1] - b.bore.centerYZ[0]) * g.worldPerImage, point[2] - b.bore.centerYZ[1]);
    witnesses.push({ timeMs: t, footId: a.id, receiverId: b.id, footNormal: a.normalWorld, footFacing: a.facing, intersection: { min, max }, point,
      distanceToBoreAxisWorld, boreRadiusWorld: b.bore.radiusWorld, insideFootAndReceiverMaterial: distanceToBoreAxisWorld > b.bore.radiusWorld });
  }
}
console.log(JSON.stringify({ status: witnesses.some(w => w.insideFootAndReceiverMaterial) ? 'RED-exact-foot-material-intersection' : 'NO-WITNESS',
  moduleSha256: createHash('sha256').update(fs.readFileSync('tools/lib/bell-rescue-v8.mjs')).digest('hex'), witnesses }, null, 2));
process.exitCode = witnesses.some(w => w.insideFootAndReceiverMaterial) ? 1 : 0;
