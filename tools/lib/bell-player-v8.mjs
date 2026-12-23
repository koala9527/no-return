import { sampleBellSequenceV7 } from './bell-sequence-v7.mjs';
import { sampleBellCharacter } from './bell-character-profile.mjs';

// Candidate animation; one external clock. No input, simulation, I/O or game writes.
const instances = new WeakSet();
const need = (x, why) => { if (!x) throw Error('Invalid bell player v8: ' + why); };
const smooth = u => (u = Math.max(0, Math.min(1, u)), u * u * (3 - 2 * u));
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const freeze = x => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const vec = (x, n) => Array.isArray(x) && x.length === n && x.every(Number.isFinite);
function keyValue(keys, t, field) {
  if (t <= keys[0].timeMs) return keys[0][field];
  if (t >= keys.at(-1).timeMs) return keys.at(-1)[field];
  const i = keys.findIndex((k, j) => keys[j + 1]?.timeMs > t), a = keys[i], b = keys[i + 1];
  const u = smooth((t - a.timeMs) / (b.timeMs - a.timeMs));
  return Array.isArray(a[field]) ? mix(a[field], b[field], u) : a[field] + (b[field] - a[field]) * u;
}
function plain(input) {
  const active = new Set(); let count = 0;
  function visit(x, depth = 0) {
    need(++count < 300000 && depth < 64, 'bounded data');
    if (x === null || typeof x === 'string' || typeof x === 'boolean') return;
    if (typeof x === 'number') return need(Number.isFinite(x), 'finite data');
    need(x && typeof x === 'object' && !active.has(x) && (Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype), 'plain JSON');
    active.add(x); for (const d of Object.values(Object.getOwnPropertyDescriptors(x))) { need(!d.get && !d.set, 'no accessors'); visit(d.value, depth + 1); } active.delete(x);
  }
  visit(input); return structuredClone(input);
}
export function compileBellPlayerV8(input, sequence, spatialProposal) {
  const plan = plain(input), spatial = plain(spatialProposal);
  need(plan.status === 'proposal-not-approved' && plan.productionApproved === false && plan.userReview === 'pending' && plan.artReview === 'pending', 'candidate');
  need(plan.durationMs === 9000 && sequence.durationMs === 9000 && plan.timeMapping === 'identity-v7', 'single unchanged clock');
  need(plan.fullSizeWorld === 44 && plan.profileId === 'player-fixed-candidate-v8', 'full44 player identity');
  need(JSON.stringify(plan.dimensions) === JSON.stringify(sequence.profile.dimensions), 'one fixed dimension profile');
  for (const [field, validate] of [['roots', k => vec(k.xy, 2)], ['poses', k => Number.isFinite(k.pelvisZ) && Number.isFinite(k.pitch) && Math.abs(k.pitch) <= 75]]) {
    const keys = plan[field]; need(Array.isArray(keys) && keys.length >= 2 && keys[0].timeMs === 0 && keys.at(-1).timeMs === 9000, 'complete keys');
    keys.forEach((k, i) => need(Number.isFinite(k.timeMs) && (!i || k.timeMs > keys[i - 1].timeMs) && validate(k), 'ordered keys'));
  }
  const tool=plan.tool;
  need(tool && ['alignStartMs','rotateStartMs','rotateEndMs','palmTurnEndMs','lowerEndMs','releaseStartMs','releaseEndMs','restHandEndMs','alignmentGripHeightWorld','releaseSouthWorld','releaseUpWorld'].every(k=>Number.isFinite(tool[k])),'finite complete tool track');
  need(tool.alignStartMs>=0 && tool.alignStartMs<tool.rotateStartMs && tool.rotateStartMs<tool.rotateEndMs && tool.rotateEndMs<tool.palmTurnEndMs && tool.palmTurnEndMs<tool.lowerEndMs && tool.lowerEndMs===sequence.plan.slot.insertStartMs,'carry/align/insert handoff');
  need(tool.releaseStartMs===sequence.plan.slot.insertEndMs && tool.releaseStartMs<tool.releaseEndMs && tool.releaseEndMs<tool.restHandEndMs && tool.restHandEndMs<=9000 && tool.releaseSouthWorld>=0 && tool.releaseUpWorld>=0,'release only after retained support');
  const unit = spatial.units.find(u => u.id === 'chapter' || u.id === 'bell');
  need(unit && unit.layers.some(l => l.id === 'stair') && unit.layers.some(l => l.id === 'half'), 'original stair layers');
  need(spatial.actorHalfSizeWorld === 22 && spatial.worldWidthHypothesis / spatial.source.width === sequence.worldPerImage, 'unchanged world/full foot');
  const g = { plan, sequence, spatial, unit, durationMs: 9000, worldPerImage: sequence.worldPerImage };
  sampleBellSequenceV7(sequence, 0); instances.add(g); return freeze(g);
}
export function sampleBellPlayerV8(g, timeMs, environmentFrame) {
  need(instances.has(g) && Number.isFinite(timeMs), 'compiled object/finite time');
  const t = Math.max(0, Math.min(9000, timeMs)), p = g.plan, S = g.worldPerImage, original = sampleBellSequenceV7(g.sequence, t);
  if(p.environment?.required)need(environmentFrame!==undefined,'frozen rescue installation required from t0');
  if(environmentFrame!==undefined){
    need(environmentFrame && environmentFrame.timeMs===t && environmentFrame.productionApproved===false,'environment uses same time/candidate');
    for(const k of ['head','pivot','angleDegrees'])need(JSON.stringify(environmentFrame.motion[k])===JSON.stringify(original.motion[k]),'environment must preserve same v7 motion');
    need(JSON.stringify(environmentFrame.plate)===JSON.stringify(original.plate),'environment same pressure/slot schedule');
    const ids=environmentFrame.components.map(c=>c.id);
    need(new Set(ids).size===ids.length && ids.filter(id=>id==='v7-retained-sheath').length===1,'one existing sheath identity');
  }
  const scene=environmentFrame??original;
  const floor = g.sequence.plan.motion.floor;
  const surface = y => floor.groundHeightWorld + (floor.halfHeightWorld - floor.groundHeightWorld) * Math.max(0, Math.min(1, (floor.stairBottomY - y) / (floor.stairBottomY - floor.rampTopY)));
  const xy = keyValue(p.roots, t, 'xy'), root = [...xy, surface(xy[1])];
  // Layer identity is accumulated through directional seam crossings, never selected just from current XY.
  let layerId = 'ground'; const crossings = [];
  for (let i = 1; i < p.roots.length; i++) {
    const a = p.roots[i - 1]; if (a.timeMs >= t) break;
    const b = { xy: t < p.roots[i].timeMs ? xy : p.roots[i].xy };
    for (const seam of g.unit.walkConnections) {
      if (seam.fromLayer !== layerId) continue;
      const crossed = seam.direction < 0 ? a.xy[1] >= seam.at && b.xy[1] < seam.at : a.xy[1] <= seam.at && b.xy[1] > seam.at;
      if (!crossed) continue;
      const u = (seam.at - a.xy[1]) / (b.xy[1] - a.xy[1]), x = a.xy[0] + (b.xy[0] - a.xy[0]) * u, h = 22 / S;
      need(x - h >= seam.span[0] && x + h <= seam.span[1], 'whole44 at seam');
      crossings.push({ id: seam.id, at: [x, seam.at] }); layerId = seam.toLayer;
    }
  }
  const pitch = keyValue(p.poses, t, 'pitch'), pelvisZ = keyValue(p.poses, t, 'pelvisZ');
  const carryGrip = [root[0] + 26 / S, root[1] - (8 + 24*Math.sin(pitch*Math.PI/180)) / S, root[2] + pelvisZ + 24*Math.cos(pitch*Math.PI/180) - 20];
  const prepared = [g.sequence.plan.slot.sheath.initialTip[0] + 44 / S, 595.5, p.tool.alignmentGripHeightWorld];
  const align = smooth((t-p.tool.alignStartMs)/(p.tool.rotateStartMs-p.tool.alignStartMs));
  const rotate = smooth((t-p.tool.rotateStartMs)/(p.tool.rotateEndMs-p.tool.rotateStartMs));
  const palmTurn = smooth((t-p.tool.rotateEndMs)/(p.tool.palmTurnEndMs-p.tool.rotateEndMs));
  const lower = smooth((t-p.tool.palmTurnEndMs)/(p.tool.lowerEndMs-p.tool.palmTurnEndMs));
  const angle = rotate*Math.PI/2, phi=palmTurn*Math.PI/2;
  let grip=mix(carryGrip,prepared,align);
  if(t>=p.tool.rotateEndMs)grip=mix(prepared,[prepared[0],prepared[1],246],lower);
  if(t>=p.tool.lowerEndMs)grip=[...scene.slot.sheath.grip];
  const tip=t>=p.tool.lowerEndMs?[...scene.slot.sheath.tip]:[grip[0]-44*Math.sin(angle)/S,grip[1],grip[2]+44*Math.cos(angle)];
  let hand=[grip[0],grip[1]+4*Math.cos(phi)/S,grip[2]+4*Math.sin(phi)];
  const heldHand=[...hand],release=smooth((t-p.tool.releaseStartMs)/(p.tool.releaseEndMs-p.tool.releaseStartMs));
  const withdrawn=[hand[0],hand[1]+p.tool.releaseSouthWorld/S,hand[2]+p.tool.releaseUpWorld];
  hand=mix(hand,withdrawn,release);
  if(t>=p.tool.releaseEndMs)hand=mix(withdrawn,[root[0]+12/S,root[1]-5/S,root[2]+56],smooth((t-p.tool.releaseEndMs)/(p.tool.restHandEndMs-p.tool.releaseEndMs)));
  const otherHand = [root[0] - 12 / S, root[1] + 2 / S, root[2] + Math.min(48, pelvisZ + 20)];
  // Continuous finite-sole tangent selection across both ramp bends. The
  // resulting plane is lifted to the maximum terrain under its entire length.
  // This is a geometric support/contact bound, not a footfall animation.
  const halfFootImage = p.dimensions.footLength / (2 * S);
  const rampSlope = (surface(xy[1] - halfFootImage) - surface(xy[1] + halfFootImage)) / p.dimensions.footLength;
  const norm = Math.hypot(1, rampSlope), forward = [0, -1 / norm, rampSlope / norm], left = [1, 0, 0], normal = [0, rampSlope / norm, 1 / norm];
  const d = p.dimensions;
  const yLo = root[1] - d.footLength / (2*S*norm), yHi = root[1] + d.footLength / (2*S*norm);
  const terrainCuts = [yLo,yHi,...[floor.rampTopY,floor.stairBottomY].filter(y=>y>yLo&&y<yHi)];
  const soleCenterZ = Math.max(...terrainCuts.map(y=>surface(y) + rampSlope*S*(y-root[1])));
  const soles = [-1, 1].map(side => [root[0] + side * 7 / S, root[1], soleCenterZ]);
  const feetWorld = soles.map(sole => [sole[0], sole[1] + normal[1] * d.footHeight / S, sole[2] + normal[2] * d.footHeight - d.footHeight]);
  const body = sampleBellCharacter(g.sequence.profile, t, { keyframes: [{ timeMs: t, pose: 'stand', root, facing: [0, -1], pelvisLocal: [0, 0, pelvisZ], torsoPitchDegrees: pitch, handsWorld: [otherHand, hand], feetWorld }] });
  const feet = soles.map((sole, i) => {
    const vertices = [-1, 1].flatMap(f => [-1, 1].flatMap(l => [0, d.footHeight].map(z => sole.map((v, j) => v + (forward[j] * f * d.footLength / 2 + left[j] * l * d.footWidth / 2 + normal[j] * z) / (j < 2 ? S : 1)))));
    return { id: `foot-${i}`, shape: 'oriented-box', group: 'character', centerSole: sole, vertices, dimensionsWorld: [d.footLength, d.footWidth, d.footHeight], bounds: { min: [0,1,2].map(j => Math.min(...vertices.map(v => v[j]))), max: [0,1,2].map(j => Math.max(...vertices.map(v => v[j]))) }, supportMeaning: 'finite sole aligned to original continuous ramp; transition bend audit required' };
  });
  const components = body.components.map(c => ({ ...(c.id.startsWith('foot-') ? feet[Number(c.id.at(-1))] : c), id: 'player-v8-' + c.id }));
  const h = 22 / S, bounds = { min: [root[0]-h, root[1]-h, root[2]], max: [root[0]+h, root[1]+h, root[2]+102] };
  const sheath = { id: 'v7-retained-sheath', shape: 'capsule', group: 'moving', from: grip, to: tip, grip, tip, radiusWorld: 1, retained: t >= 7300,
    lines: [[grip, tip].map(v => ({ x:v[0], y:v[1], z:v[2] }))], bounds: { min: grip.map((v,i)=>Math.min(v,tip[i])-(i<2?1/S:1)), max:grip.map((v,i)=>Math.max(v,tip[i])+(i<2?1/S:1)) }, basis: 'v8 explicit carried tool replaces unsupported v7 pre-insertion pose; same ID/44 length/r1' };
  return { timeMs: t, durationMs: 9000, v7TimeMs: t, phase: scene.phase, sourceScene: scene,
    scene: { ...scene, components: scene.components.map(c => c.id === sheath.id ? sheath : c), slot: { ...scene.slot, sheath }, player: { active: true, position: root, bounds, fullSizeWorld: 44, components, feet, joints:body.joints } },
    player: { ...body, profileId: p.profileId, root, layerId, active: true, fullSizeWorld: 44, components, feet, hands: components.filter(c=>c.id.startsWith('player-v8-hand-')), movementEnvelope: bounds, crossings },
    sheath, grip: { handId: 'player-v8-hand-1', toolId: sheath.id, held: t <= p.tool.releaseStartMs, releaseFraction: release, namedContact: 'palm-sphere-tangent-to-sheath-grip-cap', requestedHand: heldHand, handRadiusWorld: 3, gripRadiusWorld: 1 },
    diagnostics: body.diagnostics, productionApproved: false, userReview: 'pending', artReview: 'pending', physicsVerified: false,
    limits: ['Authored continuous root/pose preview; foot sliding is not a gait or load certificate.', 'Movement44 is a ground reservation; high moving objects require finite-body collision tests.', 'Player dimensions copied once from frozen candidate profile; not measured human anatomy.'] };
}
