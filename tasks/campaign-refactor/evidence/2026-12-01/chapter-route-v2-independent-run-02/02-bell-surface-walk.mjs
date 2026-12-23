import { createInteriorStudy } from './interior-study.mjs';

const FRAME_MS = 1000 / 60;
const INPUT_EPS = 1e-6; // PlayerController's ordinary Idle/Moving input threshold.

/**
 * Candidate ramp walking, compatible with createBellMotionSession's study port.
 * Pass the built interior model (with the real resolver), compiled motion.floor,
 * and actual PLAYER_CONFIG. move(input, 1000/60) advances exactly one logic frame;
 * the caller owns accumulation/pause and must make no move calls while paused.
 *
 * Ordinary unmodified walking only: no actions, blocking, combat modifiers or
 * dynamic foot-beam support. floor.supportPatches may be supplied but are NOT
 * applied here: this adapter models only ground, the original ramp and landing.
 * Distance follows the center's continuous lifted XY segment, split at surface
 * bends. The resolver's X-then-Y collision probes are not two physical legs.
 * setExtraObstacles(layerId, [{id, bounds}]) replaces that layer's dynamic XY
 * blockers atomically; [] removes them, reset clears all. It adds no support Z.
 */
export function createBellSurfaceWalk(model, { floor, playerConfig, unitId = 'bell' } = {}) {
  if (!model || !Number.isFinite(model.scale) || model.scale <= 0
    || !Number.isFinite(model.half) || Math.abs(model.half * model.scale - 22) > 1e-8
    || typeof model.resolveMove !== 'function') throw new Error('Surface walk requires a 44-world-foot interior model');
  const cfg = playerConfig;
  if (!cfg || ![cfg.baseMoveSpeed, cfg.minMoveSpeedClamp, cfg.accelFrames, cfg.stateModifier?.moving]
    .every(n => Number.isFinite(n) && n > 0) || !Number.isInteger(cfg.accelFrames)) {
    throw new Error('Surface walk requires actual ordinary-walk player config');
  }
  if (!floor || !['groundHeightWorld', 'halfHeightWorld', 'stairBottomY', 'stairTopY', 'rampTopY']
    .every(k => Number.isFinite(floor[k])) || floor.halfHeightWorld <= floor.groundHeightWorld
    || floor.stairTopY > floor.rampTopY || floor.rampTopY >= floor.stairBottomY) {
    throw new Error('Surface walk requires a continuous compiled ramp floor');
  }
  // Copy only the original ramp parameters; low/dynamic support is a separate
  // problem even when the caller's compiled floor contains supportPatches.
  const { groundHeightWorld: groundZ, halfHeightWorld: halfZ,
    stairBottomY: bottomY, stairTopY: seamY, rampTopY: topY } = floor;
  const unit = model.units?.find(u => u.id === unitId);
  const expected = [['ground', 'stair', bottomY, -1], ['stair', 'ground', bottomY, 1],
    ['stair', 'half', seamY, -1], ['half', 'stair', seamY, 1]];
  if (!unit || unit.layers[0]?.id !== 'ground' || unit.transitions.length
    || expected.some(([from, to, at, direction]) => !unit.walkConnections?.some(c => c.axis === 'y'
      && c.fromLayer === from && c.toLayer === to && c.at === at && c.direction === direction))) {
    throw new Error('Surface floor does not match continuous interior seams');
  }
  const scale = model.scale, half = model.half;
  const base = Math.max(cfg.baseMoveSpeed, cfg.minMoveSpeedClamp);
  const targetSpeed = base * cfg.stateModifier.moving, increment = base / cfg.accelFrames;
  const integrationSpeed = Math.max(base, targetSpeed);
  // A private model changes neither the caller's speed nor its layer data.
  const privateModel = { ...model, units: structuredClone(model.units), baseMoveSpeed: integrationSpeed };
  const study = createInteriorStudy(privateModel, unitId);
  const privateUnit = privateModel.units.find(u => u.id === unitId), seams = privateUnit.walkConnections;
  const baseColliders = new Map(privateUnit.layers.map(l => [l.id, [...l.colliders]]));
  const extras = new Map(privateUnit.layers.map(l => [l.id, []]));
  const fixedIds = new Set(privateUnit.layers.flatMap(l => l.obstacles.map(o => o.id)));
  let speedScalar = 0, steps = 0, totalDistance = 0, totalBudget = 0, lastDistance = 0, lastBudget = 0, lastPath = [];
  const rampHeight = y => groundZ + (halfZ - groundZ) * Math.max(0, Math.min(1, (bottomY - y) / (bottomY - topY)));
  const height = (layerId, y) => layerId === 'stair' ? rampHeight(y) : layerId === 'half' ? halfZ : groundZ;
  const path = (from, to, onRamp, flatZ) => {
    const cuts = [0, 1];
    if (onRamp && to.y !== from.y) for (const y of [bottomY, topY, seamY]) {
      const t = (y - from.y) / (to.y - from.y);
      if (t > 0 && t < 1) cuts.push(t);
    }
    return [...new Set(cuts)].sort((a, b) => a - b).map(t => {
      const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t;
      return { x, y, z: onRamp ? rampHeight(y) : flatZ };
    });
  };
  const length = points => points.slice(1).reduce((sum, p, i) => sum
    + Math.hypot((p.x - points[i].x) * scale, (p.y - points[i].y) * scale, p.z - points[i].z), 0);
  const snapshot = () => {
    const s = study.snapshot();
    return { ...s, extraObstacleIds: Object.fromEntries([...extras].map(([id, entries]) => [id, entries.map(e => e.id)])),
      surfaceWalk: { fixedStepMs: FRAME_MS, steps, speedScalarWorldPerSecond: speedScalar,
      commandedSpeedWorldPerSecond: lastBudget * 60, lastBudgetWorld: lastBudget, totalBudgetWorld: totalBudget,
      lastDistanceWorld: lastDistance, totalDistanceWorld: totalDistance, centerHeightWorld: height(s.layerId, s.position.y),
      lastPath: structuredClone(lastPath), supportPatchesApplied: false, dynamicFootBeamSupported: false,
      distanceMeaning: 'center-path-on-original-ramp', productionApproved: false } };
  };
  const setExtraObstacles = (layerId, entries) => {
    const layer = privateUnit.layers.find(l => l.id === layerId), current = study.snapshot();
    if (!layer || !Array.isArray(entries) || !current.legal) throw new Error('Invalid extra-obstacle layer/list or current foot');
    const ids = new Set([...fixedIds, ...[...extras].filter(([id]) => id !== layerId).flatMap(([, es]) => es.map(e => e.id))]);
    const checked = entries.map(e => {
      if (!e || typeof e.id !== 'string' || !e.id.trim() || e.id !== e.id.trim() || ids.has(e.id)
        || !Array.isArray(e.bounds) || e.bounds.length !== 4 || !e.bounds.every(Number.isFinite)) {
        throw new Error('Invalid or duplicate extra obstacle');
      }
      const [x, y, width, height] = e.bounds;
      if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > privateModel.width || y + height > privateModel.height) {
        throw new Error('Extra obstacle outside source bounds');
      }
      if (current.layerId === layerId && current.position.x - half < x + width && current.position.x + half > x
        && current.position.y - half < y + height && current.position.y + half > y) {
        throw new Error('Extra obstacle overlaps current full foot');
      }
      ids.add(e.id); return { id: e.id, x, y, width, height };
    });
    // No state changes until every entry passes. Preserve fixed walls/voids;
    // neither caller-owned entries nor returned IDs alias this private state.
    layer.colliders = [...baseColliders.get(layerId), ...checked.map(({ x, y, width, height }) => ({ x, y, width, height }))];
    extras.set(layerId, checked);
    return snapshot();
  };
  const reset = () => {
    for (const layer of privateUnit.layers) {
      layer.colliders = [...baseColliders.get(layer.id)]; extras.set(layer.id, []);
    }
    study.reset(); speedScalar = 0; steps = 0; totalDistance = 0; totalBudget = 0;
    lastDistance = 0; lastBudget = 0; lastPath = [];
    return snapshot();
  };
  const move = (input, dtMs = FRAME_MS) => {
    if (!input || ![input.x, input.y, dtMs].every(Number.isFinite)
      || Math.abs(dtMs - FRAME_MS) > 1e-9 || !Number.isFinite(Math.hypot(input.x, input.y))) {
      throw new Error('Surface walk expects finite input and one 60Hz frame');
    }
    // The same normal-walk envelope as PlayerController.applyMovement: analog
    // magnitude is retained; releasing input stops displacement immediately but
    // lets the scalar approach zero over accelFrames. Turning keeps the scalar.
    const divisor = Math.max(1, Math.hypot(input.x, input.y));
    const direction = { x: input.x / divisor, y: input.y / divisor };
    const magnitude = Math.hypot(direction.x, direction.y), target = magnitude > INPUT_EPS ? targetSpeed : 0;
    const nextSpeed = speedScalar < target ? Math.min(speedScalar + increment, target) : Math.max(speedScalar - increment, target);
    const budget = nextSpeed * magnitude / 60, before = study.snapshot();
    let after;
    if (budget === 0) after = study.move({ x: 0, y: 0 }, FRAME_MS);
    else {
      const desired = { x: direction.x / magnitude * budget / scale, y: direction.y / magnitude * budget / scale };
      // Consider every possible X result of the real monotone resolver. A blocked
      // X may still enter the opening; a prospective crossing must not spend a
      // flat-ground budget on a newly entered slope. This can be conservative at
      // an opening edge, but never grants extra distance after collision.
      const onRamp = before.layerId === 'stair' || seams.some(c => c.fromLayer === before.layerId && c.toLayer === 'stair'
        && (c.direction < 0 ? before.position.y >= c.at && before.position.y + desired.y < c.at
          : before.position.y <= c.at && before.position.y + desired.y > c.at)
        && Math.max(before.position.x, before.position.x + desired.x) >= c.span[0] + half
        && Math.min(before.position.x, before.position.x + desired.x) <= c.span[1] - half);
      const endpoint = fraction => ({ x: before.position.x + desired.x * fraction, y: before.position.y + desired.y * fraction });
      const flatZ = height(before.layerId, before.position.y);
      let fraction = 1;
      if (length(path(before.position, endpoint(1), onRamp, flatZ)) > budget) {
        let low = 0, high = 1;
        for (let i = 0; i < 48; i++) {
          const mid = (low + high) / 2;
          if (length(path(before.position, endpoint(mid), onRamp, flatZ)) <= budget) low = mid;
          else high = mid;
        }
        fraction = low;
      }
      // InteriorStudy owns XY, full-foot collision and layer changes. A shorter
      // integration duration encodes the distance; stationary remainder retains
      // the complete logic frame in its simulation clock (no extra acceleration).
      const travelMs = Math.min(FRAME_MS, budget * fraction / integrationSpeed * 1000);
      after = study.move(direction, travelMs);
      if (travelMs < FRAME_MS) after = study.move({ x: 0, y: 0 }, FRAME_MS - travelMs);
    }
    lastPath = path(before.position, after.position, before.layerId === 'stair' || after.layerId === 'stair',
      height(before.layerId, before.position.y));
    lastDistance = length(lastPath); lastBudget = budget;
    speedScalar = nextSpeed; steps++; totalDistance += lastDistance; totalBudget += budget;
    return snapshot();
  };
  return { snapshot, move, reset, setExtraObstacles };
}
