import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { buildInteriorModel, createInteriorStudy } from '../../tools/lib/interior-study.mjs';
import { applyBellStairStudy } from '../../tools/lib/bell-stair-study.mjs';
import { compileBellMotion, headTouchesActor } from '../../tools/lib/bell-mechanism-study.mjs';
import { createBellMotionSession } from '../../tools/lib/bell-motion-session.mjs';

// Wrapper tests use the actual study and TS collision modules. The optional
// assembly callback below is explicitly a plumbing stub, never assembly math.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json');
const STAIRS = resolve(ROOT, 'tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json');
const baseBytes = readFileSync(BASE), stairBytes = readFileSync(STAIRS);
const proposal = applyBellStairStudy(JSON.parse(baseBytes), JSON.parse(stairBytes));
const S = proposal.worldWidthHypothesis / proposal.source.width, FRAME = 1000 / 60;
const close = (a, b, msg = '') => assert.ok(Number.isFinite(a) && Math.abs(a - b) < 1e-7, `${msg}: expected ${b}, got ${a}`);
const collisionRoot = resolve(ROOT, 'src/gameplay/collision'), modules = new Map();
function loadCollision(path) {
  path = resolve(path); assert.ok(path.startsWith(collisionRoot + sep));
  if (modules.has(path)) return modules.get(path);
  const output = ts.transpileModule(readFileSync(path, 'utf8'), { fileName: path, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  assert.deepEqual((output.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error), []);
  const module = { exports: {} }; modules.set(path, module.exports);
  const require = specifier => { assert.ok(specifier.startsWith('./')); return loadCollision(resolve(dirname(path), `${specifier}.ts`)); };
  new Function('require', 'module', 'exports', output.outputText)(require, module, module.exports);
  modules.set(path, module.exports); return module.exports;
}
const { resolveMove } = loadCollision(resolve(collisionRoot, 'move-resolver.ts'));
function motion(overrides = {}) {
  return compileBellMotion({ worldPerImage: S, pivotImage: [949, 652], horizontalAxis: [1, 0],
    slideAxis: [0, -1], ropeLengthWorld: 500, headRadiusWorld: 400, actorBodyHeightWorld: 88,
    floor: { groundHeightWorld: 0, halfHeightWorld: 240, stairBottomY: 652, stairTopY: 602, rampTopY: 608 },
    keyframes: [{ id: 'a', timeMs: 0, angleDegrees: 0, pivotHeightWorld: 650, slideWorld: 0 },
      { id: 'b', timeMs: 30000, angleDegrees: 0, pivotHeightWorld: 650, slideWorld: 0 }], ...overrides });
}
function make(m = motion(), assembly = null) {
  const calls = [];
  const model = buildInteriorModel(proposal, { baseMoveSpeed: 200, resolveMove(box, delta, colliders) {
    const actual = resolveMove(box, delta, colliders); calls.push({ box: { ...box }, delta: { ...delta }, actual: { ...actual } }); return actual;
  } });
  const study = createInteriorStudy(model, 'bell'), session = createBellMotionSession(study, m, 22, assembly);
  return { session, study, calls, m };
}
const still = { x: 0, y: 0 }, up = { x: 0, y: -1 }, down = { x: 0, y: 1 };
function reachLayer(session, layer, direction) {
  for (let i = 0; i < 500; i++) {
    if (session.snapshot().layerId === layer) return session.snapshot();
    const before = session.snapshot(), after = session.advance(direction, FRAME);
    assert.equal(after.legal, true);
    assert.ok(Math.hypot(after.position.x - before.position.x, after.position.y - before.position.y) * S <= 200 / 60 + 1e-7);
  }
  assert.fail(`Did not reach ${layer}`);
}
function diagnosticState(s) {
  return { position: s.position, layerId: s.layerId, clockMs: s.clockMs, steps: s.steps, simulationMs: s.simulationMs,
    exposureSteps: s.exposureSteps, assemblyExposureSteps: s.assemblyExposureSteps, crossingsWithTime: s.crossingsWithTime };
}

test('fixed60Hz accumulator matches fragmented wall-time; resolver moves <=200/60 world per step', () => {
  const one = make(), fragmented = make(); one.session.startMotion(); fragmented.session.startMotion();
  one.session.advance(up, 100);
  for (const dt of [5, 7, 11, 23, 4, 50]) fragmented.session.advance(up, dt);
  assert.deepEqual(diagnosticState(fragmented.session.snapshot()), diagnosticState(one.session.snapshot()));
  const s = one.session.snapshot(); assert.equal(s.steps, 6); close(s.clockMs, 100); close(s.simulationMs, 100);
  close(s.position.y, 699 - 20 / S); close(s.fixedStepMs, FRAME);
  assert.equal(one.calls.length, 6);
  for (const call of one.calls) { close(Math.hypot(call.delta.x, call.delta.y) * S, 200 / 60); close(call.box.width * S, 44); }
});

test('before explicit experiment start, walking does not trigger clock; start preserves actor position', () => {
  const { session } = make(); session.advance(up, 100);
  const before = session.snapshot(); assert.equal(before.clockMs, 0); assert.equal(before.motionRunning, false);
  assert.ok(before.position.y < 699);
  const started = session.startMotion(); assert.deepEqual(started.position, before.position); assert.equal(started.layerId, before.layerId);
  assert.equal(started.motionRunning, true); assert.equal(started.clockMs, 0);
  assert.equal(started.exposureSteps, 0); assert.equal(started.lastExposure, null);
  assert.equal(started.productionApproved, false); assert.equal(started.diagnosticOnly, true);
  assert.equal(started.assemblyDiagnosticsConfigured, false); assert.equal(started.lastAssemblyExposure, null);
});

test('idle advances mechanism and exposure without automatic layer jumps, and clamps background frames', () => {
  const { session } = make(); session.startMotion();
  const initial = session.snapshot(); const s = session.advance(still, 5000);
  assert.equal(s.steps, 15); close(s.clockMs, 250); close(s.simulationMs, 250);
  assert.deepEqual(s.position, initial.position); assert.equal(s.layerId, 'ground'); assert.deepEqual(s.crossingsWithTime, []);
  assert.equal(s.exposureSteps, 15); assert.equal(s.exactEndpointSteps, 15);
  session.advance(still, 0); assert.equal(session.snapshot().steps, 15, 'Discard excess elapsed time, no deferred5000ms jump');
  for (let i = 0; i < 4; i++) session.advance(still, 250);
  assert.equal(session.snapshot().recentExposure.length, 24, 'Bounded diagnostic history');
});

test('pause freezes actor, clock, diagnostics and clears fractional accumulator on resume', () => {
  const { session } = make(); session.startMotion(); session.advance(up, 10);
  session.setPaused(true); const paused = diagnosticState(session.snapshot());
  session.advance(up, 250); assert.deepEqual(diagnosticState(session.snapshot()), paused);
  session.setPaused(false); session.advance(up, 10); assert.equal(session.snapshot().steps, 0);
  session.advance(up, FRAME - 10); assert.equal(session.snapshot().steps, 1); close(session.snapshot().clockMs, FRAME);
});

test('ground->stair->half and return keep the same external clock and continuous head risk', () => {
  const { session, study } = make(); session.startMotion();
  const stair = reachLayer(session, 'stair', up), upper = reachLayer(session, 'half', up);
  assert.ok(upper.clockMs > stair.clockMs && stair.clockMs > 0);
  reachLayer(session, 'stair', down); const returned = reachLayer(session, 'ground', down);
  assert.deepEqual(returned.crossingsWithTime.map(c => [c.from, c.to]), [
    ['ground', 'stair'], ['stair', 'half'], ['half', 'stair'], ['stair', 'ground'],
  ]);
  assert.equal(returned.crossings.length, 4); assert.equal(returned.exposureSteps, returned.steps);
  close(returned.clockMs, returned.steps * FRAME);
  for (const c of returned.crossingsWithTime) {
    assert.ok(c.timeBefore > 0 && c.timeAfter > c.timeBefore); close(c.timeAfter - c.timeBefore, FRAME);
    assert.equal(c.exposure, true); assert.equal(c.assemblyExposure, null);
    assert.ok(Math.hypot(c.positionAfter.x - c.positionBefore.x, c.positionAfter.y - c.positionBefore.y) * S <= 200 / 60 + 1e-7);
  }
  const beforeF = study.snapshot(); assert.equal(study.interact(), null); assert.deepEqual(study.snapshot(), beforeF);
});

test('start/replay resets mechanism diagnostics while preserving current player and floor; reset returns ground', () => {
  const { session } = make(); session.startMotion(); reachLayer(session, 'stair', up);
  session.advance(still, 100); session.setPaused(true);
  const before = session.snapshot(), restarted = session.startMotion();
  assert.deepEqual(restarted.position, before.position); assert.equal(restarted.layerId, 'stair');
  assert.equal(restarted.simulationMs, before.simulationMs); assert.equal(restarted.steps, before.steps);
  assert.equal(restarted.clockMs, 0); assert.equal(restarted.motionRunning, true); assert.equal(restarted.paused, false);
  assert.equal(restarted.exposureSteps, 0); assert.equal(restarted.exactEndpointSteps, 0); assert.deepEqual(restarted.recentExposure, []);
  session.advance(still, FRAME); close(session.snapshot().clockMs, FRAME); assert.equal(session.snapshot().layerId, 'stair');
  const reset = session.reset(); assert.equal(reset.layerId, 'ground'); assert.deepEqual(reset.position, { x: 949, y: 699 });
  assert.equal(reset.clockMs, 0); assert.equal(reset.motionRunning, false); assert.equal(reset.paused, false);
  assert.equal(reset.steps, 0); assert.equal(reset.simulationMs, 0); assert.equal(reset.exposureSteps, 0);
  assert.deepEqual(reset.crossingsWithTime, []); assert.deepEqual(reset.crossings, []); assert.equal(reset.lastExposure, null);
});

test('motion finishes at final pose; continued walking neither loops motion nor resets clock', () => {
  const m = motion({ keyframes: [{ id: 'a', timeMs: 0, angleDegrees: 0, pivotHeightWorld: 650 },
    { id: 'b', timeMs: 25, angleDegrees: 0, pivotHeightWorld: 650 }] });
  const { session } = make(m); session.startMotion(); session.advance(up, 100);
  const s = session.snapshot(); close(s.clockMs, 25); assert.equal(s.motionRunning, false); assert.equal(s.mechanism.finished, true);
  const y = s.position.y; session.advance(up, 100); assert.ok(session.snapshot().position.y < y); close(session.snapshot().clockMs, 25);
});

test('fast head sweeps through player within one frame while both frame endpoints miss', () => {
  const m = motion({ pivotImage: [949, 699], ropeLengthWorld: 200, headRadiusWorld: 1,
    keyframes: [{ id: 'a', timeMs: 0, angleDegrees: -60, pivotHeightWorld: 210 },
      { id: 'b', timeMs: FRAME, angleDegrees: 60, pivotHeightWorld: 210 }] });
  const a = { position: [949, 699], layerId: 'ground', halfSizeWorld: 22 };
  assert.equal(headTouchesActor(m, 0, a), false); assert.equal(headTouchesActor(m, FRAME, a), false);
  assert.equal(headTouchesActor(m, FRAME / 2, a), true, 'Analytic midpoint head z10 and original playerXY');
  const { session } = make(m); session.startMotion(); const s = session.advance(still, FRAME);
  assert.equal(s.exposureSteps, 1); assert.equal(s.exactEndpointSteps, 0); assert.equal(s.exactContact, false);
  assert.deepEqual(s.lastExposure.exactEndpointContacts, { from: false, to: false });
  assert.equal(s.recentExposure.length, 1); assert.equal(s.lastExposure.possibleExposure, true);
  assert.equal(s.layerId, 'ground'); assert.equal(s.productionApproved, false);
});

test('optional assembly stub receives persistent time and full envelope; pause/cross-seam/start/reset counters', () => {
  const records = [];
  const inspector = (fromMs, toMs, envelope) => {
    records.push({ fromMs, toMs, envelope: structuredClone(envelope) });
    return { possibleExposure: true, fixtureOnly: true, parts: ['stub-no-geometry'] };
  };
  const { session } = make(motion(), inspector);
  assert.equal(session.snapshot().assemblyDiagnosticsConfigured, true);
  session.startMotion(); session.advance(still, 100);
  assert.equal(records.length, 6); assert.equal(session.snapshot().assemblyExposureSteps, 6);
  for (const r of records) { close(r.toMs - r.fromMs, FRAME); close((r.envelope.max[0] - r.envelope.min[0]) * S, 44); }
  session.setPaused(true); session.advance(up, 250); assert.equal(records.length, 6); assert.equal(session.snapshot().assemblyExposureSteps, 6);
  session.setPaused(false); const crossed = reachLayer(session, 'stair', up);
  assert.equal(crossed.assemblyExposureSteps, crossed.steps); assert.equal(records.length, crossed.steps);
  const c = crossed.crossingsWithTime.at(-1); assert.equal(c.assemblyExposure, true); assert.ok(c.timeBefore > 100);
  const exposed = session.snapshot(); exposed.lastAssemblyExposure.parts[0] = 'mutated';
  assert.deepEqual(session.snapshot().lastAssemblyExposure.parts, ['stub-no-geometry']);
  const before = session.snapshot(); session.startMotion();
  assert.deepEqual(session.snapshot().position, before.position); assert.equal(session.snapshot().assemblyExposureSteps, 0);
  assert.equal(session.snapshot().lastAssemblyExposure, null);
  session.advance(still, FRAME); close(records.at(-1).fromMs, 0); close(records.at(-1).toMs, FRAME);
  assert.equal(session.snapshot().assemblyExposureSteps, 1);
  session.reset(); assert.equal(session.snapshot().assemblyExposureSteps, 0); assert.equal(session.snapshot().lastAssemblyExposure, null);
  assert.equal(session.snapshot().layerId, 'ground'); assert.equal(session.snapshot().assemblyDiagnosticsConfigured, true);
});

test('clear optional assembly stub never increments or upgrades head-only diagnostics to approval', () => {
  const { session } = make(motion(), () => ({ possibleExposure: false, fixtureOnly: true }));
  session.startMotion(); session.advance(still, 100);
  assert.equal(session.snapshot().assemblyExposureSteps, 0); assert.equal(session.snapshot().exposureSteps, 6);
  assert.equal(session.snapshot().productionApproved, false); assert.equal(session.snapshot().diagnosticOnly, true);
});

test('guide-only stub history survives walking clear and isolates nested snapshot and callback data', () => {
  // A fixture guide at the initial south foot edge; this checks evidence plumbing,
  // not the real assembly geometry. Move the synthetic head far from the actor.
  const guideY = 699 + 22 / S, componentIds = ['fixture-guide-only'];
  const kind = 'fixture-guide-conservative-diagnostic';
  const { session } = make(motion({ pivotImage: [0, 0] }), (_from, _to, envelope) => ({
    possibleExposure: envelope.min[1] <= guideY && envelope.max[1] >= guideY,
    componentIds, kind,
  }));
  const before = session.startMotion(), hit = session.advance(up, FRAME);
  assert.ok(hit.position.y < before.position.y);
  assert.equal(hit.exposureSteps, 0); assert.equal(hit.exactContact, false);
  assert.equal(hit.lastAssemblyExposure.possibleExposure, true); assert.equal(hit.assemblyExposureSteps, 1);
  const expected = [{ fromMs: 0, toMs: FRAME, layerFrom: 'ground', layerTo: 'ground',
    positionFrom: { ...before.position }, positionTo: { ...hit.position }, componentIds: ['fixture-guide-only'], kind }];
  assert.deepEqual(hit.recentAssemblyExposure, expected);
  componentIds[0] = 'caller-mutated';
  const clear = session.advance(up, 100);
  assert.ok(clear.position.y < hit.position.y);
  assert.equal(clear.lastAssemblyExposure.possibleExposure, false);
  assert.equal(clear.exposureSteps, 0); assert.equal(clear.exactContact, false);
  assert.equal(clear.assemblyExposureSteps, 1); assert.deepEqual(clear.recentAssemblyExposure, expected);
  const copy = session.snapshot();
  copy.recentAssemblyExposure[0].fromMs = -1;
  copy.recentAssemblyExposure[0].layerTo = 'half';
  copy.recentAssemblyExposure[0].positionFrom.x = -999;
  copy.recentAssemblyExposure[0].positionTo.y = -999;
  copy.recentAssemblyExposure[0].componentIds.push('external-injection');
  copy.recentAssemblyExposure[0].kind = 'external-kind';
  copy.recentAssemblyExposure.push({});
  assert.deepEqual(session.snapshot(), clear, 'External edits must not change retained events or live session');
  assert.deepEqual(session.advance(still, FRAME).recentAssemblyExposure, expected);
  assert.equal(session.snapshot().productionApproved, false);
});

test('assembly history retains only latest24 ordered events and start/replay/reset clear it', () => {
  let serial = 0;
  const { session } = make(motion({ pivotImage: [0, 0] }), () => ({ possibleExposure: true,
    componentIds: [`fixture-guide-${++serial}`], kind: 'fixture-guide-conservative-diagnostic' }));
  assert.deepEqual(session.snapshot().recentAssemblyExposure, []);
  session.startMotion(); session.advance(up, 250); const full = session.advance(up, 250);
  assert.equal(full.assemblyExposureSteps, 30); assert.equal(serial, 30);
  assert.equal(full.recentAssemblyExposure.length, 24); assert.equal(full.exposureSteps, 0);
  for (const [i, event] of full.recentAssemblyExposure.entries()) {
    const frame = i + 7;
    assert.deepEqual(event.componentIds, [`fixture-guide-${frame}`]);
    close(event.fromMs, (frame - 1) * FRAME); close(event.toMs, frame * FRAME);
    assert.equal(event.layerFrom, 'ground'); assert.equal(event.layerTo, 'ground');
    close(event.positionFrom.x, 949); close(event.positionTo.x, 949);
    close(event.positionFrom.y, 699 - (frame - 1) * (200 / 60) / S);
    close(event.positionTo.y, 699 - frame * (200 / 60) / S);
  }
  const restarted = session.startMotion();
  assert.deepEqual(restarted.position, full.position); assert.equal(restarted.layerId, full.layerId);
  assert.deepEqual(restarted.recentAssemblyExposure, []); assert.equal(restarted.assemblyExposureSteps, 0);
  assert.equal(restarted.lastAssemblyExposure, null); assert.equal(restarted.clockMs, 0);
  const fresh = session.advance(still, FRAME);
  assert.equal(fresh.recentAssemblyExposure.length, 1); assert.equal(fresh.assemblyExposureSteps, 1);
  close(fresh.recentAssemblyExposure[0].fromMs, 0); close(fresh.recentAssemblyExposure[0].toMs, FRAME);
  assert.deepEqual(fresh.recentAssemblyExposure[0].componentIds, ['fixture-guide-31']);
  const reset = session.reset();
  assert.deepEqual(reset.recentAssemblyExposure, []); assert.equal(reset.assemblyExposureSteps, 0);
  assert.equal(reset.lastAssemblyExposure, null); assert.equal(reset.clockMs, 0);
  assert.equal(reset.layerId, 'ground'); assert.deepEqual(reset.position, { x: 949, y: 699 });
});

test('snapshot/history copies and invalid advance arguments preserve the live session', () => {
  const { session, study } = make(); session.startMotion(); session.advance(still, 100);
  const original = session.snapshot(), copy = session.snapshot();
  copy.position.x = -1; copy.lastExposure.actorEnvelope.min[0] = -999;
  copy.recentExposure[0].positionFrom.y = -999;
  assert.deepEqual(session.snapshot(), original);
  for (const [direction, dt] of [[null, 20], [{ x: NaN, y: 0 }, 20], [up, -1], [up, Infinity], [up, NaN]]) {
    assert.throws(() => session.advance(direction, dt)); assert.deepEqual(session.snapshot(), original);
  }
  assert.throws(() => createBellMotionSession(study, motion(), 22, {}));
});

test('tests leave original proposal and stair plan bytes unchanged', () => {
  assert.deepEqual(readFileSync(BASE), baseBytes); assert.deepEqual(readFileSync(STAIRS), stairBytes);
});
