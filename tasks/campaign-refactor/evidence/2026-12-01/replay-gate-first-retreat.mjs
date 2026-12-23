// Supplemental replay for the derived check omitted by v2's original function.
// Original v2 and its historical results are read-only.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const path = 'tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json';
const hash = b => createHash('sha256').update(b).digest('hex');
const bytes = await readFile(path), d = JSON.parse(bytes);
assert.equal(hash(bytes), '276e0ae62677e0de4a3b37e14062cea5d2bf5531672b70c77ea6c1ecb38319cb');
assert.equal(d.productionApproved, false);
const phase = d.phases.find(p => p.id === 'g2-first-horizontal-cut');
assert.equal(phase.playerPath.length, 1, 'This proof covers a stationary slash phase only');
const p = phase.playerPath[0], attack = d.attacks.find(a => a.id === phase.attackId);
const scale = d.worldWidthHypothesis / d.source.width;
const half = d.actors.player.bodyWorld.map(v => v / 2 / scale);
const offset = p.map((v, i) => Math.max(Math.abs(v - attack.origin[i]) - half[i], 0));
const distance = Math.hypot(...offset) * scale;
const result = { player: p, handOrigin: attack.origin, nearestFullAabbDistanceWorld: distance,
  attackReachWorld: attack.reachWorld, rawSectorCannotReachAnyFootBoxPoint: distance > attack.reachWorld };
for (const [key, value] of Object.entries(result)) assert.deepEqual(value, d.validation.result.firstRetreatDistance[key]);
assert.equal(result.rawSectorCannotReachAnyFootBoxPoint, true);
assert.equal(hash(await readFile(path)), hash(bytes));
const report = { kind: 'supplemental-exact-aabb-distance-replay', status: 'PASS', recordedAt: new Date().toISOString(),
  source: { path, sha256: hash(bytes) }, scriptSha256: hash(await readFile(new URL(import.meta.url))),
  resolves: 'P3 replay-derived-field-omission via explicit separate executable; original function remains unchanged',
  phase: phase.id, formula: 'S*hypot(max(abs(px-ox)-halfX,0),max(abs(py-oy)-halfY,0))', result,
  productionApproved: false, gameAttackOcclusionImplemented: false,
  limits: ['Fixed candidate slash phase only; no approach or door-contact validation.',
    '170 world units remains an unapproved stress-test reach, not the existing 60-unit weapon.',
    'No browser, art, animation, real-player or production acceptance is implied.'] };
await writeFile('tasks/campaign-refactor/evidence/2026-12-01/gate-first-retreat-replay.json', JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, distanceWorld: distance, pressureReachWorld: attack.reachWorld, originalPreserved: true }));
