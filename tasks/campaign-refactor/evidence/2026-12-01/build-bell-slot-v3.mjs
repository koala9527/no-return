import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { compileBellSlot, inspectBellSlotSweep } from '../../../../tools/lib/bell-slot-study.mjs';
import { compileBellMotion, actorVolume } from '../../../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from '../../../../tools/lib/bell-assembly-study.mjs';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const sources = [], read = path => { const b = fs.readFileSync(root + path); sources.push({ path, sha256: createHash('sha256').update(b).digest('hex') }); return b; };
const mechanism = JSON.parse(read('tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json'));
read('tasks/campaign-refactor/evidence/2026-12-01/bell-contact-v2.json');
read('tools/lib/bell-slot-study.mjs'); read('tools/lib/bell-mechanism-study.mjs'); read('tools/lib/bell-assembly-study.mjs');
const S = mechanism.motion.worldPerImage, length = 44, radius = 1, beforeGripX = 964.4 - length / S, seatedGripX = 968 - length / S;
const plan = {
  schemaVersion: 1, id: 'bell-low-beam-slot-v3', date: '2026-12-01', status: 'proposal-not-approved',
  productionApproved: false, userReview: 'pending', artReview: 'pending', physicsVerified: false, poseApproved: false,
  source: mechanism.source, sourceBindings: sources, worldPerImage: S,
  selectedBaseline: 'mechanism-v2 XY layout; explicit new neutral beam height and horizontal bore; contact-v2 solid timber not imported',
  playerAnchor: [963, 596], anchorToleranceImage: 1,
  npcAnchor: [975, 588], actorFullSizeWorld: 44, npcFullSizeWorld: 40, bodyHeightWorld: 88,
  readyTimeMs: 9300, motionDependency: 'Entire assembly parked. Numeric 9300 is a v2 clip-local threshold, NOT a global story event.',
  beam: { bounds: [966, 583, 14, 10], deckWorld: 240, neutralTopWorld: 248, thicknessWorld: 4, maxStrokeWorld: 4,
    pressureStrokeExamples: [0, 2, 4], supportModel: 'new vertical revision, same XY; underside remains >=240 at full stroke',
    supportAndReturnForce: 'unverified spring/support request; no energy, stiffness or animation proof' },
  receiver: { outerBounds: [964.8, 589.8, 1.2, 1.4], zWorld: [240, 250],
    material: 'new floor-fixed cheek with cylindrical through bore; load and attachment unverified' },
  bore: { axis: '+x', centerYZ: [590.5, 246], radiusWorld: 1.4, xRange: [964.8, 968 + radius / S],
    blindEndMeaning: 'Physical rounded tip meets the positive X stop; nominal 0.4world radial clearance is a geometric hypothesis, not manufacturing approval.' },
  sheath: { axis: '+x', lengthWorld: length, radiusWorld: radius, identity: 'same-rigid-sheath-through-all-phases',
    lengthSemantics: '44world centerline between rounded end centers, total physical length46world; does not inherit attack reach or an approved asset' },
  keys: [
    { id: 'held-clear', timeMs: 0, grip: [958, 590.5, 274] },
    { id: 'above-mouth', timeMs: 200, grip: [beforeGripX, 590.5, 260] },
    { id: 'aligned', timeMs: 450, grip: [beforeGripX, 590.5, 246] },
    { id: 'positive-stop', timeMs: 750, grip: [seatedGripX, 590.5, 246] },
    { id: 'retained-release', timeMs: 900, grip: [seatedGripX, 590.5, 246] }
  ],
  retention: { model: 'authored spring-catch constraint after stop and150ms settling; finite catch/shaft groove geometry, loads and release grip not yet modeled',
    afterRelease: 'Sheath remains at the stop and is a visible solid; no inventory restoration.',
    afterPress: 'State-machine constraint forbids new depression/retrigger; not a force or reliability measurement.',
    cancelledBeforeRelease: 'Retrace the same rigid path in reverse, keep hand ownership, return carried.',
    physicalReliabilityVerified: false },
  pose: { kind: 'new crouched reach request, no skeleton or hand-contact acceptance',
    shoulderProxy: [961.5, 593, 270], maximumReachWorld: 48,
    note: 'Only shoulder-to-grip distance requested here. Full arm/elbow/palm geometry and body articulation remain pending; no reach-only approval.' },
  retainedFailures: [
    { id: 'v2-beam-enters-deck', neutralBoundsZ: [240, 244], firstDepressedZ: [238, 242], secondDepressedZ: [236, 240], deckSlabZ: [228, 240],
      penetrationWorld: [2, 4], status: 'RED', witnessInsideDeck: [975, 588, 239], resolvedOnlyByExplicitV3HeightRevision: true },
    { id: 'v2-diagonal-reach-is-not-bore-insertion', hand: [963, 595, 264], target: [967, 590.5, 242], reachWorld: 36.799355051715885,
      status: 'axis-and-retention-missing', note: 'Do not transfer this point-distance pass to horizontal insertion.' }
  ],
  remaining: ['Full player crouch/arm/hand/grip animation; only finite rigid tool is checked here.',
    'Neutral beam return/loaded equilibrium, foot support across an8world raised plate, full pressure timing and mechanical latch/retainer strength.',
    'NPC pillar grip and same-mallet held release/strike use separately authored v3 data and must be reconciled before integration.',
    'Retained sheath must join collision/route data after release; actual game has not been modified.',
    'User/art approvals and actual5-player gate remain pending/0. No M01-M04 or B acceptance.']
};
const p = compileBellSlot(plan), mInput = structuredClone(mechanism.motion);
mInput.floor.supportPatches = [{ layerId: 'half', bounds: plan.beam.bounds, topHeightWorld: 248 }];
const motion = compileBellMotion(mInput), assembly = compileBellAssembly(mechanism, motion), parked = sampleBellAssembly(assembly, 9300);
const bodies = [
  { id: 'npc-full40-at248-support', ...actorVolume(motion, { layerId: 'half', position: plan.npcAnchor, halfSizeWorld: 20 }) },
  { id: 'player-full44-at248-support', ...actorVolume(motion, { layerId: 'half', position: plan.playerAnchor, halfSizeWorld: 22 }) }
];
const external = [...parked.components, ...parked.staticComponents].map(c => ({ id: c.id, ...c.bounds })).concat(bodies);
const sweep = inspectBellSlotSweep(p, 0, p.durationMs, external);
assert.equal(sweep.conflict, false, JSON.stringify(sweep.conflictIds));
const shoulder = plan.pose.shoulderProxy, distances = plan.keys.map(k => ({ id: k.id, world: Math.hypot((k.grip[0] - shoulder[0]) * S,
  (k.grip[1] - shoulder[1]) * S, k.grip[2] - shoulder[2]) }));
assert.ok(distances.every(r => r.world <= plan.pose.maximumReachWorld));
plan.validation = { kind: 'authored-rigid-tool-continuous-material-check-not-bodily-animation', externalVolumeCount: external.length,
  fullSweep: sweep, bodyVolumes: bodies, reachOnly: distances, minRadialClearanceWorld: .4,
  fixedCheekFloorAnchor: true, productionApproved: false, mechanicalReliabilityVerified: false };
const path = root + 'tasks/campaign-refactor/evidence/2026-12-01/bell-slot-v3.json';
fs.writeFileSync(path, JSON.stringify(plan, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ path, sourceBindings: sources.length, status: 'CANDIDATE_GEOMETRY_PASS', poseApproved: false, productionApproved: false }));
