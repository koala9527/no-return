import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { buildInteriorModel } from '../../tools/lib/interior-study.mjs';
import { createChapterRouteStudy } from '../../tools/lib/chapter-route-v2-study.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIR = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = p => fs.readFileSync(ROOT + p);
const raw = read(DIR + 'exterior-route-v1.json');
const original = JSON.parse(raw);
const floor = JSON.parse(read(DIR + 'bell-mechanism-v2.json')).motion.floor;
const FRAME = 1000 / 60;
function load(path, deps = {}) {
  const compiled = ts.transpileModule(read(path).toString(), { fileName: path, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  assert.deepEqual((compiled.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const exports = {};
  new Function('exports', 'require', compiled.outputText)(exports, id => {
    assert.ok(Object.hasOwn(deps, id), `Unexpected import ${id}`); return deps[id];
  });
  return exports;
}
const overlap = load('src/gameplay/collision/overlap.ts');
const { resolveMove } = load('src/gameplay/collision/move-resolver.ts', { './overlap': overlap });
const { PLAYER_CONFIG } = load('src/config/player-config.ts');
let resolverCalls = 0;
const S = original.worldPerImagePixel, HALF = 22 / S;
const model = buildInteriorModel(original.proposal, { baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed,
  resolveMove(box, desired, obstacles) {
    resolverCalls++;
    assert.ok(Math.abs(box.width * S - 44) < 1e-7 && Math.abs(box.height * S - 44) < 1e-7);
    return resolveMove(box, desired, obstacles);
  } });
const modelBefore = JSON.stringify(model.units);
const groundGate = () => ({ id: 'independent-ground-gate', bounds: [610, 1208, 26, 2],
  unlockPoint: [623, 1224], interactionRadius: 30, layerId: 'ground', initialState: 'closed' });
const fixture = (change = () => {}) => {
  const plan = structuredClone(original); plan.dynamicGate = groundGate(); change(plan);
  const before = JSON.stringify(plan);
  const session = createChapterRouteStudy(model, { floor, playerConfig: PLAYER_CONFIG, plan });
  assert.equal(JSON.stringify(plan), before, 'constructor must not rewrite the supplied plan');
  return { session, plan, before };
};
const sameMovement = s => ({ position: s.position, layerId: s.layerId, gateOpen: s.gateOpen,
  extras: s.extraObstacleIds, timeMs: s.timeMs, simulationMs: s.simulationMs,
  surface: s.surfaceWalk, legal: s.legal, visits: s.visits, crossings: s.crossings });
function frame(session, x, y) {
  const before = session.snapshot(), s = session.move({ x, y }, FRAME);
  assert.equal(s.legal, true);
  assert.ok(Math.hypot(s.position.x - before.position.x, s.position.y - before.position.y) * S <= 200 / 60 + 1e-7);
  assert.ok(s.surfaceWalk.totalDistanceWorld <= s.surfaceWalk.totalBudgetWorld + 1e-6);
  return s;
}
function reach(session, point) {
  // Real digital directions from the unchanged southern start. No setters,
  // layer selection, changed spawn, analog endpoint snap or route injection.
  for (const [axis, target] of [['x', point[0]], ['y', point[1]]]) {
    let steps = 0, stalled = 0;
    while (Math.abs(session.snapshot().position[axis] - target) > .3) {
      assert.ok(++steps <= 2200, `Unreachable ${point} (${axis})`);
      const previous = session.snapshot().position[axis], difference = target - previous;
      if (Math.abs(difference) < 1) for (let i = 0; i < 3; i++) frame(session, 0, 0);
      const next = frame(session, axis === 'x' ? Math.sign(difference) : 0, axis === 'y' ? Math.sign(difference) : 0);
      stalled = Math.abs(next.position[axis] - previous) < 1e-8 ? stalled + 1 : 0;
      assert.ok(stalled < 8, `Blocked ${point} at ${JSON.stringify(next.position)}`);
    }
  }
}
function bellGround(session) {
  const entry = original.runtimeItinerary[0].waypoints;
  const toArchive = original.runtimeItinerary[1].waypoints;
  const toBell = original.runtimeItinerary[2].waypoints;
  const junction = p => p[0] === 624 && p[1] === 786;
  for (const p of [...entry, ...toArchive.slice(0, toArchive.findIndex(junction) + 1),
    ...toBell.slice(toBell.findIndex(junction))]) reach(session, p);
  assert.equal(session.snapshot().layerId, 'ground');
}

test('frozen proposal and full44 actual resolver configuration remain bound', () => {
  assert.equal(createHash('sha256').update(raw).digest('hex'), 'c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc');
  assert.equal(PLAYER_CONFIG.baseMoveSpeed, 200); assert.equal(PLAYER_CONFIG.accelFrames, 3);
  const { session } = fixture();
  assert.deepEqual(session.snapshot().position, { x: 623, y: 1224 });
  assert.equal(session.snapshot().campaignFactsWritten, false);
  assert.equal(session.snapshot().productionApproved, false);
  assert.equal(session.snapshot().firstTimePlayers, 0);
});

test('omitted layer/state default to ground/closed; the declared gate actually blocks full44', () => {
  const { session } = fixture(p => { delete p.dynamicGate.layerId; delete p.dynamicGate.initialState;
    p.landmarks = [{ id: 'default-ground', position: [623, 1224], radius: 1 }]; });
  assert.deepEqual(session.snapshot().visits, ['default-ground']);
  assert.deepEqual(session.snapshot().extraObstacleIds.ground, ['independent-ground-gate']);
  const beforeCalls = resolverCalls;
  for (let i = 0; i < 60; i++) frame(session, 0, -1);
  const blocked = session.snapshot();
  assert.ok(blocked.position.y - HALF >= 1210 - 1e-7);
  assert.ok(blocked.position.y < 1224); assert.ok(blocked.blockedSteps > 0);
  assert.ok(resolverCalls > beforeCalls);
  const opened = session.interactGate();
  assert.equal(opened.changed, true); assert.equal(opened.storyKeyAwarded, false);
  for (let i = 0; i < 30; i++) frame(session, 0, -1);
  assert.ok(session.snapshot().position.y + HALF < 1208);
  const reset = session.reset();
  assert.equal(reset.gateOpen, false); assert.deepEqual(reset.position, { x: 623, y: 1224 });
  assert.deepEqual(reset.extraObstacleIds.ground, ['independent-ground-gate']);
});

test('explicit open starts with empty extras, permits passage and reset restores declared open', () => {
  const { session } = fixture(p => p.dynamicGate.initialState = 'open');
  assert.equal(session.snapshot().gateOpen, true);
  assert.ok(Object.values(session.snapshot().extraObstacleIds).every(a => a.length === 0));
  for (let i = 0; i < 35; i++) frame(session, 0, -1);
  assert.ok(session.snapshot().position.y + HALF < 1208, 'opened solid is absent from real collision');
  assert.equal(session.interactGate().changed, true);
  assert.equal(session.snapshot().gateOpen, false);
  const reset = session.reset();
  assert.equal(reset.gateOpen, true); assert.equal(reset.timeMs, 0);
  assert.deepEqual(reset.extraObstacleIds.ground, []);
  assert.deepEqual(reset.position, { x: 623, y: 1224 });
});

test('explicit invalid gate layer/state and landmark layer reject, including null rather than absence', () => {
  const cases = [
    ['gate.layer missing ref', p => p.dynamicGate.layerId = 'absent-layer'],
    ['gate.layer null', p => p.dynamicGate.layerId = null],
    ['gate.layer empty', p => p.dynamicGate.layerId = ''],
    ['gate.state invalid', p => p.dynamicGate.initialState = 'ajar'],
    ['gate.state null', p => p.dynamicGate.initialState = null],
    ['gate.state boolean', p => p.dynamicGate.initialState = true],
    ['landmark.layer missing ref', p => p.landmarks[0].layerId = 'absent-layer'],
    ['landmark.layer null', p => p.landmarks[0].layerId = null],
  ];
  const accepted = [];
  for (const [name, change] of cases) {
    try { fixture(change); accepted.push(name); } catch (e) { assert.ok(e instanceof Error); }
  }
  assert.deepEqual(accepted, [], `invalid explicit values silently accepted: ${accepted}`);
});

test('bad gate geometry, interaction and IDs reject even when initially open', () => {
  const invalid = [
    ['zero width', g => g.bounds[2] = 0], ['negative height', g => g.bounds[3] = -1],
    ['negative origin', g => g.bounds[0] = -1], ['past image', g => g.bounds = [1253, 10, 2, 2]],
    ['nonfinite bounds', g => g.bounds[0] = NaN], ['short bounds', g => g.bounds = [1, 2, 3]],
    ['nonfinite unlock', g => g.unlockPoint[0] = Infinity], ['outside unlock', g => g.unlockPoint[1] = 1255],
    ['negative unlock', g => g.unlockPoint[0] = -1], ['short unlock', g => g.unlockPoint = [1]],
    ['zero radius', g => g.interactionRadius = 0], ['infinite radius', g => g.interactionRadius = Infinity],
    ['empty ID', g => g.id = ''], ['blank ID', g => g.id = '   '],
  ];
  for (const [name, change] of invalid) assert.throws(() => fixture(p => {
    p.dynamicGate.initialState = 'open'; change(p.dynamicGate);
  }), undefined, name);
  for (const id of ['', ' ']) assert.throws(() => fixture(p => p.landmarks[0].id = id));
  assert.throws(() => fixture(p => p.landmarks.push(structuredClone(p.landmarks[0]))));
});

test('closing on the full foot rejects atomically, then succeeds after walking clear', () => {
  const { session } = fixture(p => p.dynamicGate.initialState = 'open');
  reach(session, [623, 1209]);
  const before = session.snapshot();
  assert.ok(before.position.y - HALF < 1210 && before.position.y + HALF > 1208);
  const rejected = session.interactGate();
  assert.equal(rejected.changed, false);
  assert.deepEqual(sameMovement(session.snapshot()), sameMovement(before));
  assert.equal(session.snapshot().events.at(-1).id, 'gate-close-rejected');
  reach(session, [623, 1198]);
  assert.equal(session.interactGate().changed, true);
  const at = session.snapshot().position;
  for (let i = 0; i < 40; i++) frame(session, 0, 1);
  assert.ok(session.snapshot().position.y > at.y);
  assert.ok(session.snapshot().position.y + HALF <= 1208 + 1e-7);
  assert.equal(session.snapshot().gateOpen, false);
});

test('pause freezes movement/clock/gate; resume works and reset clears state for either initial value', () => {
  for (const initialState of ['open', 'closed']) {
    const { session, plan, before } = fixture(p => p.dynamicGate.initialState = initialState);
    frame(session, 0, -1);
    assert.equal(session.interactGate().changed, true);
    session.setPaused(true); const paused = session.snapshot();
    for (let i = 0; i < 8; i++) session.move({ x: 1, y: -1 }, FRAME);
    assert.equal(session.interactGate().changed, false);
    assert.deepEqual(session.snapshot(), paused);
    session.setPaused(false); const resumed = session.snapshot(); frame(session, 0, 1);
    assert.ok(session.snapshot().timeMs > resumed.timeMs);
    const reset = session.reset();
    assert.equal(reset.paused, false); assert.equal(reset.timeMs, 0); assert.equal(reset.simulationMs, 0);
    assert.equal(reset.surfaceWalk.steps, 0); assert.equal(reset.surfaceWalk.totalDistanceWorld, 0);
    assert.equal(reset.gateOpen, initialState === 'open');
    assert.deepEqual(reset.extraObstacleIds.ground, initialState === 'closed' ? ['independent-ground-gate'] : []);
    assert.deepEqual(reset.visits, ['south-start']); assert.deepEqual(reset.crossings, []);
    assert.deepEqual(reset.events.map(e => e.id), ['landmark', 'reset']);
    assert.equal(JSON.stringify(plan), before);
  }
});

test('half-layer gate is absent on ground, operates only on half and blocks there; sameXY visits stay separate', () => {
  const { session } = fixture(p => {
    p.dynamicGate = { id: 'independent-half-gate', bounds: [933, 570, 33, 2],
      unlockPoint: [949, 590], interactionRadius: 25, layerId: 'half', initialState: 'closed' };
    p.landmarks = [{ id: 'sameXY-ground', position: [949, 590], radius: 2, layerId: 'ground' },
      { id: 'sameXY-half', position: [949, 590], radius: 2, layerId: 'half' }];
  });
  assert.deepEqual(session.snapshot().extraObstacleIds.ground, []);
  assert.deepEqual(session.snapshot().extraObstacleIds.half, ['independent-half-gate']);
  bellGround(session);
  for (const p of [[949, 673], [886, 673], [886, 560], [949, 560], [949, 590]]) reach(session, p);
  assert.equal(session.snapshot().layerId, 'ground');
  assert.deepEqual(session.snapshot().visits, ['sameXY-ground']);
  assert.equal(session.interactGate().changed, false, 'sameXY within interaction radius on wrong layer');
  assert.equal(session.snapshot().gateOpen, false);
  reach(session, [949, 560]); // Cross closed half gate's XY while actually underneath it.
  assert.equal(session.snapshot().layerId, 'ground');
  for (const p of [[886, 560], [886, 673], [949, 673], [949, 590]]) reach(session, p);
  assert.equal(session.snapshot().layerId, 'half');
  assert.deepEqual(session.snapshot().visits, ['sameXY-ground', 'sameXY-half']);
  for (let i = 0; i < 55; i++) frame(session, 0, -1);
  assert.ok(session.snapshot().position.y - HALF >= 572 - 1e-7, 'full half foot blocked by own-layer gate');
  assert.ok(session.snapshot().position.y < 590);
  assert.equal(session.interactGate().changed, true);
  reach(session, [949, 560]); assert.equal(session.snapshot().layerId, 'half');
  const reset = session.reset();
  assert.equal(reset.layerId, 'ground'); assert.deepEqual(reset.position, { x: 623, y: 1224 });
  assert.deepEqual(reset.extraObstacleIds.half, ['independent-half-gate']); assert.deepEqual(reset.visits, []);
});

test('invalid frames and snapshot mutation cannot change state or frozen v1 data', () => {
  const { session } = fixture(); const before = session.snapshot();
  for (const [input, dt] of [[{ x: NaN, y: 0 }, FRAME], [{ x: 0, y: Infinity }, FRAME],
    [{ x: 0, y: 1 }, 0], [{ x: 0, y: 1 }, FRAME * 2]]) {
    assert.throws(() => session.move(input, dt)); assert.deepEqual(session.snapshot(), before);
  }
  assert.throws(() => session.setPaused('yes'));
  const leaked = session.snapshot(); leaked.position.x = -100; leaked.visits.push('forged');
  leaked.extraObstacleIds.ground.length = 0; leaked.events[0].position.y = -100;
  assert.deepEqual(session.snapshot(), before);
  assert.equal(JSON.stringify(model.units), modelBefore);
  assert.deepEqual(read(DIR + 'exterior-route-v1.json'), raw);
});
