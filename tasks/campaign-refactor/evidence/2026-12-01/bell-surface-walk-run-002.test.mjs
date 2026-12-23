import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { buildInteriorModel } from '../../tools/lib/interior-study.mjs';
import { applyBellStairStudy } from '../../tools/lib/bell-stair-study.mjs';
import { compileBellMotion } from '../../tools/lib/bell-mechanism-study.mjs';
import { createBellMotionSession } from '../../tools/lib/bell-motion-session.mjs';
import { createBellSurfaceWalk } from '../../tools/lib/bell-surface-walk.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), FRAME = 1000 / 60;
const paths = ['tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json',
  'tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json',
  'tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json'];
const bytes = paths.map(p => readFileSync(resolve(ROOT, p)));
const [base, stairs, plan] = bytes.map(b => JSON.parse(b));
const proposal = applyBellStairStudy(base, stairs), S = proposal.worldWidthHypothesis / proposal.source.width;
const motion = compileBellMotion(plan.motion), close = (a, b, reason = '') =>
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < 1e-7, `${reason}: ${a} != ${b}`);
// Load the actual controller/config/movement and collision TS in memory. The
// acceleration oracle is a real PlayerController with no action input, not a
// reimplementation of approach() or the proposed surface adapter.
const cache = new Map(), src = resolve(ROOT, 'src');
function load(path) {
  assert.ok(path.startsWith(src + sep));
  if (cache.has(path)) return cache.get(path);
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), { fileName: path, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  assert.deepEqual((compiled.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled.outputText)(id => {
    assert.ok(id.startsWith('@/') || id.startsWith('./'));
    return load(id.startsWith('@/') ? resolve(src, `${id.slice(2)}.ts`) : resolve(dirname(path), `${id}.ts`));
  }, module, module.exports);
  cache.set(path, module.exports); return module.exports;
}
const { PLAYER_CONFIG } = load(resolve(src, 'config/player-config.ts'));
const { PlayerController } = load(resolve(src, 'gameplay/player/player-controller.ts'));
const { resolveMove } = load(resolve(src, 'gameplay/collision/move-resolver.ts'));
const up = { x: 0, y: -1 }, down = { x: 0, y: 1 }, still = { x: 0, y: 0 };
function fixture(m = motion, groundStart = null) {
  const p = structuredClone(proposal), calls = [];
  if (groundStart) p.units.find(u => u.id === 'bell').layers[0].start = groundStart;
  const model = buildInteriorModel(p, { baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed, resolveMove(box, delta, obstacles) {
    const allowed = resolveMove(box, delta, obstacles);
    calls.push({ box: { ...box }, desired: { ...delta }, allowed: { ...allowed } }); return allowed;
  } });
  const input = { direction: still, getMoveVector() { return this.direction; }, consumeBufferedAction() { return false; },
    isActionDown() { return false; } };
  const controller = new PlayerController({ input, weapon: { isEmptyHanded: () => true } });
  const walk = createBellSurfaceWalk(model, { floor: m.floor, playerConfig: PLAYER_CONFIG });
  let expectedBudget = 0;
  function step(direction) {
    input.direction = direction; controller.update();
    const before = walk.snapshot(), after = walk.move(direction, FRAME), budget = controller.getSpeed() / 60;
    expectedBudget += budget;
    close(after.surfaceWalk.lastBudgetWorld, budget, 'Actual PlayerController per-frame envelope');
    close(after.surfaceWalk.totalBudgetWorld, expectedBudget);
    close(after.simulationMs, after.surfaceWalk.steps * FRAME, 'Full 60Hz clock despite slope/acceleration');
    assert.ok(after.surfaceWalk.lastDistanceWorld <= budget + 1e-7);
    assert.ok(after.surfaceWalk.totalDistanceWorld <= expectedBudget + 1e-7);
    assert.ok(Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) * S <= budget + 1e-7);
    assert.equal(after.legal, true);
    return { before, after, budget };
  }
  function reach(y, direction) {
    for (let i = 0; i < 600; i++) {
      if (direction.y < 0 ? walk.snapshot().position.y <= y : walk.snapshot().position.y >= y) return walk.snapshot();
      step(direction);
    }
    assert.fail(`Did not reach y${y}`);
  }
  return { walk, model, calls, controller, step, reach };
}

test('flat ordinary walk matches actual controller: three frames, analog, diagonal, release and reversal', () => {
  assert.equal(PLAYER_CONFIG.baseMoveSpeed, 200); assert.equal(PLAYER_CONFIG.accelFrames, 3);
  const f = fixture();
  const sequence = [up, up, up, { x: .3, y: -.4 }, { x: 1, y: -1 }, still, up, down, still, still, still, up];
  const speeds = [];
  for (const direction of sequence) {
    const { before, after } = f.step(direction), velocity = f.controller.getVelocity();
    close((after.position.x - before.position.x) * S, velocity.x / 60);
    close((after.position.y - before.position.y) * S, velocity.y / 60);
    close(after.surfaceWalk.centerHeightWorld, 0); speeds.push(after.surfaceWalk.commandedSpeedWorldPerSecond);
  }
  [200 / 3, 400 / 3, 200].forEach((s, i) => close(speeds[i], s));
  close(speeds[3], 100); close(speeds[4], 200); close(speeds[5], 0); close(speeds[6], 200); close(speeds.at(-1), 200 / 3);
  for (const c of f.calls) { close(c.box.width * S, 44); close(c.box.height * S, 44); }
  // Same XY beneath the landing remains ground; no height-triggered layer jump.
  const under = fixture(motion, [949, 602]);
  under.step(up); under.step(up); const { before, after } = under.step(up);
  assert.equal(after.layerId, 'ground'); close(after.surfaceWalk.centerHeightWorld, 0);
  close((before.position.y - after.position.y) * S, 200 / 60);
});

test('up/down continuous route spends the unfolded ramp distance at both bends and all four seam crossings', () => {
  const f = fixture();
  // Independent analytic coordinate on an unfolded ramp: one straight ramp of
  // length hypot(44 image pixels in world, 240 rise), with flat extensions.
  const rampLength = Math.hypot(44 * S, 240);
  const unfolded = y => y >= 652 ? (y - 652) * S : y <= 608
    ? -rampLength + (y - 608) * S : -(652 - y) / 44 * rampLength;
  const crossedBends = new Set(); let distance = 0;
  function travel(goal, direction) {
    for (let i = 0; i < 600; i++) {
      const s = f.walk.snapshot();
      if (direction.y < 0 ? s.position.y <= goal : s.position.y >= goal) return;
      const { before, after, budget } = f.step(direction);
      const length = Math.abs(unfolded(after.position.y) - unfolded(before.position.y));
      distance += length; close(length, budget, 'Unobstructed exact 3D arc, not endpoint chord');
      close(after.surfaceWalk.totalDistanceWorld, distance);
      for (const y of [652, 608, 602]) if ((before.position.y - y) * (after.position.y - y) < 0) crossedBends.add(`${direction.y}:${y}`);
      const expectedZ = after.layerId === 'ground' ? 0 : after.layerId === 'half' ? 240
        : Math.max(0, Math.min(240, (652 - after.position.y) * 240 / 44));
      close(after.surfaceWalk.centerHeightWorld, expectedZ);
      assert.ok(Math.abs(after.surfaceWalk.centerHeightWorld - before.surfaceWalk.centerHeightWorld) <= budget + 1e-7);
    }
    assert.fail('Route did not finish');
  }
  travel(590, up); assert.equal(f.walk.snapshot().layerId, 'half');
  travel(699, down); const end = f.walk.snapshot(); assert.equal(end.layerId, 'ground');
  assert.equal(crossedBends.size, 6);
  assert.deepEqual(end.crossings.map(c => [c.fromLayer, c.toLayer]), [
    ['ground', 'stair'], ['stair', 'half'], ['half', 'stair'], ['stair', 'ground']]);
  for (const c of end.crossings) {
    close(c.fromPosition.x, c.toPosition.x);
    assert.ok(Math.abs(c.fromPosition.y - c.toPosition.y) * S <= 200 / 60 + 1e-7);
    assert.ok(c.seamPosition.x - 22 / S >= 933 && c.seamPosition.x + 22 / S <= 966);
  }
});

test('diagonal ramp uses 3D Pythagorean speed in both directions without lateral acceleration', () => {
  const f = fixture(); f.reach(625, up);
  for (const direction of [{ x: 1, y: -1 }, { x: -1, y: 1 }]) for (let i = 0; i < 12; i++) {
    const { before, after, budget } = f.step(direction);
    assert.equal(after.layerId, 'stair');
    const dx = (after.position.x - before.position.x) * S, dyImage = after.position.y - before.position.y;
    const distance = Math.hypot(dx, dyImage * S, dyImage * 240 / 44);
    close(distance, budget); close(after.surfaceWalk.lastDistanceWorld, distance);
    close(Math.abs(dx), Math.abs(dyImage * S));
    assert.ok(Math.hypot(dx, dyImage * S) < budget, 'Slope reduces projected XY distance');
  }
});

test('real resolver keeps full foot in stair during left/right wall slides without refund or layer jump', () => {
  const f = fixture(); f.reach(625, up); let slides = 0, distance = f.walk.snapshot().surfaceWalk.totalDistanceWorld;
  for (const [direction, count] of [[{ x: 1, y: -.2 }, 45], [{ x: -1, y: .2 }, 90]]) {
    for (let i = 0; i < count; i++) {
      const { before, after, budget } = f.step(direction);
      assert.equal(after.layerId, 'stair');
      assert.ok(after.position.x - 22 / S >= 933 && after.position.x + 22 / S <= 966);
      const dx = (after.position.x - before.position.x) * S, dy = after.position.y - before.position.y;
      const actual = Math.hypot(dx, dy * S, dy * 240 / 44); distance += actual;
      close(after.surfaceWalk.lastDistanceWorld, actual); close(after.surfaceWalk.totalDistanceWorld, distance);
      if (dx === 0 && dy !== 0) { slides++; assert.ok(actual < budget); }
    }
  }
  assert.ok(slides > 30, 'Actual X blocked / Y free wall slides observed on both sides');
  for (const c of f.calls) { close(c.box.width * S, 44); close(c.box.height * S, 44); }
});

test('unchanged session consumes port at60Hz; pause makes no move calls and reset clears ramp state', () => {
  const f = fixture(); let moveCalls = 0;
  const port = { snapshot: f.walk.snapshot, reset: f.walk.reset, move(...args) { moveCalls++; return f.walk.move(...args); } };
  const session = createBellMotionSession(port, motion);
  session.startMotion(); session.advance(up, 100); assert.equal(moveCalls, 6);
  session.setPaused(true); const paused = session.snapshot();
  session.advance(up, 250); assert.equal(moveCalls, 6); assert.deepEqual(session.snapshot(), paused);
  session.setPaused(false); session.advance(up, FRAME); assert.equal(moveCalls, 7);
  close(session.snapshot().surfaceWalk.commandedSpeedWorldPerSecond, 200);
  const beforeReplay = f.walk.snapshot(); session.startMotion(); assert.deepEqual(f.walk.snapshot(), beforeReplay);
  session.reset(); assert.equal(f.walk.snapshot().surfaceWalk.steps, 0); close(f.walk.snapshot().surfaceWalk.totalDistanceWorld, 0);
  assert.deepEqual(f.walk.snapshot().position, { x: 949, y: 699 }); assert.equal(f.walk.snapshot().layerId, 'ground');
  session.advance(up, FRAME); close(f.walk.snapshot().surfaceWalk.commandedSpeedWorldPerSecond, 200 / 3);
});

test('compiled ramp parameters are consumed; supplied248 support patch is explicitly outside original-ramp model', () => {
  const input = structuredClone(plan.motion);
  input.floor = { ...input.floor, groundHeightWorld: 12, halfHeightWorld: 108, rampTopY: 610,
    supportPatches: [{ layerId: 'half', bounds: [940, 580, 20, 20], topHeightWorld: 248 }] };
  const m = compileBellMotion(input), f = fixture(m); f.reach(625, up);
  const { before, after, budget } = f.step(up);
  const dy = before.position.y - after.position.y;
  close(Math.hypot(dy * S, dy * 96 / 42), budget);
  close(after.surfaceWalk.centerHeightWorld, 12 + (652 - after.position.y) * 96 / 42);
  const landed = f.reach(590, up); close(landed.surfaceWalk.centerHeightWorld, 108);
  assert.equal(landed.surfaceWalk.supportPatchesApplied, false); assert.equal(landed.surfaceWalk.dynamicFootBeamSupported, false);
  assert.equal(m.floor.supportPatches[0].topHeightWorld, 248);
  assert.equal(landed.surfaceWalk.productionApproved, false);
});

test('invalid timing/config/floor fails, snapshots are isolated, reset is deterministic and sources stay immutable', () => {
  const f = fixture(), units = structuredClone(f.model.units), configBefore = structuredClone(PLAYER_CONFIG);
  f.step(up); const original = f.walk.snapshot(), copy = f.walk.snapshot();
  copy.position.x = -1; copy.surfaceWalk.lastPath[0].z = 999; copy.surfaceWalk.lastPath.push({});
  assert.deepEqual(f.walk.snapshot(), original);
  for (const [direction, dt] of [[null, FRAME], [{ x: NaN, y: 0 }, FRAME], [up, 0], [up, 100], [up, Infinity], [up, -1]]) {
    assert.throws(() => f.walk.move(direction, dt)); assert.deepEqual(f.walk.snapshot(), original);
  }
  for (const floor of [null, { ...motion.floor, rampTopY: 652 }, { ...motion.floor, rampTopY: NaN }, { ...motion.floor, stairTopY: 603 }]) {
    assert.throws(() => createBellSurfaceWalk(f.model, { floor, playerConfig: PLAYER_CONFIG }));
  }
  assert.throws(() => createBellSurfaceWalk(f.model, { floor: motion.floor }));
  assert.throws(() => createBellSurfaceWalk({ ...f.model, half: 20 / S }, { floor: motion.floor, playerConfig: PLAYER_CONFIG }));
  f.walk.reset(); const first = f.walk.move(up, FRAME); f.walk.reset(); assert.deepEqual(f.walk.move(up, FRAME), first);
  assert.deepEqual(f.model.units, units); assert.equal(f.model.baseMoveSpeed, PLAYER_CONFIG.baseMoveSpeed);
  assert.deepEqual(PLAYER_CONFIG, configBefore);
  paths.forEach((p, i) => assert.deepEqual(readFileSync(resolve(ROOT, p)), bytes[i]));
});

test('extra half-layer sheath blocks real walking, removal reopens it, and reset clears extras only', () => {
  const f = fixture(), originalUnits = structuredClone(f.model.units); f.reach(590, up);
  const entries = [{ id: 'latched-sheath', bounds: [940, 575, 20, 2] }];
  const installed = f.walk.setExtraObstacles('half', entries);
  assert.deepEqual(installed.extraObstacleIds, { ground: [], half: ['latched-sheath'], stair: [] });
  entries[0].bounds[1] = 500; entries[0].id = 'mutated'; installed.extraObstacleIds.half[0] = 'mutated';
  for (let i = 0; i < 30; i++) f.step(up);
  const stopped = f.walk.snapshot();
  assert.equal(stopped.layerId, 'half'); assert.equal(stopped.legal, true);
  assert.ok(stopped.position.y - 22 / S >= 577, 'Full44 foot cannot overlap retained sheath');
  assert.ok(stopped.position.y < 583, 'Actually approached the inserted blocker');
  const { after: blocked } = f.step(up); assert.deepEqual(blocked.position, stopped.position);
  assert.equal(blocked.surfaceWalk.lastDistanceWorld, 0);
  assert.deepEqual(blocked.extraObstacleIds.half, ['latched-sheath']);
  f.walk.setExtraObstacles('half', []);
  for (let i = 0; i < 20; i++) f.step(up);
  assert.ok(f.walk.snapshot().position.y < 575, 'Removing the sheath actually opens the route');
  f.walk.setExtraObstacles('half', [{ id: 'latched-sheath', bounds: [940, 575, 20, 2] }]);
  f.walk.setExtraObstacles('ground', [{ id: 'ground-test', bounds: [940, 650, 10, 2] }]);
  const reset = f.walk.reset();
  assert.deepEqual(reset.extraObstacleIds, { ground: [], half: [], stair: [] });
  assert.equal(reset.layerId, 'ground'); assert.deepEqual(reset.position, { x: 949, y: 699 });
  assert.deepEqual(f.model.units, originalUnits, 'Private extras never rewrite original colliders');
  // The existing entrance floor edge still blocks after clearing dynamic extras.
  for (let i = 0; i < 60; i++) f.walk.move({ x: 1, y: 0 }, FRAME);
  const edge = f.walk.snapshot(); assert.equal(edge.legal, true); assert.ok(edge.position.x + 22 / S <= 977);
  assert.deepEqual(f.walk.move({ x: 1, y: 0 }, FRAME).position, edge.position);
});

test('extra updates reject invalid/duplicate/outside/crushing batches atomically; other-floor XY stays distinct', () => {
  const f = fixture(); f.reach(590, up);
  const s = f.walk.snapshot(), touching = [s.position.x - 1, s.position.y - 1, 2, 2];
  // Same XY on ground is a different physical layer and does not crush half.
  f.walk.setExtraObstacles('ground', [{ id: 'underneath', bounds: touching }]);
  f.walk.setExtraObstacles('half', [{ id: 'kept-sheath', bounds: [940, 575, 20, 2] }]);
  const good = { id: 'would-be-new', bounds: [940, 570, 20, 2] };
  const invalid = [
    ['missing', []], ['half', null], ['half', [null]], ['half', [{ ...good, id: '' }]],
    ['half', [good, good]], ['half', [{ ...good, id: 'underneath' }]],
    ['half', [{ ...good, id: 'bell-half-north-edge-rail' }]],
    ...[[940, 570, 0, 2], [-1, 570, 20, 2], [1250, 570, 20, 2], [940, 570, 20, Infinity],
      [940, NaN, 20, 2], [940, 570, 20], touching].map(bounds => ['half', [good, { id: 'bad', bounds }]]),
  ];
  for (const [layer, entries] of invalid) {
    const before = f.walk.snapshot();
    assert.throws(() => f.walk.setExtraObstacles(layer, entries));
    assert.deepEqual(f.walk.snapshot(), before, 'Failure preserves all IDs, position, speed, time and history');
  }
  for (let i = 0; i < 30; i++) f.step(up);
  const blocked = f.walk.snapshot(); assert.ok(blocked.position.y - 22 / S >= 577);
  assert.deepEqual(f.step(up).after.position, blocked.position, 'Rejected replacement did not remove old collision');
  assert.deepEqual(blocked.extraObstacleIds.half, ['kept-sheath']);
});
