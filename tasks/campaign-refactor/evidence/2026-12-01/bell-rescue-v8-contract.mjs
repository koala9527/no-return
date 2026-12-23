import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { compileBellCharacterProfile } from '../../../../tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from '../../../../tools/lib/bell-sequence-v7.mjs';
import { compileBellRescueV8, sampleBellRescueV8 } from '../../../../tools/lib/bell-rescue-v8.mjs';
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/', read = n => JSON.parse(fs.readFileSync(dir + n + '.json'));
const p = read('bell-rescue-v8'), v7 = read('bell-sequence-v7'), v6 = read('direct-release-v6'), profile = compileBellCharacterProfile(read('bell-character-profile-v6'));
const before = JSON.stringify([p, v7, v6, profile]), g = compileBellRescueV8(p, profile, v7, v6), old = compileBellSequenceV7(v7, profile, v6), checks = [];
const test = (name, f) => { f(); checks.push({ name, status: 'PASS' }); };
test('finite rejection and no getters', () => {
  for (const change of [x => { x.productionApproved = true; }, x => { x.character.initialRoot[0] = NaN; }, x => { x.motion.keyframes[9].timeMs++; },
    x => { x.character.footLiftWorld = 0; }, x => { x.key.target[2] = Infinity; }]) { const q = structuredClone(p); change(q); assert.throws(() => compileBellRescueV8(q, profile, v7, v6)); }
  let invoked = false; const q = structuredClone(p); Object.defineProperty(q, 'getter', { enumerable: true, get() { invoked = true; return 1; } });
  assert.throws(() => compileBellRescueV8(q, profile, v7, v6)); assert.equal(invoked, false);
  for (const t of [NaN, Infinity, '9000', null]) assert.throws(() => sampleBellRescueV8(g, t));
});
test('original NPC/motion/335 source IDs prefix and explicit time-zero installation', () => {
  for (const t of [0, 800, 2400, 3500, 4700, 5500, 7300, 8000, 9000]) {
    const a = sampleBellSequenceV7(old, t), b = sampleBellRescueV8(g, t);
    assert.deepEqual(a.character, b.character); assert.deepEqual(a.motion, b.motion);
    assert.deepEqual(a.components, b.components.filter(c => c.id !== p.key.id));
    assert.equal(b.staticComponents.find(c => c.id === 'bell-lower-band').centerImage[0], 949);
    assert.equal(b.staticComponents.find(c => c.id === 'bell-yoke-crossbar').from[2], 554);
    assert.equal(b.supportComponents.filter(c => c.shape === 'ramp-prism').length, 70);
  }
});
test('one tangent contact and finite hands at actual endpoints', () => {
  for (const t of [22900, 23900, 25980, 27900, 28300, 32300, 33300]) {
    const f = sampleBellRescueV8(g, t); assert.equal(f.grip.closed, true);
    assert.ok(Math.abs(f.grip.handHandleGapWorld) < 1e-7); assert.ok(Math.abs(f.grip.cradlePalmHeadGapWorld) < 1e-7);
    assert.deepEqual(f.character.dimensionsWorld, profile.dimensions);
  }
  const contact = sampleBellRescueV8(g, 27900); assert.ok(Math.abs(contact.rescue.contact.bellRadialGapWorld) < 1e-7);
  assert.ok(Math.abs(contact.motion.head.y - 584.4) < 1e-8); assert.equal(contact.motion.head.z, 300);
  assert.ok(Math.abs(sampleBellRescueV8(g, 16000).rescue.contact.pillarTargetErrorWorld) < 1e-8);
});
test('clamps, no auto reward, same retained tool, snapshot mutation independent', () => {
  assert.equal(sampleBellRescueV8(g, -1).timeMs, 0); assert.equal(sampleBellRescueV8(g, 1e6).timeMs, 47000);
  const a = sampleBellRescueV8(g, 47000), b = sampleBellRescueV8(g, 47000);
  assert.deepEqual(a, b); assert.equal(a.rescue.key.catchApproved, false); assert.equal(a.productionApproved, false);
  assert.equal(a.slot.retained, true); assert.equal(a.player.mustReplaceWithParfitFinitePose, true);
  a.character.root[0] = -1; assert.notEqual(sampleBellRescueV8(g, 47000).character.root[0], -1);
  assert.equal(JSON.stringify([p, v7, v6, profile]), before);
});
const inputs = [dir + 'bell-rescue-v8.json', 'tools/lib/bell-rescue-v8.mjs', ...p.sourceBindings.map(s => s.path)];
console.log(JSON.stringify({ status: 'PASS', checks, bindings: inputs.map(path => ({ path, sha256: createHash('sha256').update(fs.readFileSync(path)).digest('hex') })),
  limits: ['Author contract tests, not independent acceptance', 'No production, real input, whole-story or human/art approval'] }, null, 2));
