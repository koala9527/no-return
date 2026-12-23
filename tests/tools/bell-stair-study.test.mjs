import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { buildInteriorModel, createInteriorStudy } from '../../tools/lib/interior-study.mjs';
import { applyBellStairStudy } from '../../tools/lib/bell-stair-study.mjs';

// Independent candidate-only tests. All fixtures and TS compilation stay in
// memory. No production acceptance, browser, image, builder or proposal writes.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE_PATH = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json');
const PLAN_PATH = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json');
const baseBytes = readFileSync(BASE_PATH), planBytes = readFileSync(PLAN_PATH);
const base = JSON.parse(baseBytes), plan = JSON.parse(planBytes);
const candidate = applyBellStairStudy(base, plan);
const SPEED = 200, EPS = 1e-7;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const scaleOf = p => p.worldWidthHypothesis / p.source.width;
const halfOf = p => p.actorHalfSizeWorld / scaleOf(p);
const unitOf = (p, id = 'bell') => p.units.find(u => u.id === id);
const layerOf = (p, id, unitId = 'bell') => unitOf(p, unitId).layers.find(l => l.id === id);
const rect = ([x, y, width, height]) => ({ x, y, width, height });
const boxAt = (p, half) => ({ x: p.x - half, y: p.y - half, width: 2 * half, height: 2 * half });
const close = (actual, expected, label = '') => assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= EPS,
  `${label}: expected ${expected}, got ${actual}`);
const pointClose = (actual, expected, label = '') => {
  close(actual.x, expected.x, `${label} x`); close(actual.y, expected.y, `${label} y`);
};

// Transpile the real movement resolver and its overlap dependency. Do not
// import the existing test suite or reproduce its collision algorithm.
const collisionRoot = resolve(ROOT, 'src/gameplay/collision'), cache = new Map();
function loadCollision(path) {
  path = resolve(path);
  assert.ok(path.startsWith(collisionRoot + sep));
  if (cache.has(path)) return cache.get(path);
  const output = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  assert.deepEqual((output.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const module = { exports: {} };
  cache.set(path, module.exports);
  const localRequire = name => {
    assert.ok(name.startsWith('./'), `Unexpected collision dependency ${name}`);
    return loadCollision(resolve(dirname(path), `${name}.ts`));
  };
  new Function('require', 'module', 'exports', output.outputText)(localRequire, module, module.exports);
  cache.set(path, module.exports);
  return module.exports;
}
const { resolveMove } = loadCollision(resolve(collisionRoot, 'move-resolver.ts'));
assert.equal(typeof resolveMove, 'function');

// Independent full-area oracle: subtract raw floor rectangles from the entire
// foot box, then check raw obstacles. Never read built colliders/voids or call
// legalPosition. Center/corners alone cannot detect enclosed holes.
function subtract(a, b) {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.width, b.x + b.width), y1 = Math.min(a.y + a.height, b.y + b.height);
  if (x1 <= x0 || y1 <= y0) return [a];
  return [
    { x: a.x, y: a.y, width: a.width, height: y0 - a.y },
    { x: a.x, y: y1, width: a.width, height: a.y + a.height - y1 },
    { x: a.x, y: y0, width: x0 - a.x, height: y1 - y0 },
    { x: x1, y: y0, width: a.x + a.width - x1, height: y1 - y0 },
  ].filter(r => r.width > EPS && r.height > EPS);
}
const overlap = (a, b) => a.x < b.x + b.width - EPS && a.x + a.width > b.x + EPS
  && a.y < b.y + b.height - EPS && a.y + a.height > b.y + EPS;
function oracle(p, layerId, position, unitId = 'bell') {
  if (![position.x, position.y].every(Number.isFinite)) return false;
  const box = boxAt(position, halfOf(p)), layer = layerOf(p, layerId, unitId);
  if (box.x < -EPS || box.y < -EPS || box.x + box.width > p.source.width + EPS
    || box.y + box.height > p.source.height + EPS) return false;
  let remaining = [box];
  for (const f of layer.floors) remaining = remaining.flatMap(piece => subtract(piece, rect(f.bounds)));
  return remaining.length === 0 && !layer.obstacles.some(o => overlap(box, rect(o.bounds)));
}
function checked(study, p = candidate) {
  const s = study.snapshot();
  assert.equal(s.legal, true);
  assert.ok(oracle(p, s.layerId, s.position, s.unitId), `Independent full-box oracle: ${JSON.stringify(s)}`);
  assert.ok(Number.isFinite(s.simulationMs) && s.simulationMs >= 0);
  assert.ok(Number.isInteger(s.blockedSteps) && s.blockedSteps >= 0);
  return s;
}
function fixture(p = candidate, resolver = resolveMove, unitId = 'bell') {
  const model = buildInteriorModel(p, { resolveMove: resolver, baseMoveSpeed: SPEED });
  return { model, study: createInteriorStudy(model, unitId) };
}
function spy() {
  const calls = [];
  return { calls, resolve(box, delta, colliders) {
    const allowed = resolveMove(box, delta, colliders);
    calls.push({ box: structuredClone(box), delta: { ...delta }, allowed: { ...allowed } });
    return allowed;
  } };
}
function crossingCheck(p, c) {
  const seam = unitOf(p).walkConnections.find(s => s.id === c.id);
  assert.ok(seam);
  assert.equal(c.fromLayer, seam.fromLayer); assert.equal(c.toLayer, seam.toLayer);
  close(c.seamPosition.y, seam.at); close(c.seamPosition.x, c.toPosition.x);
  assert.ok(seam.direction < 0 ? c.fromPosition.y >= seam.at && c.toPosition.y < seam.at
    : c.fromPosition.y <= seam.at && c.toPosition.y > seam.at, 'Strict directed crossing');
  assert.ok(c.seamPosition.x - halfOf(p) >= seam.span[0] - EPS
    && c.seamPosition.x + halfOf(p) <= seam.span[1] + EPS, 'Full width must fit the opening');
  assert.ok(oracle(p, c.fromLayer, c.fromPosition));
  assert.ok(oracle(p, c.fromLayer, c.seamPosition));
  assert.ok(oracle(p, c.toLayer, c.seamPosition));
  assert.ok(oracle(p, c.toLayer, c.toPosition));
  assert.ok(Math.hypot(c.toPosition.x - c.fromPosition.x, c.toPosition.y - c.fromPosition.y) * scaleOf(p) <= 4 + EPS,
    'Crossing may not teleport more than one real substep');
}
function step(study, p, direction, ms = 20) {
  const before = checked(study, p), after = study.move(direction, ms);
  checked(study, p);
  assert.ok(Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) * scaleOf(p)
    <= SPEED * Math.max(0, Math.min(250, ms)) / 1000 + EPS, 'No XY teleport');
  for (const c of after.crossings.slice(before.crossings.length)) crossingCheck(p, c);
  return after;
}
// One <=4-world-unit step per move means observations cannot hide a jump inside
// a large frame; the separate long-frame test audits every resolver invocation.
function walk(study, target, p = candidate) {
  for (let i = 0; i < 2500; i++) {
    const s = checked(study, p), dx = target.x - s.position.x, dy = target.y - s.position.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= EPS) {
      if (target.layerId) assert.equal(s.layerId, target.layerId);
      return s;
    }
    assert.ok(Math.abs(dx) <= EPS || Math.abs(dy) <= EPS, 'Witness segments must be axis aligned');
    const next = step(study, p, { x: dx, y: dy }, Math.min(20, distance * scaleOf(p) / SPEED * 1000));
    assert.ok(Math.hypot(next.position.x - s.position.x, next.position.y - s.position.y) > EPS,
      `Blocked before ${JSON.stringify(target)} at ${JSON.stringify(next.position)}`);
  }
  assert.fail(`Waypoint iteration bound: ${JSON.stringify(target)}`);
}
function noF(study) {
  const before = study.snapshot();
  for (let i = 0; i < 4; i++) assert.equal(study.interact(), null);
  assert.deepEqual(study.snapshot(), before, 'F must change neither XY, layer nor crossing history');
}
function deepFreeze(value) {
  if (value && typeof value === 'object') { for (const v of Object.values(value)) deepFreeze(v); Object.freeze(value); }
  return value;
}
// Direct-start variants are synthetic model unit fixtures, not a runtime
// teleport/select-layer API. Real candidate routes always enter from ground699.
function startOn(layerId, x, y, p = candidate) {
  p = structuredClone(p);
  const unit = unitOf(p), layer = layerOf(p, layerId);
  layer.start = [x, y]; unit.layers = [layer, ...unit.layers.filter(l => l !== layer)];
  return p;
}
function openFixture(start = [100, 101], initial = 'ground') {
  const p = structuredClone(base);
  p.worldWidthHypothesis = p.source.width; p.actorHalfSizeWorld = 10;
  const layers = ['ground', 'stair', 'half'].map(id => ({ id, label: id,
    floors: [{ id: `${id}-floor`, bounds: [0, 0, 300, 300] }], obstacles: [], thresholds: [],
    start: [100, 101], route: [], notes: [] }));
  p.units = [{ id: 'bell', label: 'Synthetic open seams', viewBounds: [0, 0, 300, 300], layers,
    transitions: [], requiredDynamicProps: [], knownConflicts: [], walkConnections: [
      { id: 'up', fromLayer: 'ground', toLayer: 'stair', axis: 'y', at: 100, direction: -1, span: [60, 140] },
      { id: 'down', fromLayer: 'stair', toLayer: 'ground', axis: 'y', at: 100, direction: 1, span: [60, 140] },
    ] }];
  return startOn(initial, ...start, p);
}

test('composition is deeply immutable, clears F, preserves both old layers and all other units', () => {
  assert.equal(plan.baseProposal.sha256, sha(baseBytes), 'Plan is bound to the actual original proposal bytes');
  const a = deepFreeze(structuredClone(base)), b = deepFreeze(structuredClone(plan));
  const p = applyBellStairStudy(a, b), bell = unitOf(p);
  assert.deepEqual(a, base); assert.deepEqual(b, plan);
  assert.deepEqual(bell.transitions, []);
  assert.deepEqual(bell.walkConnections, plan.walkConnections);
  assert.deepEqual(bell.layers.map(l => l.id), ['ground', 'half', 'stair']);
  assert.deepEqual(bell.layers.find(l => l.id === 'stair').floors, plan.newLayer.floors);
  for (const old of unitOf(base).layers) {
    for (const field of ['floors', 'obstacles', 'thresholds', 'start', 'route']) assert.deepEqual(layerOf(p, old.id)[field], old[field]);
  }
  for (const old of base.units.filter(u => u.id !== 'bell')) assert.deepEqual(unitOf(p, old.id), old);
  for (const document of [base, plan, p]) {
    assert.equal(document.status, 'proposal-not-approved'); assert.equal(document.userReview, 'pending');
    assert.equal(document.artReview, 'pending'); assert.equal(document.productionApproved, false);
  }
  bell.walkConnections[0].span[0] = -100; layerOf(p, 'stair').floors[0].bounds[0] = -100;
  layerOf(p, 'ground').floors[0].bounds[0] = -100;
  assert.deepEqual(a, base); assert.deepEqual(b, plan);
});

for (const [label, mutate] of [
  ['approved status', p => { p.status = 'approved'; }],
  ['user approved', p => { p.userReview = 'approved'; }],
  ['art approved', p => { p.artReview = 'approved'; }],
  ['production approved', p => { p.productionApproved = true; }],
  ['source hash mismatch', p => { p.source.sha256 = 'different'; }],
  ['world scale mismatch', p => { p.worldWidthHypothesis++; }],
  ['actor size mismatch', p => { p.actorHalfSizeWorld++; }],
  ['missing unit', p => { p.unitId = 'absent'; }],
  ['duplicate layer', p => { p.newLayer.id = 'ground'; }],
]) test(`composer rejects ${label} without mutating either argument`, () => {
  const b = structuredClone(base), p = structuredClone(plan); mutate(p);
  const beforeBase = structuredClone(b), beforePlan = structuredClone(p);
  assert.throws(() => applyBellStairStudy(b, p));
  assert.deepEqual(b, beforeBase); assert.deepEqual(p, beforePlan);
});

test('real candidate full ground699 -> stair625 -> half590 -> ground699 route, four continuous crossings', () => {
  const resolver = spy(), { study } = fixture(candidate, resolver.resolve);
  const initial = checked(study);
  for (const target of plan.routeWitness) {
    walk(study, target); noF(study);
    if (target.y === 625) {
      const before = checked(study); step(study, candidate, { x: 0, y: 0 }, 250);
      pointClose(checked(study).position, before.position); assert.equal(checked(study).layerId, 'stair');
    }
  }
  const final = checked(study);
  pointClose(final.position, initial.position); assert.equal(final.layerId, 'ground');
  assert.deepEqual(final.transitionsTaken, ['ground-enter-stair', 'stair-enter-half', 'half-return-stair', 'stair-return-ground']);
  assert.deepEqual(final.crossings.map(c => c.id), final.transitionsTaken);
  assert.equal(final.blockedSteps, 0);
  assert.ok(resolver.calls.length > 400, 'Route must execute real resolver calls');
  for (const c of resolver.calls) {
    close(c.box.width * scaleOf(candidate), 44); close(c.box.height * scaleOf(candidate), 44);
    assert.ok(Math.hypot(c.delta.x, c.delta.y) * scaleOf(candidate) <= 4 + EPS);
    assert.ok(Math.hypot(c.allowed.x, c.allowed.y) * scaleOf(candidate) <= 4 + EPS);
  }
  for (const c of final.crossings) {
    const matching = resolver.calls.find(call => Math.abs(call.box.x + halfOf(candidate) - c.fromPosition.x) < EPS
      && Math.abs(call.box.y + halfOf(candidate) - c.fromPosition.y) < EPS
      && Math.abs(call.allowed.x - (c.toPosition.x - c.fromPosition.x)) < EPS
      && Math.abs(call.allowed.y - (c.toPosition.y - c.fromPosition.y)) < EPS);
    assert.ok(matching, 'Crossing coordinates equal one actual collision-resolved displacement');
  }
});

test('long clamped frames still use <=4-world-unit resolver steps across a seam', () => {
  const resolver = spy(), { study } = fixture(candidate, resolver.resolve);
  walk(study, { x: 949, y: 656 }); resolver.calls.length = 0;
  const before = checked(study); step(study, candidate, { x: 0, y: -1 }, 5000);
  const after = checked(study);
  close(after.simulationMs - before.simulationMs, 250);
  close((before.position.y - after.position.y) * scaleOf(candidate), 50);
  assert.equal(after.layerId, 'stair'); assert.equal(after.crossings.length, 1);
  assert.equal(resolver.calls.length, 13);
  assert.ok(resolver.calls.every(c => Math.hypot(c.delta.x, c.delta.y) * scaleOf(candidate) <= 4 + EPS));
});

test('old two-layer F study and same-XY floor identity remain intact', () => {
  const { study: old } = fixture(base);
  walk(old, { x: 949, y: 652, layerId: 'ground' }, base);
  assert.equal(old.interact(), 'bell-ground-to-half');
  walk(old, { x: 949, y: 560, layerId: 'half' }, base);
  assert.deepEqual(old.snapshot().crossings, []);
  walk(old, { x: 949, y: 602 }, base);
  assert.equal(old.interact(), 'bell-half-to-ground');
  walk(old, { x: 949, y: 699, layerId: 'ground' }, base);
  const { study: below } = fixture(candidate), { study: above } = fixture(candidate);
  for (const target of [{ x: 949, y: 673 }, { x: 880, y: 673 }, { x: 880, y: 560 }, { x: 949, y: 560 }]) walk(below, target);
  walk(above, { x: 949, y: 560, layerId: 'half' });
  pointClose(below.snapshot().position, above.snapshot().position);
  assert.equal(below.snapshot().layerId, 'ground'); assert.deepEqual(below.snapshot().crossings, []);
  noF(below); noF(above);
  walk(below, { x: 949, y: 602, layerId: 'ground' }); noF(below);
  for (let i = 0; i < 20; i++) step(below, candidate, { x: 0, y: 1 });
  assert.equal(below.snapshot().layerId, 'ground'); assert.deepEqual(below.snapshot().crossings, []);
  assert.ok(below.snapshot().position.y <= 611 - halfOf(candidate) + EPS);
});

test('stair middle supports idle, both side refusals, recovery and reversal to ground', () => {
  for (const sign of [-1, 1]) {
    const { study } = fixture(); walk(study, { x: 949, y: 625, layerId: 'stair' });
    const middle = checked(study); noF(study);
    for (let i = 0; i < 10; i++) step(study, candidate, { x: 0, y: 0 }, 250);
    pointClose(checked(study).position, middle.position);
    for (let i = 0; i < 70; i++) step(study, candidate, { x: sign, y: 0 });
    const edge = checked(study);
    assert.equal(edge.layerId, 'stair'); assert.equal(edge.crossings.length, 1);
    assert.ok(edge.position.x >= 933 + halfOf(candidate) - EPS && edge.position.x <= 966 - halfOf(candidate) + EPS);
    assert.ok(edge.blockedSteps > middle.blockedSteps); close(edge.position.y, 625);
    walk(study, { x: 949, y: 625 }); walk(study, { x: 949, y: 699, layerId: 'ground' });
    assert.deepEqual(study.snapshot().transitionsTaken, ['ground-enter-stair', 'stair-return-ground']);
  }
});

for (const [side, start, direction, normal, boundary, sign] of [
  ['west', [926, 560], { x: -1, y: 0 }, 'x', 910, -1],
  ['east', [970, 560], { x: 1, y: 0 }, 'x', 984, 1],
  ['north', [949, 555], { x: 0, y: -1 }, 'y', 540, -1],
  ['south-west shoulder', [926, 590], { x: 0, y: 1 }, 'y', 608, 1],
  ['south-east shoulder', [970, 590], { x: 0, y: 1 }, 'y', 608, 1],
]) test(`half ${side} rail/void blocks full box without dropping into ground`, () => {
  const { study } = fixture(); walk(study, { x: 949, y: 590, layerId: 'half' });
  walk(study, { x: start[0], y: 590 }); walk(study, { x: start[0], y: start[1] });
  for (let i = 0; i < 80; i++) step(study, candidate, direction);
  const state = checked(study);
  assert.equal(state.layerId, 'half'); assert.equal(state.crossings.length, 2); noF(study);
  assert.ok(sign * (state.position[normal] - (boundary - sign * halfOf(candidate))) <= EPS);
  assert.ok(state.blockedSteps > 0);
  step(study, candidate, { x: -direction.x, y: -direction.y });
  assert.ok(sign * (study.snapshot().position[normal] - state.position[normal]) < 0, 'Can recover inward');
});

for (const seam of plan.walkConnections) {
  test(`${seam.id}: exact line, direction, wrong layer, full span and repeat crossings`, () => {
    const d = seam.direction, at = seam.at, half = halfOf(candidate), stride = 2 / scaleOf(candidate);
    const p = startOn(seam.fromLayer, 949, at - d * stride), { study } = fixture(p);
    walk(study, { x: 949, y: at }, p);
    assert.equal(study.snapshot().layerId, seam.fromLayer); assert.equal(study.snapshot().crossings.length, 0);
    for (let i = 0; i < 5; i++) { step(study, p, { x: 0, y: 0 }); noF(study); }
    for (let i = 0; i < 8; i++) {
      step(study, p, { x: 0, y: d }, 10);
      assert.equal(study.snapshot().layerId, seam.toLayer); assert.equal(study.snapshot().crossings.length, 2 * i + 1);
      walk(study, { x: 949, y: at }, p);
      assert.equal(study.snapshot().layerId, seam.toLayer, 'Touching line must not immediately reverse');
      step(study, p, { x: 0, y: -d }, 10);
      assert.equal(study.snapshot().layerId, seam.fromLayer); assert.equal(study.snapshot().crossings.length, 2 * i + 2);
      walk(study, { x: 949, y: at }, p);
    }
    const wrongDirection = startOn(seam.fromLayer, 949, at + d * stride), wrong = fixture(wrongDirection).study;
    step(wrong, wrongDirection, { x: 0, y: -d }, 20);
    assert.equal(wrong.snapshot().layerId, seam.fromLayer); assert.deepEqual(wrong.snapshot().crossings, []);
    for (const x of [seam.span[0] + half, seam.span[1] - half]) {
      const edgeP = startOn(seam.fromLayer, x, at - d * stride), edge = fixture(edgeP).study;
      step(edge, edgeP, { x: 0, y: d }, 20);
      assert.equal(edge.snapshot().layerId, seam.toLayer, 'Exact complete-body edge contact fits span');
    }
    // Add a third layer with identical safe local floor solely to isolate the
    // fromLayer predicate from collision geometry at this real seam coordinate.
    const thirdP = startOn(seam.fromLayer, 949, at - d * stride);
    const third = structuredClone(layerOf(thirdP, seam.fromLayer)); third.id = 'unconnected';
    unitOf(thirdP).layers.unshift(third);
    const outsider = fixture(thirdP).study;
    step(outsider, thirdP, { x: 0, y: d }, 20);
    assert.equal(outsider.snapshot().layerId, 'unconnected'); assert.deepEqual(outsider.snapshot().crossings, []);
  });
}

test('span tests the full body after real X resolution, not just center or pre-step X', () => {
  for (const x of [69.875, 130.125]) {
    const p = openFixture([x, 101]), { study } = fixture(p);
    step(study, p, { x: 0, y: -1 });
    assert.equal(study.snapshot().layerId, 'ground'); assert.deepEqual(study.snapshot().crossings, []);
  }
  for (const [x, dx, expectedLayer] of [[69, 1, 'stair'], [71, -1, 'ground'], [131, -1, 'stair'], [129, 1, 'ground']]) {
    const p = openFixture([x, 101]), { study } = fixture(p);
    step(study, p, { x: dx, y: -1 });
    assert.equal(study.snapshot().layerId, expectedLayer);
  }
  const p = openFixture([69, 101]);
  layerOf(p, 'ground').obstacles.push({ id: 'x-blocker', bounds: [79, 110, 2, 10] });
  // The blocker touches the starting box, cancels only X, and is outside the
  // validated seam envelope y90..110. Y crossing with clipped X cannot fit.
  const { study } = fixture(p); step(study, p, { x: 1, y: -1 });
  close(study.snapshot().position.x, 69); assert.equal(study.snapshot().layerId, 'ground');
});

test('horizontal movement at/near seams never changes layers', () => {
  for (const layerId of ['ground', 'stair', 'half']) for (const y of [99, 100, 101]) {
    const p = openFixture([100, y], layerId), { study } = fixture(p);
    for (let i = 0; i < 4; i++) step(study, p, { x: i % 2 ? -1 : 1, y: 0 });
    assert.equal(study.snapshot().layerId, layerId); assert.deepEqual(study.snapshot().crossings, []);
  }
});

test('four seam spans reject a center inside the opening when either body edge extends outside', () => {
  for (const seam of plan.walkConnections) for (const x of [seam.span[0] + halfOf(candidate) - 0.125,
    seam.span[1] - halfOf(candidate) + 0.125]) {
    const p = openFixture();
    p.worldWidthHypothesis = candidate.worldWidthHypothesis; p.actorHalfSizeWorld = candidate.actorHalfSizeWorld;
    for (const layer of unitOf(p).layers) {
      layer.floors = [{ id: `${layer.id}-open-floor`, bounds: [0, 0, p.source.width, p.source.height] }];
      layer.start = [x, seam.at - seam.direction / scaleOf(p)];
    }
    unitOf(p).walkConnections = structuredClone(plan.walkConnections);
    const arranged = startOn(seam.fromLayer, x, seam.at - seam.direction / scaleOf(p), p);
    const { study } = fixture(arranged);
    step(study, arranged, { x: 0, y: seam.direction });
    assert.equal(study.snapshot().layerId, seam.fromLayer);
    assert.deepEqual(study.snapshot().crossings, [], 'Center-only span test would incorrectly change the layer');
  }
});

const invalidCases = [
  ['missing return pair', u => { u.walkConnections.pop(); }],
  ['reverse direction mismatched', u => { u.walkConnections[1].direction = -1; }],
  ['reverse at mismatched', u => { u.walkConnections[1].at = 101; }],
  ['reverse span mismatched', u => { u.walkConnections[1].span[0]++; }],
  ['zero-width span', u => { u.walkConnections.forEach(s => { s.span = [80, 80]; }); }],
  ['reversed span', u => { u.walkConnections.forEach(s => { s.span = [140, 60]; }); }],
  ['span narrower than body', u => { u.walkConnections.forEach(s => { s.span = [90, 109.875]; }); }],
  ['span exactly body width', u => { u.walkConnections.forEach(s => { s.span = [90, 110]; }); }],
  ['nonfinite span', u => { u.walkConnections[0].span[1] = Infinity; }],
  ['malformed span', u => { u.walkConnections[0].span = [60]; }],
  ['invalid from layer', u => { u.walkConnections[0].fromLayer = 'missing'; }],
  ['invalid target layer', u => { u.walkConnections[0].toLayer = 'missing'; }],
  ['same layer', u => { u.walkConnections[0].toLayer = 'ground'; }],
  ['unsupported axis', u => { u.walkConnections.forEach(s => { s.axis = 'x'; }); }],
  ['zero direction', u => { u.walkConnections[0].direction = 0; }],
  ['invalid direction', u => { u.walkConnections[0].direction = 2; }],
  ['nonfinite seam', u => { u.walkConnections.forEach(s => { s.at = NaN; }); }],
  ['seam outside image', u => { u.walkConnections.forEach(s => { s.at = 0; }); }],
  ['span outside image', u => { u.walkConnections.forEach(s => { s.span = [-1, 140]; }); }],
  ['duplicate connection id', u => { u.walkConnections[1].id = 'up'; }],
  ['overlapping seam apertures', u => { u.walkConnections.push(...u.walkConnections.map(s => ({ ...s, id: `${s.id}-duplicate`, span: [70, 150] }))); }],
  ['mixed F and walking connections', u => { u.transitions.push({ id: 'legacy', fromLayer: 'ground', toLayer: 'stair', from: [90, 90, 20, 20], to: [100, 101] }); }],
  ['unsupported destination seam', u => { u.layers.find(l => l.id === 'stair').floors = [{ id: 'island', bounds: [90, 91, 20, 20] }]; }],
  ['unsupported source seam', u => { u.layers.find(l => l.id === 'ground').floors = [{ id: 'island', bounds: [90, 91, 20, 20] }]; }],
  ['destination interior obstacle missed by seam corners', u => { u.layers.find(l => l.id === 'stair').obstacles.push({ id: 'hole', bounds: [75, 99, 0.125, 0.125] }); }],
  ['invalid unselected layer start', u => { u.layers.find(l => l.id === 'half').start = [1, 1]; }],
  ['duplicate layer', u => { u.layers.push(structuredClone(u.layers[0])); }],
];
for (const [label, mutate] of invalidCases) test(`model rejects ${label}`, () => {
  const p = openFixture(); mutate(unitOf(p)); const before = structuredClone(p);
  assert.throws(() => fixture(p), label); assert.deepEqual(p, before);
});

test('seam validation finds a tiny interior floor gap even when its center and corners are supported', () => {
  const p = openFixture(), layer = layerOf(p, 'stair');
  layer.floors = [
    { id: 'left', bounds: [0, 0, 75, 300] }, { id: 'right', bounds: [75.125, 0, 224.875, 300] },
    { id: 'above', bounds: [75, 0, 0.125, 99] }, { id: 'below', bounds: [75, 99.125, 0.125, 200.875] },
  ];
  assert.ok(oracle(p, 'stair', { x: 100, y: 101 }), 'Start still valid');
  for (const [x, y] of [[60, 90], [140, 90], [60, 110], [140, 110], [100, 100]]) {
    assert.ok(layer.floors.some(f => x >= f.bounds[0] && x <= f.bounds[0] + f.bounds[2]
      && y >= f.bounds[1] && y <= f.bounds[1] + f.bounds[3]));
  }
  assert.throws(() => fixture(p), 'Whole seam envelope must be supported');
});

test('unsupported target endpoint blocks crossing and preserves source identity', () => {
  // Seam envelope is supported, but a large-enough physical step ends beyond
  // the target floor. Use a small actor to exercise this separately from bad
  // seam data; normal candidate uses a much larger 44-world-unit full box.
  const p = openFixture([100, 100.25]); p.actorHalfSizeWorld = 0.5;
  layerOf(p, 'stair').floors = [{ id: 'thin-landing', bounds: [0, 99.5, 300, 2] }];
  layerOf(p, 'stair').start = [100, 100.5];
  const { study } = fixture(p), before = checked(study, p);
  step(study, p, { x: 0, y: -1 });
  pointClose(checked(study, p).position, before.position);
  assert.equal(study.snapshot().layerId, 'ground'); assert.deepEqual(study.snapshot().crossings, []);
});

for (const [label, bad] of [
  ['NaN', () => ({ x: NaN, y: 0 })], ['Infinity', () => ({ x: 0, y: Infinity })],
  ['missing component', () => ({ x: 0 })], ['null result', () => null],
  ['throw', () => { throw new Error('injected resolver failure'); }],
  ['outside current floor', () => ({ x: 2000, y: -4 })],
  ['oversized legal displacement', () => ({ x: 0, y: -20 })],
  ['opposite legal displacement', (_box, delta) => ({ x: delta.x, y: -delta.y })],
]) for (const badCall of [1, 3]) test(`faulty resolver ${label} at substep ${badCall} cannot commit a bad position or crossing`, () => {
    const p = openFixture([100, 109]); let calls = 0, lastGood = { x: 100, y: 109 };
    const resolver = (box, delta, colliders) => {
      const actual = resolveMove(box, delta, colliders); calls++;
      if (calls === badCall) return bad(box, delta, colliders);
      lastGood = { x: box.x + halfOf(p) + actual.x, y: box.y + halfOf(p) + actual.y };
      return actual;
    };
    const { study } = fixture(p, resolver);
    let rejection;
    try { study.move({ x: 0, y: -1 }, 100); } catch (error) { rejection = error; }
    assert.ok(rejection, `Resolver contract violation was committed: ${JSON.stringify(study.snapshot())}`);
    const after = checked(study, p); pointClose(after.position, lastGood);
    assert.equal(after.layerId, 'ground'); assert.deepEqual(after.crossings, []); assert.deepEqual(after.transitionsTaken, []);
    step(study, p, { x: 0, y: 1 });
    assert.ok(study.snapshot().position.y > after.position.y, 'Usable after failed step');
});

test('a resolver failure after a completed crossing preserves the last good layer and history', () => {
  const p = openFixture([100, 109]);
  let study, calls = 0, lastGood;
  const resolver = (box, delta, colliders) => {
    calls++;
    if (calls === 5) {
      lastGood = study.snapshot();
      return { x: NaN, y: delta.y };
    }
    return resolveMove(box, delta, colliders);
  };
  ({ study } = fixture(p, resolver));
  assert.throws(() => study.move({ x: 0, y: -1 }, 100));
  const state = checked(study, p);
  pointClose(state.position, lastGood.position); assert.equal(state.layerId, 'stair');
  assert.equal(state.crossings.length, 1); assert.deepEqual(state.crossings, lastGood.crossings);
  assert.deepEqual(state.transitionsTaken, ['up']);
  walk(study, { x: 100, y: 109, layerId: 'ground' }, p);
  assert.deepEqual(study.snapshot().transitionsTaken, ['up', 'down']);
});

test('crossings and position snapshots are deep copies; reset/selectUnit clear crossing history', () => {
  const { study } = fixture(); walk(study, { x: 949, y: 625 });
  const original = study.snapshot(), leaked = study.snapshot();
  leaked.position.x = -999; leaked.crossings[0].fromPosition.y = -999;
  leaked.crossings[0].seamPosition.y = -999; leaked.crossings[0].toPosition.y = -999;
  leaked.crossings[0].id = 'changed'; leaked.transitionsTaken.push('changed');
  assert.deepEqual(study.snapshot(), original);
  study.reset(); assert.equal(checked(study).layerId, 'ground'); pointClose(study.snapshot().position, { x: 949, y: 699 });
  assert.deepEqual(study.snapshot().crossings, []); assert.deepEqual(study.snapshot().transitionsTaken, []);
  assert.equal(study.snapshot().simulationMs, 0); assert.equal(study.snapshot().blockedSteps, 0);
  walk(study, { x: 949, y: 625 }); study.selectUnit('temple'); checked(study);
  assert.deepEqual(study.snapshot().crossings, []); assert.deepEqual(study.snapshot().transitionsTaken, []);
  study.selectUnit('bell'); pointClose(checked(study).position, { x: 949, y: 699 });
});

test('disk proposal/plan bytes, pending reviews and original two-layer data remain unchanged', () => {
  assert.deepEqual(readFileSync(BASE_PATH), baseBytes); assert.deepEqual(readFileSync(PLAN_PATH), planBytes);
  assert.equal(unitOf(base).layers.length, 2); assert.equal(unitOf(base).transitions.length, 2);
  assert.equal(unitOf(base).walkConnections, undefined);
  assert.equal(base.userReview, 'pending'); assert.equal(base.artReview, 'pending'); assert.equal(base.productionApproved, false);
  assert.equal(plan.userReview, 'pending'); assert.equal(plan.artReview, 'pending'); assert.equal(plan.productionApproved, false);
});
