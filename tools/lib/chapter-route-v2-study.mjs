import { createBellSurfaceWalk } from './bell-surface-walk.mjs';

// Candidate route v2: explicit layer/initial-state contract, no campaign writes.
export function createChapterRouteStudy(model, { floor, playerConfig, plan }) {
  if (!plan || plan.productionApproved !== false || !Array.isArray(plan.landmarks)) {
    throw new Error('Unapproved route plan with landmarks required');
  }
  const walk = createBellSurfaceWalk(model, { floor, playerConfig, unitId: 'chapter' });
  const landmarks = structuredClone(plan.landmarks);
  const gate = plan.dynamicGate ? structuredClone(plan.dynamicGate) : null;
  const layerIds = new Set(model.units.find(u => u.id === 'chapter').layers.map(l => l.id));
  const named = id => typeof id === 'string' && id.length > 0 && id.trim() === id;
  for (const p of landmarks) {
    if (!named(p.id) || !Array.isArray(p.position) || p.position.length !== 2
      || !p.position.every(Number.isFinite) || !Number.isFinite(p.radius) || p.radius <= 0) {
      throw new Error('Invalid landmark');
    }
    if (p.layerId === undefined) p.layerId = 'ground';
    if (!layerIds.has(p.layerId)) throw new Error('Unknown landmark layer');
  }
  if (new Set(landmarks.map(p => p.id)).size !== landmarks.length) throw new Error('Duplicate landmark');
  if (gate && (!named(gate.id) || !Array.isArray(gate.bounds) || gate.bounds.length !== 4 || !gate.bounds.every(Number.isFinite)
    || !Array.isArray(gate.unlockPoint) || gate.unlockPoint.length !== 2 || !gate.unlockPoint.every(Number.isFinite)
    || !Number.isFinite(gate.interactionRadius) || gate.interactionRadius <= 0)) throw new Error('Invalid study gate');
  if (gate) {
    if (gate.layerId === undefined) gate.layerId = 'ground';
    if (gate.initialState === undefined) gate.initialState = 'closed';
    if (!layerIds.has(gate.layerId)) throw new Error('Unknown gate layer');
    if (!['closed', 'open'].includes(gate.initialState)) throw new Error('Invalid gate initial state');
    const [x, y, w, h] = gate.bounds;
    if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > model.width || y + h > model.height
      || gate.unlockPoint[0] < 0 || gate.unlockPoint[1] < 0 || gate.unlockPoint[0] > model.width || gate.unlockPoint[1] > model.height) {
      throw new Error('Gate or interaction point outside source');
    }
  }
  const initialGateOpen = gate?.initialState === 'open';
  let paused = false, gateOpen = initialGateOpen, visits = [], events = [], timeMs = 0;
  const event = (id, data = {}) => { events.push({ id, timeMs, ...data }); if (events.length > 160) events.shift(); };
  function inspectVisits() {
    const s = walk.snapshot();
    for (const l of landmarks) {
      if (!visits.includes(l.id) && s.layerId === (l.layerId ?? 'ground')
        && Math.hypot(s.position.x - l.position[0], s.position.y - l.position[1]) <= l.radius) {
        visits.push(l.id); event('landmark', { landmarkId: l.id, position: s.position });
      }
    }
  }
  function snapshot() {
    return { ...walk.snapshot(), paused, gateOpen, visits: [...visits], events: structuredClone(events),
      timeMs, gateLayerId: gate?.layerId ?? null, initialGateState: gate?.initialState ?? null,
      spaceOnly: true, productionApproved: false, campaignFactsWritten: false,
      firstTimePlayers: 0 };
  }
  function reset() {
    walk.reset(); paused = false; gateOpen = initialGateOpen; visits = []; events = []; timeMs = 0;
    if (gate) walk.setExtraObstacles(gate.layerId, gateOpen ? [] : [{ id: gate.id, bounds: gate.bounds }]);
    inspectVisits(); event('reset'); return snapshot();
  }
  function move(input, dt = 1000 / 60) {
    if (!input || ![input.x, input.y, dt].every(Number.isFinite) || Math.abs(dt - 1000 / 60) > 1e-9) {
      throw new Error('One finite fixed frame required');
    }
    if (!paused) { walk.move(input, dt); timeMs += dt; inspectVisits(); }
    return snapshot();
  }
  function interactGate() {
    const s = walk.snapshot();
    if (paused || !gate) return { changed: false, reason: paused ? 'paused' : 'no-gate' };
    if (s.layerId !== gate.layerId || Math.hypot(s.position.x - gate.unlockPoint[0], s.position.y - gate.unlockPoint[1]) > gate.interactionRadius) {
      event('gate-too-far'); return { changed: false, reason: 'too-far' };
    }
    try {
      walk.setExtraObstacles(gate.layerId, gateOpen ? [{ id: gate.id, bounds: gate.bounds }] : []);
    } catch (error) {
      // Closing on the actor must fail atomically; keep the old state and path.
      event('gate-close-rejected', { reason: error.message });
      return { changed: false, reason: error.message };
    }
    gateOpen = !gateOpen;
    event(gateOpen ? 'study-gate-opened' : 'study-gate-closed', { position: s.position });
    return { changed: true, gateOpen, storyKeyAwarded: false };
  }
  function setPaused(value) {
    if (typeof value !== 'boolean') throw new Error('Boolean pause required');
    if (paused !== value) { paused = value; event(paused ? 'paused' : 'resumed'); }
    return snapshot();
  }
  reset();
  return { snapshot, move, reset, interactGate, setPaused };
}
