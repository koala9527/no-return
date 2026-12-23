import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { buildInteriorModel, createInteriorStudy, legalPosition } from './lib/interior-study.mjs';
import { applyBellStairStudy } from './lib/bell-stair-study.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const flag = process.argv.indexOf('--out');
if (flag < 0 || !process.argv[flag + 1]) throw new Error('Provide new --out directory');
const out = resolve(root, process.argv[flag + 1]), inside = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!inside || inside.startsWith('..') || /^[A-Z]:/i.test(inside)) throw new Error('Evidence directory required');
await mkdir(dirname(out), { recursive: true }); await mkdir(out);
const bindings = [], hash = b => createHash('sha256').update(b).digest('hex');
async function bytes(path) { const b = await readFile(resolve(root, path)); bindings.push({ path, sha256: hash(b) }); return b; }
async function load(path, dependencies = {}) {
  const exports = {}, code = ts.transpileModule((await bytes(path)).toString(), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('exports', 'require', code)(exports, name => { if (!(name in dependencies)) throw new Error('Unknown dependency ' + name); return dependencies[name]; });
  return exports;
}
const report = { kind: 'projected-bell-space-feasibility-not-combat', sourceBindings: bindings, startedAt: new Date().toISOString(),
  phases: [], counterexamples: [], productionApproved: false, userReview: 'pending', artReview: 'pending' };
try {
  const prefix = 'tasks/campaign-refactor/evidence/2026-11-29/';
  const baseBytes = await bytes(prefix + 'interior-structure-proposal.json'), base = JSON.parse(baseBytes);
  const stair = JSON.parse(await bytes(prefix + 'bell-stair-space-v1.json'));
  const plan = JSON.parse(await bytes(prefix + 'encounter-space-bell-v1.json'));
  assert.equal(hash(baseBytes), stair.baseProposal.sha256);
  assert.equal(hash(await bytes(plan.source.path)), plan.source.sha256);
  assert.equal(plan.source.sha256, stair.source.sha256); assert.equal(plan.worldWidthHypothesis, base.worldWidthHypothesis);
  await bytes('tools/lib/interior-study.mjs'); await bytes('tools/lib/bell-stair-study.mjs'); await bytes('tools/verify-bell-space.mjs');
  const overlap = await load('src/gameplay/collision/overlap.ts');
  const { resolveMove } = await load('src/gameplay/collision/move-resolver.ts', { './overlap': overlap });
  const { isTargetInAttackSector } = await load('src/gameplay/collision/attack-sector.ts');
  const { PLAYER_CONFIG } = await load('src/config/player-config.ts');
  const { WEAPON_REGISTRY, STARTING_WEAPON_ID } = await load('src/config/weapon-config.ts');
  const proposal = applyBellStairStudy(base, stair), model = buildInteriorModel(proposal, { resolveMove, baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed });
  const unit = model.units.find(u => u.id === 'bell'), study = createInteriorStudy(model, 'bell');
  const layer = id => unit.layers.find(l => l.id === id);
  const rect = ([x, y, width, height]) => ({ x, y, width, height });
  const box = (p, h) => ({ x: p.x - h, y: p.y - h, width: h * 2, height: h * 2 });
  const opponent = plan.actors.find(a => a.id === 'a-que-reference');
  const enemyPosition = { x: opponent.position[0], y: opponent.position[1] };
  const enemyBox = box(enemyPosition, opponent.halfSizeWorld / model.scale);
  assert.ok(!layer(opponent.layerId).colliders.some(o => overlap.aabbOverlap(enemyBox, o)));
  function checkPlayer(s) {
    assert.equal(s.legal, true);
    if (s.layerId === opponent.layerId) assert.equal(overlap.aabbOverlap(box(s.position, model.half), enemyBox), false, 'Reference bodies overlap');
  }
  function go(point) {
    const [x, y] = point.position;
    for (const [axis, target] of [['x', x], ['y', y]]) {
      for (let steps = 0; ; steps++) {
        assert.ok(steps < 2000, 'Route fails to reach endpoint');
        const before = study.snapshot(), delta = target - before.position[axis];
        if (Math.abs(delta) < 1e-7) break;
        const direction = axis === 'x' ? { x: Math.sign(delta), y: 0 } : { x: 0, y: Math.sign(delta) };
        const next = study.move(direction, Math.min(16, Math.abs(delta) * model.scale / model.baseMoveSpeed * 1000));
        checkPlayer(next); assert.ok(Math.abs(next.position[axis] - before.position[axis]) > 1e-8, 'Blocked path');
      }
    }
    assert.equal(study.snapshot().layerId, point.layerId);
  }
  for (const prop of plan.props.filter(p => p.bounds)) {
    assert.equal(layer(prop.layerId).colliders.some(o => overlap.aabbOverlap(rect(prop.bounds), o)), false, prop.id + ' meets static obstacle/void');
    assert.equal(prop.collision, false, 'Current low board and slot are explicitly walkable markers');
  }
  go({ layerId: 'stair', position: [949, 646] });
  for (const phase of plan.phases) {
    const result = { id: phase.id, durationHypothesisMs: phase.durationHypothesisMs };
    if (phase.sweep) {
      for (const id of phase.sweep.layerIds) assert.equal(layer(id).colliders.some(o => overlap.aabbOverlap(rect(phase.sweep.bounds), o)), false, phase.id + '/' + id);
      go(phase.playerWait);
      const s = study.snapshot();
      assert.equal(overlap.aabbOverlap(box(s.position, model.half), rect(phase.sweep.bounds)), false, phase.id + ' wait overlaps sweep');
      result.wait = s.position;
      result.verticalClearanceImagePx = s.position.y - model.half - phase.sweep.bounds[1] - phase.sweep.bounds[3];
      result.verticalClearanceWorld = result.verticalClearanceImagePx * model.scale;
      result.geometricWaitClear = true;
    } else {
      const before = study.snapshot();
      for (const point of phase.playerRoute) go(point);
      result.walkTimeMs = study.snapshot().simulationMs - before.simulationMs;
      result.remainingHypothesisMs = phase.durationHypothesisMs - result.walkTimeMs;
      assert.ok(result.remainingHypothesisMs >= 0, phase.id + ' route exceeds hypothetical window');
    }
    report.phases.push(result);
  }
  for (const c of plan.counterexamples) {
    const position = { x: c.position[0], y: c.position[1] }, sweep = plan.phases.find(p => p.id === c.againstPhase).sweep;
    assert.ok(legalPosition(model, layer(c.layerId), position));
    const planarOverlap = overlap.aabbOverlap(box(position, model.half), rect(sweep.bounds));
    const layerMatches = sweep.layerIds.includes(c.layerId);
    if (c.expected === 'full-footbox-overlaps-envelope') assert.ok(planarOverlap && layerMatches);
    else { assert.ok(planarOverlap); assert.equal(layerMatches, false); }
    report.counterexamples.push({ ...c, planarOverlap, layerMatches, observed: true });
  }
  const player = study.snapshot().position, weapon = WEAPON_REGISTRY[STARTING_WEAPON_ID];
  const world = p => ({ x: p.x * model.scale, y: p.y * model.scale });
  const inReferenceReach = isTargetInAttackSector(world(player), { x: enemyPosition.x - player.x, y: enemyPosition.y - player.y },
    world(enemyPosition), weapon.reach, opponent.halfSizeWorld, weapon.attackArcDegrees);
  assert.ok(inReferenceReach);
  report.finalSpacing = { player, opponent: enemyPosition, centerDistanceWorld: Math.hypot(player.x - enemyPosition.x, player.y - enemyPosition.y) * model.scale,
    nonoverlappingAABBs: true, inOldWeaponReferenceReachWhenAimedAtCenter: inReferenceReach,
    notValidated: ['sheath insertion reach', 'actual boss attack/damage/window', 'hammer mechanism feasibility'] };
  go({ layerId: 'half', position: [949, 591] }); go({ layerId: 'ground', position: [949, 699] });
  report.returned = study.snapshot();
  report.status = 'PASS_WITH_RETAINED_COUNTEREXAMPLES';
} catch (error) { report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1; }
report.endedAt = new Date().toISOString();
await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ status: report.status, phases: report.phases.length, counterexamples: report.counterexamples.length, out: relative(root, out) }));
