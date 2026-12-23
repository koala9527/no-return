import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { compileBellSlot, sampleBellSlot, inspectBellSlotSweep, createBellSlotInteraction } from '../../tools/lib/bell-slot-study.mjs';
import { compileBellMotion, actorVolume } from '../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from '../../tools/lib/bell-assembly-study.mjs';

// Independent candidate-geometry/state tests. No browser, body animation,
// force, actual weapon, damage or approval claim. RED tests assert the required
// rejection; they are deliberately neither skipped nor inverted to bless bugs.
const evidence = new URL('../../tasks/campaign-refactor/evidence/2026-12-01/', import.meta.url);
const raw = JSON.parse(readFileSync(new URL('bell-slot-v3.json', evidence), 'utf8'));
const mechanism = JSON.parse(readFileSync(new URL('bell-mechanism-v2.json', evidence), 'utf8'));
const p = compileBellSlot(raw), S = p.worldPerImage;
const near = (actual, expected, message = '') => assert.ok(Math.abs(actual - expected) < 1e-8, `${message}: ${actual} != ${expected}`);
const mutate = fn => { const input = structuredClone(raw); fn(input); return compileBellSlot(input); };
const beginArgs = overrides => ({ actor: { layerId: 'half', position: [...p.playerAnchor] }, clockMs: p.readyTimeMs,
  assemblyClear: true, neutralBeam: true, ...overrides });
const started = () => { const session = createBellSlotInteraction(p); assert.equal(session.begin(beginArgs()).mode, 'inserting'); return session; };
const volume = (id, center, half = [.01, .01, .01]) => ({ id, min: center.map((v, i) => v - half[i]), max: center.map((v, i) => v + half[i]) });
function runToEnd(session, { clock = p.readyTimeMs, clearance = true, neutral = true } = {}) {
  let state;
  for (const dt of [250, 250, 250, 150]) {
    clock += dt;
    state = session.advance(dt, { clockMs: clock, assemblyClear: clearance, neutralBeam: neutral });
  }
  return state;
}
// Malformed controls may throw or conservatively refuse. Either is acceptable;
// advancing/committing despite absent or false authority is not.
function refusedOrHeld(session, action, before = session.snapshot().elapsedMs) {
  try { action(); } catch (error) { assert.ok(error instanceof Error); }
  const after = session.snapshot();
  assert.notEqual(after.mode, 'latched');
  assert.ok(after.elapsedMs <= before, `unsafe progress ${before} -> ${after.elapsedMs}`);
  assert.equal(after.lockEvents, 0);
}

test('v3 preserves 44/40 bodies and the explicit 248/244 neutral plate with full stroke touching deck', () => {
  assert.equal(p.actorFullSizeWorld, 44); assert.equal(p.npcFullSizeWorld, 40);
  assert.deepEqual(p.beam.bounds, [966, 583, 14, 10]);
  assert.equal(p.beam.neutralTopWorld - p.beam.thicknessWorld, 244);
  assert.equal(p.beam.neutralTopWorld - p.beam.thicknessWorld - p.beam.maxStrokeWorld, p.beam.deckWorld);
  assert.equal(p.productionApproved, false); assert.equal(p.physicsVerified, false); assert.equal(p.poseApproved, false);
  assert.ok(p.retainedFailures.some(f => f.id === 'v2-beam-enters-deck' && f.status === 'RED'));
  assert.throws(() => mutate(q => { q.beam.neutralTopWorld -= .001; }), /floor/);
});

test('sample preserves a rigid 44world centerline and rounded total length46; final physical tip meets stop', () => {
  for (const t of [0, 125, 200, 325, 450, 600, 750, 899, 900]) {
    const pose = sampleBellSlot(p, t);
    near((pose.tip[0] - pose.grip[0]) * S, 44);
    assert.equal(pose.grip[1], pose.tip[1]); assert.equal(pose.grip[2], pose.tip[2]);
    near((pose.bounds.max[0] - pose.bounds.min[0]) * S, 46);
    near(pose.bounds.max[2] - pose.bounds.min[2], 2);
  }
  near(sampleBellSlot(p, 900).bounds.max[0], p.bore.xRange[1]);
  assert.equal(sampleBellSlot(p, 899).seated, false);
});

test('the current continuous path clears freshly assembled parked components and full actor volumes', () => {
  const input = structuredClone(mechanism.motion);
  input.floor.supportPatches = [{ layerId: 'half', bounds: p.beam.bounds, topHeightWorld: p.beam.neutralTopWorld }];
  const motion = compileBellMotion(input), assembly = compileBellAssembly(mechanism, motion);
  const parked = sampleBellAssembly(assembly, p.readyTimeMs);
  const external = [...parked.components, ...parked.staticComponents].map(c => ({ id: c.id, ...c.bounds }));
  for (const [id, position, halfSizeWorld] of [['full-player', p.playerAnchor, 22], ['full-npc', p.npcAnchor, 20]]) {
    const bounds = actorVolume(motion, { layerId: 'half', position, halfSizeWorld });
    near((bounds.max[0] - bounds.min[0]) * S, 2 * halfSizeWorld);
    assert.equal(bounds.max[2], 336);
    external.push({ id, ...bounds });
  }
  const checked = inspectBellSlotSweep(p, 0, p.durationMs, external);
  assert.equal(checked.conflict, false, JSON.stringify(checked.conflictIds));
  assert.equal(checked.physicsVerified, false); assert.equal(checked.productionApproved, false);
  assert.equal(checked.intervals[0].fromMs, 0); assert.equal(checked.intervals.at(-1).toMs, 900);
});

test('continuous lowering catches a real mid-interval shaft obstacle absent at both endpoints', () => {
  // At325ms smoothstep is1/2: shaft axis z253, x960 lies between end centers.
  const obstacle = volume('between-keys', [960, 590.5, 253]);
  assert.equal(inspectBellSlotSweep(p, 200, 200, [obstacle]).conflict, false);
  assert.equal(inspectBellSlotSweep(p, 450, 450, [obstacle]).conflict, false);
  assert.ok(inspectBellSlotSweep(p, 200, 450, [obstacle]).conflictIds.includes(obstacle.id));
});

test('piecewise sweep includes an intermediate key excursion even with clear outer endpoints', () => {
  const obstacle = volume('at-turn', [956, 590.5, 260]);
  assert.equal(inspectBellSlotSweep(p, 0, 0, [obstacle]).conflict, false);
  assert.equal(inspectBellSlotSweep(p, 900, 900, [obstacle]).conflict, false);
  assert.ok(inspectBellSlotSweep(p, 0, 900, [obstacle]).conflictIds.includes('at-turn'));
});

test('bore subtraction never exempts a separate foreign solid inside the hole', () => {
  const obstacle = volume('foreign-pin-in-bore', [967, 590.5, 246]);
  const result = inspectBellSlotSweep(p, 750, 900, [obstacle]);
  assert.ok(result.conflictIds.includes(obstacle.id));
});

test('radius clearance applies to round cross-section, not independent rectangular Y/Z margins', () => {
  const q = mutate(q => { q.keys[3].grip[1] += .3 / S; q.keys[3].grip[2] += .3; });
  // Both offsets individually fit0.4, but sqrt(.3²+.3²)+1 exceeds1.4.
  const result = inspectBellSlotSweep(q, 750, 750);
  assert.ok(result.conflictIds.includes('moving-beam-material'));
  assert.ok(result.conflictIds.includes('fixed-cheek-material'));
});

test('radial clearance just inside fits, just outside rejects without exempting the plate', () => {
  const inside = mutate(q => { q.keys[3].grip[2] += .4 - 1e-6; });
  const outside = mutate(q => { q.keys[3].grip[2] += .4 + 1e-6; });
  assert.equal(inspectBellSlotSweep(inside, 750, 750).conflict, false);
  assert.ok(inspectBellSlotSweep(outside, 750, 750).conflictIds.includes('moving-beam-material'));
});

test('rigid tip beyond the blind stop hits beam material although final key returns to the stop', () => {
  const q = mutate(q => { q.keys[3].grip[0] += .2; });
  assert.ok(inspectBellSlotSweep(q, 450, 900).conflictIds.includes('moving-beam-material'));
});

test('the rounded shaft below the deck is rejected', () => {
  const q = mutate(q => { q.keys[2].grip[2] = p.beam.deckWorld + .5; });
  assert.ok(inspectBellSlotSweep(q, 450, 450).conflictIds.includes('deck-material'));
});

test('external volumes, interval order, nonfinite times and positive shaft dimensions are validated', () => {
  for (const [a, b] of [[100, 99], [-1, 100], [0, 901], [NaN, 100], [0, Infinity]]) {
    assert.throws(() => inspectBellSlotSweep(p, a, b));
  }
  assert.throws(() => inspectBellSlotSweep(p, 0, 900, [{ id: 'bad', min: [2, 0, 0], max: [1, 1, 1] }]));
  assert.throws(() => sampleBellSlot(p, NaN));
  assert.throws(() => mutate(q => { q.sheath.axis = '+y'; }));
  assert.throws(() => mutate(q => { q.sheath.radiusWorld = 0; }));
});

test('RED input: a declared +Y bore cannot be silently checked as a +X bore', () => {
  assert.throws(() => mutate(q => { q.bore.axis = '+y'; }), /bore|axis|Invalid/);
});

test('RED input: a receiver with negative physical width must be rejected', () => {
  assert.throws(() => mutate(q => { q.receiver.outerBounds[2] = -1.2; }), /receiver|cheek|bounds|Invalid/);
});

test('notready/outside-floor/outside-anchor/nonneutral begin rejects, then a valid retry can start', () => {
  for (const [overrides, reason] of [
    [{ clockMs: 9299 }, 'entire-assembly-not-clear'], [{ assemblyClear: false }, 'entire-assembly-not-clear'],
    [{ neutralBeam: false }, 'bore-not-neutral'], [{ actor: { layerId: 'ground', position: [...p.playerAnchor] } }, 'outside-pose-anchor'],
    [{ actor: { layerId: 'half', position: [p.playerAnchor[0] + 1.001, p.playerAnchor[1]] } }, 'outside-pose-anchor'],
  ]) {
    const session = createBellSlotInteraction(p), rejected = session.begin(beginArgs(overrides));
    assert.equal(rejected.mode, 'carried'); assert.equal(rejected.reason, reason); assert.equal(rejected.held, true);
    assert.equal(session.begin(beginArgs()).mode, 'inserting');
  }
});

test('begin accepts the exact anchor tolerance boundary and ready time', () => {
  const session = createBellSlotInteraction(p);
  assert.equal(session.begin(beginArgs({ actor: { layerId: 'half', position: [964, 596] } })).mode, 'inserting');
});

for (const key of ['assemblyClear', 'neutralBeam']) {
  test(`RED input: begin must not accept string false as ${key}=true`, () => {
    const session = createBellSlotInteraction(p);
    refusedOrHeld(session, () => session.begin(beginArgs({ [key]: 'false' })));
    assert.equal(session.snapshot().mode, 'carried');
  });
}

test('cancel reverses the same rigid poses, retains hand ownership and permits a later retry', () => {
  const session = started();
  const earlier = session.advance(250, { clockMs: 9550, assemblyClear: true, neutralBeam: true });
  session.advance(250, { clockMs: 9800, assemblyClear: true, neutralBeam: true });
  assert.equal(session.cancel().mode, 'withdrawing');
  const retraced = session.advance(250, { clockMs: 10050, assemblyClear: true, neutralBeam: true });
  assert.deepEqual(retraced.pose, earlier.pose); assert.equal(retraced.held, true); assert.equal(retraced.lockEvents, 0);
  const returned = session.advance(250, { clockMs: 10300, assemblyClear: true, neutralBeam: true });
  assert.equal(returned.mode, 'carried'); assert.deepEqual(returned.pose, sampleBellSlot(p, 0));
  assert.equal(session.begin(beginArgs({ clockMs: 10300 })).mode, 'inserting');
});

test('clearance loss before release reverses rather than committing', () => {
  const session = started(); session.advance(250, { clockMs: 9550, assemblyClear: true, neutralBeam: true });
  const reversed = session.advance(100, { clockMs: 9650, assemblyClear: false, neutralBeam: true });
  assert.equal(reversed.mode, 'withdrawing'); assert.equal(reversed.elapsedMs, 150);
  assert.equal(reversed.held, true); assert.equal(reversed.lockEvents, 0);
  assert.equal(session.advance(150, { clockMs: 9800, assemblyClear: false, neutralBeam: true }).mode, 'carried');
});

test('positive stop still holds for150ms; release commits once and forbids repress/retrigger', () => {
  const session = started();
  for (let n = 1; n <= 3; n++) session.advance(250, { clockMs: 9300 + n * 250, assemblyClear: true, neutralBeam: true });
  const stop = session.snapshot(); assert.equal(stop.elapsedMs, 750); assert.equal(stop.mode, 'inserting'); assert.equal(stop.held, true);
  assert.equal(session.advance(149, { clockMs: 10199, assemblyClear: true, neutralBeam: true }).lockEvents, 0);
  const retained = session.advance(1, { clockMs: 10200, assemblyClear: true, neutralBeam: true });
  assert.equal(retained.mode, 'latched'); assert.equal(retained.held, false); assert.equal(retained.lockEvents, 1);
  assert.equal(session.cancel().mode, 'latched');
  assert.equal(session.begin(beginArgs({ clockMs: 10200 })).mode, 'latched');
  for (const stroke of [0, 2, 4]) {
    const press = session.press(stroke); assert.equal(press.allowedStrokeWorld, 0); assert.equal(press.retriggerAllowed, false);
    assert.equal(press.forceVerified, false);
  }
  assert.equal(session.advance(250, { clockMs: 10450, assemblyClear: true, neutralBeam: true }).lockEvents, 1);
  assert.equal(session.snapshot().productionApproved, false);
});

test('snapshot poses do not alias live state; reset returns the held tool with cleared latch count', () => {
  const session = started(); runToEnd(session);
  const changed = session.snapshot(); changed.pose.grip[0] = 0; changed.pose.bounds.min[0] = 0;
  assert.notEqual(session.snapshot().pose.grip[0], 0);
  assert.notEqual(session.snapshot().pose.bounds.min[0], 0);
  const reset = session.reset(); assert.equal(reset.mode, 'carried'); assert.equal(reset.held, true); assert.equal(reset.lockEvents, 0);
});

test('negative/large/nonfinite deltas and an external-clock rewind do not mutate an engaged state', () => {
  const session = started(); session.advance(100, { clockMs: 9400, assemblyClear: true, neutralBeam: true });
  const before = session.snapshot();
  for (const dt of [-1, 251, NaN, Infinity]) {
    assert.throws(() => session.advance(dt, { clockMs: 9400, assemblyClear: true, neutralBeam: true }));
    assert.deepEqual(session.snapshot(), before);
  }
  assert.throws(() => session.advance(10, { clockMs: 9399, assemblyClear: true, neutralBeam: true }));
  assert.deepEqual(session.snapshot(), before);
});

test('RED external clock: a frozen mechanism clock cannot complete a900ms insertion', () => {
  const session = started();
  for (let n = 0; n < 4; n++) {
    refusedOrHeld(session, () => session.advance(250, { clockMs: 9300, assemblyClear: true, neutralBeam: true }));
  }
});

test('RED external clock: insertion progress cannot exceed positive external time elapsed', () => {
  const session = started();
  try { session.advance(250, { clockMs: 9301, assemblyClear: true, neutralBeam: true }); } catch (error) { assert.ok(error instanceof Error); }
  assert.ok(session.snapshot().elapsedMs <= 1, `only1ms elapsed; got ${session.snapshot().elapsedMs}`);
});

test('RED clearance: omitted advance clearance cannot authorize progress or release', () => {
  const session = started(); refusedOrHeld(session, () => session.advance(250, { clockMs: 9550, neutralBeam: true }));
});

test('RED clearance: string false in advance cannot authorize progress', () => {
  const session = started(); refusedOrHeld(session, () => session.advance(250, { clockMs: 9550, assemblyClear: 'false', neutralBeam: true }));
});

test('RED neutral: loss of beam alignment while inserting must refuse progress or withdraw', () => {
  const session = started(); session.advance(250, { clockMs: 9550, assemblyClear: true, neutralBeam: true });
  refusedOrHeld(session, () => session.advance(250, { clockMs: 9800, assemblyClear: true, neutralBeam: false }));
});

test('RED neutral: a held inserted shaft cannot authorize a full plate stroke through its bore', () => {
  const session = started();
  for (let n = 1; n <= 3; n++) session.advance(250, { clockMs: 9300 + n * 250, assemblyClear: true, neutralBeam: true });
  // At750 the shaft is at the stop but held. A4world plate shift exceeds the
  // 0.4world radial clearance; an authored reject is distinct from force proof.
  const press = session.press(4);
  assert.equal(press.allowedStrokeWorld, 0); assert.equal(press.retriggerAllowed, false);
});

test('a large global clock cannot bypass an early mechanism clip ready threshold', () => {
  const session = createBellSlotInteraction(p);
  const state = session.begin(beginArgs({ clockMs: 60000, mechanismTimeMs: p.readyTimeMs - 1 }));
  assert.equal(state.mode, 'carried'); assert.equal(state.reason, 'entire-assembly-not-clear');
  assert.equal(state.elapsedMs, 0); assert.equal(state.held, true); assert.equal(state.lockEvents, 0);
});

test('a parked13300ms clip allows insertion to finish using advancing global time', () => {
  const session = createBellSlotInteraction(p), globalStart = 60000, parkedClipTime = 13300;
  const begun = session.begin(beginArgs({ clockMs: globalStart, mechanismTimeMs: parkedClipTime }));
  assert.equal(begun.mode, 'inserting'); assert.equal(begun.elapsedMs, 0);
  // The clip stays parked; advance consumes only the independent global clock.
  const retained = runToEnd(session, { clock: globalStart });
  assert.equal(retained.mode, 'latched'); assert.equal(retained.elapsedMs, 900);
  assert.equal(retained.held, false); assert.equal(retained.lockEvents, 1);
  assert.equal(retained.productionApproved, false);
});
