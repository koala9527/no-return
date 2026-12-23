import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { buildInteriorModel, createInteriorStudy, floorComplement, legalPosition } from '../../tools/lib/interior-study.mjs';

// Independent unit/geometry checks, not M01/M04 or production approval.
// Fixtures, transpilation and the geometry oracle stay in memory. No package or
// proposal writes. The runner records literal output in the task evidence folder.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PROPOSAL_PATH = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json');
const proposalBytes = readFileSync(PROPOSAL_PATH);
const proposal = JSON.parse(proposalBytes);
const BASE_SPEED = 200;
const EPS = 1e-7;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const initialProposalHash = sha(proposalBytes);

// Load the existing collision implementation, including its actual overlap.ts,
// rather than rewriting resolveMove or substituting a fake successful resolver.
const collisionRoot = resolve(ROOT, 'src/gameplay/collision');
const collisionCache = new Map();
function loadCollisionTs(path) {
  path = resolve(path);
  assert.ok(path.startsWith(collisionRoot + sep), 'Only local collision modules may be transpiled');
  if (collisionCache.has(path)) return collisionCache.get(path);
  const source = readFileSync(path, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  assert.deepEqual((result.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const module = { exports: {} };
  collisionCache.set(path, module.exports);
  const localRequire = specifier => {
    assert.ok(specifier.startsWith('./'), `Unexpected collision dependency: ${specifier}`);
    return loadCollisionTs(resolve(dirname(path), specifier + '.ts'));
  };
  new Function('require', 'module', 'exports', result.outputText)(localRequire, module, module.exports);
  collisionCache.set(path, module.exports);
  return module.exports;
}
const { resolveMove } = loadCollisionTs(resolve(collisionRoot, 'move-resolver.ts'));
assert.equal(typeof resolveMove, 'function');

const close = (actual, expected, message = '') => assert.ok(
  Number.isFinite(actual) && Math.abs(actual - expected) <= EPS,
  `${message}: expected ${expected}, got ${actual}`,
);
const pointClose = (actual, expected, label = '') => {
  close(actual.x, expected.x, `${label} x`);
  close(actual.y, expected.y, `${label} y`);
};
const rect = bounds => ({ x: bounds[0], y: bounds[1], width: bounds[2], height: bounds[3] });
const boxAt = (position, half) => ({ x: position.x - half, y: position.y - half, width: half * 2, height: half * 2 });
const positiveOverlap = (a, b) => a.x < b.x + b.width - EPS && a.x + a.width > b.x + EPS
  && a.y < b.y + b.height - EPS && a.y + a.height > b.y + EPS;

// Independent full-area oracle: subtract each floor rectangle from the foot box.
// Any positive-area residue is unsupported, including an interior hole that all
// four corners miss. It does not read model colliders or library legality helpers.
function subtractRect(a, b) {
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
function oracleLegal(layer, position, half) {
  if (![position.x, position.y, half].every(Number.isFinite) || half <= 0) return false;
  const box = boxAt(position, half);
  let uncovered = [box];
  for (const floor of layer.floors) uncovered = uncovered.flatMap(piece => subtractRect(piece, rect(floor.bounds)));
  return uncovered.length === 0 && !layer.obstacles.some(obstacle => positiveOverlap(box, rect(obstacle.bounds)));
}
const rawUnit = (p, id) => {
  const value = p.units.find(unit => unit.id === id);
  assert.ok(value, `Unknown fixture unit ${id}`);
  return value;
};
const rawLayer = (p, unitId, layerId) => {
  const value = rawUnit(p, unitId).layers.find(layer => layer.id === layerId);
  assert.ok(value, `Unknown fixture layer ${unitId}/${layerId}`);
  return value;
};
function assertLegalSnapshot(study, p, label = '') {
  const snapshot = study.snapshot();
  assert.equal(snapshot.legal, true, `${label}: library reports an illegal position`);
  assert.ok(oracleLegal(rawLayer(p, snapshot.unitId, snapshot.layerId), snapshot.position,
    p.actorHalfSizeWorld / (p.worldWidthHypothesis / p.source.width)), `${label}: full foot AABB failed independent floor/obstacle oracle`);
  assert.ok(Number.isFinite(snapshot.simulationMs) && snapshot.simulationMs >= 0);
  assert.ok(Number.isInteger(snapshot.blockedSteps) && snapshot.blockedSteps >= 0);
  return snapshot;
}
function modelFor(p = proposal, resolver = resolveMove) {
  return buildInteriorModel(structuredClone(p), { resolveMove: resolver, baseMoveSpeed: BASE_SPEED });
}
function studyFor(p = proposal, unitId = p.units[0].id, resolver = resolveMove) {
  const model = modelFor(p, resolver);
  return { model, study: createInteriorStudy(model, unitId) };
}

const floor = (id, bounds) => ({ id, bounds });
const obstacle = (id, bounds, kind = 'wall-foot') => ({ id, kind, bounds, basis: 'new-design', note: 'Synthetic independent test geometry.' });
const threshold = (id, bounds) => ({ id, bounds, meaning: 'walkable-low-threshold-proposal', note: 'Synthetic low sill; does not erase walls or columns.' });
function syntheticProposal({ floors = [floor('floor', [0, 0, 300, 300])], obstacles = [], thresholds = [],
  start = [80, 80], half = 22, worldWidth = 1254 } = {}) {
  return {
    ...structuredClone(proposal), worldWidthHypothesis: worldWidth, actorHalfSizeWorld: half,
    units: [{ id: 'fixture', label: 'Synthetic local geometry, never approval', viewBounds: [0, 0, 300, 300],
      layers: [{ id: 'ground', label: 'Synthetic ground', floors, obstacles, thresholds, start,
        route: [{ x: start[0], y: start[1] }], notes: ['No generated map or production geometry.'] }],
      transitions: [], requiredDynamicProps: [], knownConflicts: [] }],
  };
}
function spyResolver() {
  const calls = [];
  return { calls, resolve(box, delta, colliders) {
    calls.push({ box: structuredClone(box), delta: { ...delta }, colliders: structuredClone(colliders) });
    return resolveMove(box, delta, colliders);
  } };
}
function walkTo(study, p, target, label) {
  const expectedLayer = study.snapshot().layerId;
  const scale = p.worldWidthHypothesis / p.source.width;
  for (let iteration = 0; iteration < 400; iteration++) {
    const before = assertLegalSnapshot(study, p, label);
    const dx = target.x - before.position.x, dy = target.y - before.position.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= EPS) return;
    assert.ok(Math.abs(dx) <= EPS || Math.abs(dy) <= EPS, `${label}: witness must be axis aligned`);
    study.move({ x: dx, y: dy }, Math.min(200, distance * scale / BASE_SPEED * 1000));
    const after = assertLegalSnapshot(study, p, label);
    assert.equal(after.layerId, expectedLayer, `${label}: movement must not switch layers`);
    assert.ok(Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) > EPS,
      `${label}: blocked before witness target ${JSON.stringify(target)}`);
  }
  assert.fail(`${label}: did not reach waypoint in bounded steps`);
}
function runLayerRoute(study, p, layer) {
  const initial = assertLegalSnapshot(study, p, layer.id);
  assert.equal(initial.layerId, layer.id);
  pointClose(initial.position, { x: layer.start[0], y: layer.start[1] }, 'route starts at layer start');
  assert.deepEqual(layer.route[0], layer.route.at(-1), 'Witness must include the complete return');
  for (let i = 1; i < layer.route.length; i++) walkTo(study, p, layer.route[i], `${initial.unitId}/${layer.id} segment ${i}`);
  const final = assertLegalSnapshot(study, p, 'route returned');
  pointClose(final.position, initial.position, 'closed route');
  assert.equal(final.blockedSteps, initial.blockedSteps, 'Clear witness must not require collision clipping');
  assert.ok(final.simulationMs > initial.simulationMs, 'Route must actually execute movement');
}
function assertRejectedOnEntry(p, id = p.units[0].id) {
  // Validation may reject during model construction or when entering the unit;
  // neither silently relocating nor returning an illegal live study is accepted.
  assert.throws(() => createInteriorStudy(modelFor(p), id), 'Illegal initial foot box must be rejected');
}

test('real collision modules retain strict touching and axis-separated sliding', () => {
  const box = { x: 28, y: 28, width: 44, height: 44 };
  const wall = { x: 72, y: 0, width: 2, height: 200 };
  assert.deepEqual(resolveMove(box, { x: 0, y: 1 }, [wall]), { x: 0, y: 1 });
  assert.deepEqual(resolveMove(box, { x: 1, y: 1 }, [wall]), { x: 0, y: 1 });
});

test('model scales only world quantities and preserves raw geometry plus image-unit AABB colliders', () => {
  const input = structuredClone(proposal), untouched = structuredClone(input);
  const model = buildInteriorModel(input, { resolveMove, baseMoveSpeed: BASE_SPEED });
  close(model.scale, 6144 / 1254, 'scale');
  close(model.half, 22 * 1254 / 6144, 'half in image pixels');
  assert.deepEqual(input, untouched, 'Builder must not rewrite the proposal');
  assert.deepEqual(model.units.map(u => u.id), ['gate-south', 'gate-north', 'archive', 'bell', 'temple']);
  for (const unit of proposal.units) {
    const built = model.units.find(u => u.id === unit.id);
    for (const key of ['viewBounds', 'transitions', 'requiredDynamicProps', 'knownConflicts']) assert.deepEqual(built[key], unit[key]);
    for (const layer of unit.layers) {
      const actual = built.layers.find(l => l.id === layer.id);
      for (const key of Object.keys(layer)) assert.deepEqual(actual[key], layer[key], `${unit.id}/${layer.id}/${key}`);
      assert.ok(Array.isArray(actual.colliders));
      for (const collider of actual.colliders) assert.ok([collider.x, collider.y, collider.width, collider.height].every(Number.isFinite));
      for (const obstacle of layer.obstacles) assert.ok(actual.colliders.some(c =>
        ['x', 'y', 'width', 'height'].every(key => Math.abs(c[key] - rect(obstacle.bounds)[key]) <= EPS)),
      `${unit.id}/${layer.id}: retain raw obstacle ${obstacle.id} in image units`);
    }
  }
});

test('200 world/s, normalized direction, 250ms clamp and <=4-world-pixel real resolver substeps', () => {
  const p = syntheticProposal({ worldWidth: 6144 }), spy = spyResolver();
  const { study } = studyFor(p, 'fixture', spy.resolve);
  const before = study.snapshot(), scale = 6144 / 1254;
  study.move({ x: 3, y: 4 }, 1000);
  const after = assertLegalSnapshot(study, p);
  pointClose(after.position, { x: 80 + 30 / scale, y: 80 + 40 / scale }, '50-world-pixel normalized diagonal');
  close(after.simulationMs - before.simulationMs, 250, 'long dt clamp');
  assert.ok(spy.calls.length >= 13, '50 world pixels require at least 13 <=4 steps');
  for (const call of spy.calls) {
    assert.ok(Math.hypot(call.delta.x, call.delta.y) * scale <= 4 + EPS, 'No oversized resolver step');
    close(call.box.width, 44 / scale, 'image-unit foot box width');
    close(call.box.height, 44 / scale, 'image-unit foot box height');
  }
  assert.equal(after.blockedSteps, 0);
});

test('zero input does not drift and negative/zero dt cannot rewind or move the actor', () => {
  const p = syntheticProposal(), { study } = studyFor(p);
  study.move({ x: 0, y: 0 }, 100);
  const before = study.snapshot();
  pointClose(before.position, { x: 80, y: 80 });
  for (const dt of [0, -50]) {
    study.move({ x: 1, y: 0 }, dt);
    pointClose(study.snapshot().position, before.position);
    close(study.snapshot().simulationMs, before.simulationMs, 'invalid elapsed time is ignored');
  }
});

test('full actor box may span a shared floor seam: single-floor containment is not required', () => {
  const p = syntheticProposal({ floors: [floor('left', [0, 0, 100, 150]), floor('right', [100, 0, 100, 150])], start: [100, 75] });
  const { study } = studyFor(p);
  assertLegalSnapshot(study, p);
  study.move({ x: 1, y: 0 }, 250);
  pointClose(assertLegalSnapshot(study, p).position, { x: 150, y: 75 });
  study.move({ x: -1, y: 0 }, 250);
  pointClose(assertLegalSnapshot(study, p).position, { x: 100, y: 75 });
  assert.equal(study.snapshot().blockedSteps, 0);
});

test('a fractional slit between floors is a blocking complement, not a walkable seam', () => {
  const p = syntheticProposal({ floors: [floor('left', [0, 0, 100, 150]), floor('right', [100.125, 0, 100, 150])], start: [77, 75] });
  const { study } = studyFor(p);
  for (let i = 0; i < 4; i++) {
    study.move({ x: 1, y: 0 }, 250);
    const state = assertLegalSnapshot(study, p);
    assert.ok(state.position.x <= 78 + EPS, 'Complete box cannot cross 0.125px nonfloor slit');
  }
  assert.ok(study.snapshot().blockedSteps > 0);
});

const holeFloors = () => [floor('left', [0, 0, 100, 200]), floor('right', [108, 0, 92, 200]),
  floor('top-bridge', [100, 0, 8, 70]), floor('bottom-bridge', [100, 78, 8, 122])];
test('reject a spawn whose center and four corners are floor but whose body encloses an internal hole', () => {
  const p = syntheticProposal({ floors: holeFloors(), start: [96, 68] });
  const layer = p.units[0].layers[0];
  for (const [x, y] of [[96, 68], [74, 46], [118, 46], [74, 90], [118, 90]]) {
    assert.ok(layer.floors.some(f => x >= f.bounds[0] && x <= f.bounds[0] + f.bounds[2]
      && y >= f.bounds[1] && y <= f.bounds[1] + f.bounds[3]), 'Counterexample center/corner is floor');
  }
  assert.equal(oracleLegal(layer, { x: 96, y: 68 }, 22), false);
  assertRejectedOnEntry(p);
});

test('movement blocks an interior floor hole even while the center remains on a floor strip', () => {
  const p = syntheticProposal({ floors: holeFloors(), start: [77, 68] });
  const { study } = studyFor(p);
  study.move({ x: 1, y: 0 }, 250);
  const state = assertLegalSnapshot(study, p);
  assert.ok(state.position.x <= 78 + EPS, 'Footprint must stop before internal hole starts at x100');
  assert.ok(state.blockedSteps > 0);
});

test('thin explicit wall cannot be tunneled through by a clamped long frame', () => {
  const wall = obstacle('thin-wall', [100, 0, 0.125, 200]);
  const p = syntheticProposal({ start: [77, 80], obstacles: [wall] }), spy = spyResolver();
  const { study } = studyFor(p, 'fixture', spy.resolve);
  // Without subdivision a 50px displacement leaves the entire 44px body beyond
  // this wall; the endpoint-only resolver alone would allow that bad jump.
  assert.deepEqual(resolveMove(boxAt({ x: 77, y: 80 }, 22), { x: 50, y: 0 }, [rect(wall.bounds)]), { x: 50, y: 0 });
  for (let i = 0; i < 5; i++) {
    study.move({ x: 1, y: 0 }, 5000);
    assert.ok(assertLegalSnapshot(study, p).position.x <= 78 + EPS);
  }
  assert.ok(spy.calls.length >= 65);
  assert.ok(spy.calls.every(c => Math.hypot(c.delta.x, c.delta.y) <= 4 + EPS));
  assert.ok(study.snapshot().blockedSteps > 0);
  close(study.snapshot().simulationMs, 1250);
});

test('diagonal input slides along an explicit wall instead of cancelling both axes', () => {
  const p = syntheticProposal({ start: [78, 80], obstacles: [obstacle('wall', [100, 0, 2, 200])] });
  const { study } = studyFor(p);
  study.move({ x: 1, y: 1 }, 100);
  const state = assertLegalSnapshot(study, p);
  pointClose(state.position, { x: 78, y: 80 + 20 / Math.sqrt(2) });
  assert.ok(state.blockedSteps > 0);
});

test('diagonal input also slides along the nonfloor complement boundary', () => {
  const p = syntheticProposal({ floors: [floor('narrow', [0, 0, 100, 200])], start: [78, 80] });
  const { study } = studyFor(p);
  study.move({ x: 1, y: 1 }, 100);
  const state = assertLegalSnapshot(study, p);
  close(state.position.x, 78);
  assert.ok(state.position.y > 80 + EPS, 'Tangential motion must survive a floor-edge collision');
  assert.ok(state.position.y <= 80 + 20 / Math.sqrt(2) + EPS);
  assert.ok(state.blockedSteps > 0);
});

test('low threshold traverses existing floor but cannot add floor over a gap', () => {
  const open = syntheticProposal({ start: [80, 80], thresholds: [threshold('low', [98, 0, 4, 200])] });
  const a = studyFor(open).study;
  a.move({ x: 1, y: 0 }, 250);
  pointClose(assertLegalSnapshot(a, open).position, { x: 130, y: 80 });
  const gap = syntheticProposal({ start: [76, 80], floors: [floor('left', [0, 0, 98, 200]), floor('right', [102, 0, 100, 200])],
    thresholds: [threshold('not-a-bridge', [98, 0, 4, 200])] });
  const b = studyFor(gap).study;
  b.move({ x: 1, y: 0 }, 250);
  assert.ok(assertLegalSnapshot(b, gap).position.x <= 76 + EPS, 'Low sill metadata must not create missing floor');
});

test('low threshold cannot erase a column or wall occupying the same area', () => {
  for (const kind of ['column-base', 'wall-foot']) {
    const p = syntheticProposal({ start: [78, 80], obstacles: [obstacle(kind, [100, 40, 10, 80], kind)],
      thresholds: [threshold('overlapping-low-sill', [95, 30, 30, 100])] });
    const { study } = studyFor(p);
    study.move({ x: 1, y: 0 }, 250);
    assert.ok(assertLegalSnapshot(study, p).position.x <= 78 + EPS, `${kind} was removed by threshold`);
    assert.ok(study.snapshot().blockedSteps > 0);
  }
});

test('reject a spawn that overlaps an obstacle or only partly fits the floor', () => {
  assertRejectedOnEntry(syntheticProposal({ start: [80, 80], obstacles: [obstacle('pillar', [95, 75, 4, 4], 'column-base')] }));
  assertRejectedOnEntry(syntheticProposal({ start: [10, 80] }));
  assertRejectedOnEntry(syntheticProposal({ start: [200, 200], floors: [floor('small', [0, 0, 100, 100])] }));
});

test('selectUnit/reset return to the selected unit first layer and cannot mutate state through snapshot', () => {
  const { study } = studyFor();
  study.selectUnit('temple');
  let state = assertLegalSnapshot(study, proposal);
  assert.equal(state.unitId, 'temple');
  assert.equal(state.layerId, 'ground');
  pointClose(state.position, { x: 625, y: 358 });
  state.position.x = -1000;
  pointClose(study.snapshot().position, { x: 625, y: 358 }, 'snapshot must not expose mutable position');
  study.move({ x: 0, y: -1 }, 100);
  study.reset();
  state = assertLegalSnapshot(study, proposal);
  pointClose(state.position, { x: 625, y: 358 });
  assert.equal(state.layerId, 'ground');
  close(state.simulationMs, 0);
  assert.equal(state.blockedSteps, 0);
});

for (const unit of proposal.units) {
  test(`real proposal complete return witness: ${unit.id}/ground`, () => {
    const { study } = studyFor(proposal, unit.id);
    runLayerRoute(study, proposal, unit.layers.find(l => l.id === 'ground'));
  });
}

test('real bell: paired F endpoints, complete half route, empty edge blocking and full descent return', () => {
  const { study } = studyFor(proposal, 'bell');
  const layer = rawLayer(proposal, 'bell', 'half');
  const atStart = study.snapshot();
  assert.equal(study.interact(), null, 'South court is not a stair endpoint');
  assert.deepEqual(study.snapshot().transitionsTaken, atStart.transitionsTaken);
  walkTo(study, proposal, { x: 949, y: 652 }, 'approach stair lower endpoint');
  assert.equal(study.snapshot().layerId, 'ground', 'Walking onto endpoint must not auto-switch');
  assert.equal(study.interact(), 'bell-ground-to-half');
  let state = assertLegalSnapshot(study, proposal);
  assert.equal(state.layerId, 'half');
  pointClose(state.position, { x: 949, y: 602 });
  runLayerRoute(study, proposal, layer); // remaining 7 segments: all 64 real segments execute across tests
  walkTo(study, proposal, { x: 949, y: 585 }, 'leave top F region');
  const priorTransitionCount = structuredClone(study.snapshot().transitionsTaken);
  assert.equal(study.interact(), null, 'Half deck away from stair cannot switch');
  assert.deepEqual(study.snapshot().transitionsTaken, priorTransitionCount);
  for (let i = 0; i < 8; i++) study.move({ x: 1, y: 0 }, 250);
  state = assertLegalSnapshot(study, proposal);
  assert.equal(state.layerId, 'half');
  assert.ok(state.position.x <= 984 - 22 * 1254 / 6144 + EPS, 'Half actor cannot fall into east ground passage');
  assert.ok(state.blockedSteps > 0);
  assert.equal(study.interact(), null, 'Blocked half edge is not an F endpoint');
  walkTo(study, proposal, { x: 949, y: 585 }, 'return from half edge');
  walkTo(study, proposal, { x: 949, y: 602 }, 'return to upper endpoint');
  assert.equal(study.interact(), 'bell-half-to-ground');
  state = assertLegalSnapshot(study, proposal);
  assert.equal(state.layerId, 'ground');
  pointClose(state.position, { x: 949, y: 652 });
  assert.notDeepEqual(state.transitionsTaken, atStart.transitionsTaken, 'Successful transitions must be observable');
  walkTo(study, proposal, { x: 949, y: 699 }, 'complete ground return');
  study.reset();
  state = assertLegalSnapshot(study, proposal);
  assert.equal(state.layerId, 'ground');
  pointClose(state.position, { x: 949, y: 699 });
  assert.deepEqual(state.transitionsTaken, atStart.transitionsTaken);
});

test('real bell ground at the half return endpoint and at shared XY cannot trigger wrong-layer F', () => {
  const { study } = studyFor(proposal, 'bell');
  for (const target of [{ x: 949, y: 673 }, { x: 1012, y: 673 }, { x: 1012, y: 560 }, { x: 949, y: 560 }]) {
    walkTo(study, proposal, target, 'ground route below half deck');
  }
  assert.equal(study.interact(), null, 'Shared ground/half XY is not a portal');
  walkTo(study, proposal, { x: 949, y: 602 }, 'ground at half-only endpoint XY');
  assert.equal(study.snapshot().layerId, 'ground');
  assert.equal(study.interact(), null, 'fromLayer must be checked, not only coordinates');
  assert.equal(study.snapshot().layerId, 'ground');
});

test('real half blank south court and stair middle cannot be used as initial positions', () => {
  for (const start of [[949, 673], [1008, 560], [949, 625]]) {
    const p = structuredClone(proposal), bell = rawUnit(p, 'bell');
    const half = bell.layers.find(l => l.id === 'half');
    half.start = start;
    half.route = [{ x: start[0], y: start[1] }];
    bell.layers = [half, bell.layers.find(l => l.id === 'ground')];
    assertRejectedOnEntry(p, 'bell');
  }
});

test('interaction requires a legal target full box, not just a valid target center', () => {
  const p = syntheticProposal({ start: [60, 60] });
  p.units[0].layers.push({ id: 'half', label: 'Small upper floor', floors: [floor('deck', [0, 0, 100, 100])], obstacles: [],
    thresholds: [], start: [50, 50], route: [{ x: 50, y: 50 }], notes: [] });
  p.units[0].transitions.push({ id: 'invalid-target', fromLayer: 'ground', toLayer: 'half', from: [50, 50, 20, 20], to: [95, 50], note: 'Center on floor, body over edge.' });
  const valid = structuredClone(p);
  valid.units[0].transitions[0].to = [50, 50];
  assert.equal(studyFor(valid).study.interact(), 'invalid-target', 'Identical fixture with a valid destination must work');
  let study;
  try { study = studyFor(p).study; } catch (error) {
    assert.ok(error instanceof Error); // Rejecting invalid transition during construction is also safe.
    return;
  }
  const before = study.snapshot();
  assert.equal(study.interact(), null);
  assert.equal(study.snapshot().layerId, before.layerId);
  pointClose(study.snapshot().position, before.position);
  assert.deepEqual(study.snapshot().transitionsTaken, before.transitionsTaken);
});

test('invalid current-layer position cannot interact even when its center is inside from', () => {
  const p = syntheticProposal({ start: [60, 60] });
  const layer = structuredClone(p.units[0].layers[0]);
  layer.id = 'half'; layer.start = [150, 150]; layer.route = [{ x: 150, y: 150 }];
  p.units[0].layers.push(layer);
  p.units[0].transitions.push({ id: 'up', fromLayer: 'ground', toLayer: 'half', from: [50, 50, 20, 20], to: [150, 150], note: 'Synthetic paired layers.' });
  const { model, study } = studyFor(p);
  // Explicit defensive-state probe through documented model colliders, not through
  // private controller fields. If the controller snapshots the model, rejection
  // of outside mutation is acceptable; otherwise it must recheck current legality.
  model.units[0].layers[0].colliders.push({ x: 55, y: 55, width: 10, height: 10 });
  const before = study.snapshot();
  if (before.legal === false) {
    assert.equal(study.interact(), null);
    assert.equal(study.snapshot().layerId, 'ground');
    assert.deepEqual(study.snapshot().transitionsTaken, before.transitionsTaken);
  } else {
    // A controller may copy compiled geometry at creation. Test actual invalid
    // entry separately rather than requiring mutable live model semantics.
    const invalid = structuredClone(p);
    invalid.units[0].layers[0].obstacles.push(obstacle('under-start', [55, 55, 10, 10]));
    assertRejectedOnEntry(invalid);
  }
});

test('floorComplement has no seam walls and retains the full interior hole area', () => {
  const seam = floorComplement([{ x: 0, y: 0, width: 100, height: 150 },
    { x: 100, y: 0, width: 100, height: 150 }], 200, 150);
  assert.deepEqual(seam, [], 'Adjacent floors exactly fill the source rectangle');
  const floors = holeFloors().map(f => rect(f.bounds));
  const complement = floorComplement(floors, 200, 200);
  assert.ok(Array.isArray(complement));
  close(complement.reduce((area, r) => area + r.width * r.height, 0), 64, '8x8 internal hole area');
  for (const [i, box] of complement.entries()) {
    assert.ok(box.width > 0 && box.height > 0 && box.x >= 0 && box.y >= 0
      && box.x + box.width <= 200 && box.y + box.height <= 200);
    assert.ok(!floors.some(f => positiveOverlap(box, f)), 'Complement may not occupy a floor');
    assert.ok(!complement.slice(i + 1).some(r => positiveOverlap(box, r)), 'Complement must not double count area');
  }
  let remaining = [{ x: 100, y: 70, width: 8, height: 8 }];
  for (const box of complement) remaining = remaining.flatMap(r => subtractRect(r, box));
  assert.deepEqual(remaining, [], 'Every part of the hole must be blocked');
});

test('legalPosition rejects full-box interior holes and all source-boundary overruns', () => {
  const p = syntheticProposal({ floors: holeFloors(), start: [40, 40] });
  const model = modelFor(p), layer = model.units[0].layers[0];
  assert.equal(legalPosition(model, layer, { x: 40, y: 40 }), true);
  assert.equal(legalPosition(model, layer, { x: 96, y: 68 }), false, 'Center and all corners are floor, but enclosed hole is not');
  const all = syntheticProposal({ floors: [floor('full-source', [0, 0, 1254, 1254])], start: [627, 627] });
  const whole = modelFor(all), wholeLayer = whole.units[0].layers[0];
  for (const position of [{ x: 22, y: 627 }, { x: 1232, y: 627 }, { x: 627, y: 22 }, { x: 627, y: 1232 }]) {
    assert.equal(legalPosition(whole, wholeLayer, position), true, 'Exact full-box edge contact stays inside');
  }
  for (const position of [{ x: 21.875, y: 627 }, { x: 1232.125, y: 627 }, { x: 627, y: 21.875 }, { x: 627, y: 1232.125 }]) {
    assert.equal(legalPosition(whole, wholeLayer, position), false, 'Foot box extends 0.125px beyond source edge');
  }
});

test('movement cannot cross any of the four source-image edges', () => {
  for (const [start, direction] of [
    [[22, 627], { x: -1, y: 0 }], [[1232, 627], { x: 1, y: 0 }],
    [[627, 22], { x: 0, y: -1 }], [[627, 1232], { x: 0, y: 1 }],
  ]) {
    const p = syntheticProposal({ floors: [floor('full-source', [0, 0, 1254, 1254])], start });
    const { study } = studyFor(p);
    study.move(direction, 250);
    const state = assertLegalSnapshot(study, p);
    pointClose(state.position, { x: start[0], y: start[1] }, 'Blocked outward motion at source boundary');
    assert.ok(state.blockedSteps > 0);
  }
});

for (const [side, normalAxis, outwardSign, direction] of [
  ['left', 'x', -1, { x: -1, y: 1 }],
  ['right', 'x', 1, { x: 1, y: 1 }],
  ['top', 'y', -1, { x: 1, y: -1 }],
  ['bottom', 'y', 1, { x: 1, y: 1 }],
]) {
  test(`source ${side} edge preserves diagonal tangent and permits inward recovery at both scales`, () => {
    for (const worldWidth of [1254, 6144]) {
      const scale = worldWidth / 1254, half = 22 / scale;
      const tangentAxis = normalAxis === 'x' ? 'y' : 'x';
      const edge = outwardSign < 0 ? half : 1254 - half;
      // Exercise exact contact and arriving from two world pixels inside. The
      // latter must clamp the last outward fraction without reducing tangent.
      for (const initialGapWorld of [0, 2]) {
        const initial = { x: 627, y: 627 };
        initial[normalAxis] = edge - outwardSign * initialGapWorld / scale;
        const p = syntheticProposal({ floors: [floor('full-source', [0, 0, 1254, 1254])],
          start: [initial.x, initial.y], worldWidth });
        const spy = spyResolver(), { study } = studyFor(p, 'fixture', spy.resolve);
        study.move(direction, 250);
        const slid = assertLegalSnapshot(study, p, `${side}/${worldWidth}/${initialGapWorld}`);
        close(slid.position[normalAxis], edge, 'Outward component stops at the complete foot-box edge');
        close(slid.position[tangentAxis], 627 + 50 / Math.sqrt(2) / scale,
          'The normalized tangent is retained, not renormalized to full speed');
        assert.ok(slid.blockedSteps > 0, 'Boundary clipping counts against original desired motion');
        assert.ok(spy.calls.length >= 13, 'Clamping must not remove world-step subdivision');
        assert.ok(spy.calls.every(call => Math.hypot(call.delta.x, call.delta.y) * scale <= 4 + EPS));
        // Observe what the real resolver receives: no requested endpoint may
        // already extend outside the source. This checks clamp-before-resolve.
        for (const { box, delta } of spy.calls) {
          assert.ok(box.x + delta.x >= -EPS && box.y + delta.y >= -EPS);
          assert.ok(box.x + box.width + delta.x <= 1254 + EPS
            && box.y + box.height + delta.y <= 1254 + EPS);
        }
        const inward = { x: 0, y: 0 };
        inward[normalAxis] = -outwardSign;
        study.move(inward, 100);
        const recovered = assertLegalSnapshot(study, p, 'Inward recovery without reset');
        close(recovered.position[normalAxis], edge - outwardSign * 20 / scale);
        close(recovered.position[tangentAxis], slid.position[tangentAxis]);
        assert.equal(recovered.blockedSteps, slid.blockedSteps, 'Free inward recovery must not be marked blocked');
        close(recovered.simulationMs, 350);
      }
    }
  });
}

test('outward diagonal at a source corner blocks both axes and still allows inward recovery', () => {
  for (const worldWidth of [1254, 6144]) {
    const scale = worldWidth / 1254, half = 22 / scale;
    const p = syntheticProposal({ floors: [floor('full-source', [0, 0, 1254, 1254])],
      start: [half, half], worldWidth });
    const { study } = studyFor(p);
    study.move({ x: -1, y: -1 }, 250);
    const blocked = assertLegalSnapshot(study, p);
    pointClose(blocked.position, { x: half, y: half });
    assert.ok(blocked.blockedSteps > 0);
    study.move({ x: 1, y: 1 }, 100);
    const recovered = assertLegalSnapshot(study, p);
    pointClose(recovered.position, { x: half + 20 / Math.sqrt(2) / scale,
      y: half + 20 / Math.sqrt(2) / scale });
    assert.equal(recovered.blockedSteps, blocked.blockedSteps);
  }
});

test('an illegal resolver result never commits position, including after earlier successful substeps', () => {
  for (const badCall of [1, 3]) {
    const p = syntheticProposal();
    let calls = 0;
    const injected = (box, delta, colliders) => {
      calls++;
      const actual = resolveMove(box, delta, colliders);
      // Explicit fault injection only for this defensive test. Normal steps and
      // every other test execute the real resolver without replacing its result.
      return calls === badCall ? { x: 2000, y: actual.y } : actual;
    };
    const { study } = studyFor(p, 'fixture', injected);
    // Invalid deltas may now be rejected before floor containment is evaluated.
    assert.throws(() => study.move({ x: 1, y: 0 }, 100), /Resolver (escaped the current floor|returned a displacement outside the requested segment)/);
    const after = assertLegalSnapshot(study, p, 'Failed next position was not committed');
    // 200 world/s for 100ms splits into five 4px steps at scale 1. Preserve the
    // last successful substep, not the rejected point or a rewind of the frame.
    pointClose(after.position, { x: 80 + (badCall - 1) * 4, y: 80 });
    study.move({ x: -1, y: 0 }, 20);
    pointClose(assertLegalSnapshot(study, p).position, { x: after.position.x - 4, y: 80 },
      'Controller remains usable after the reported resolver failure');
  }
});

test('build validates an illegal noninitial layer start before that layer is selected', () => {
  const p = syntheticProposal();
  p.units[0].layers.push({ id: 'half', label: 'Unselected invalid half', floors: [floor('small', [0, 0, 100, 100])],
    obstacles: [], thresholds: [], start: [95, 50], route: [{ x: 95, y: 50 }], notes: [] });
  const valid = structuredClone(p);
  valid.units[0].layers[1].start = [50, 50];
  valid.units[0].layers[1].route = [{ x: 50, y: 50 }];
  assert.doesNotThrow(() => modelFor(valid), 'The same secondary layer is accepted when its whole body fits');
  assert.throws(() => modelFor(p), 'Invalid secondary layer must not wait until entry to fail');
});

test('all 64 proposal segments and six layers remain pending; source file is unchanged', () => {
  assert.equal(proposal.units.reduce((n, u) => n + u.layers.length, 0), 6);
  assert.equal(proposal.units.flatMap(u => u.layers).reduce((n, l) => n + l.route.length - 1, 0), 64);
  assert.equal(proposal.userReview, 'pending');
  assert.equal(proposal.artReview, 'pending');
  assert.equal(proposal.productionApproved, false);
  assert.equal(sha(readFileSync(PROPOSAL_PATH)), initialProposalHash, 'Tests must not alter proposal bytes');
});
