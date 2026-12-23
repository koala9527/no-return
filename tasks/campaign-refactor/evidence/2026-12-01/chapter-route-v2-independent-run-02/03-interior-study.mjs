// Candidate-only local walking study. No pixels, masks, saves or production data.
const rect = ([x, y, width, height]) => ({ x, y, width, height });
const overlap = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x
  && a.y < b.y + b.height && a.y + a.height > b.y;
const pointIn = (p, r) => p.x >= r.x && p.x <= r.x + r.width
  && p.y >= r.y && p.y <= r.y + r.height;
const boxAt = (p, half) => ({ x: p.x - half, y: p.y - half, width: 2 * half, height: 2 * half });

// Partition on every floor edge. Unlike a corner or center test, this retains
// small interior holes, and unlike single-rectangle containment it allows seams.
export function floorComplement(floors, width, height) {
  const xs = [...new Set([0, width, ...floors.flatMap(r => [r.x, r.x + r.width])])].sort((a, b) => a - b);
  const ys = [...new Set([0, height, ...floors.flatMap(r => [r.y, r.y + r.height])])].sort((a, b) => a - b);
  const result = [];
  for (let y = 0; y < ys.length - 1; y++) {
    let run = null;
    for (let x = 0; x < xs.length - 1; x++) {
      const covered = floors.some(r => pointIn({ x: (xs[x] + xs[x + 1]) / 2, y: (ys[y] + ys[y + 1]) / 2 }, r));
      if (!covered) {
        if (run) run.width = xs[x + 1] - run.x;
        else run = { x: xs[x], y: ys[y], width: xs[x + 1] - xs[x], height: ys[y + 1] - ys[y] };
      } else if (run) { result.push(run); run = null; }
    }
    if (run) result.push(run);
  }
  return result;
}

export function legalPosition(model, layer, position) {
  if (![position.x, position.y].every(Number.isFinite)) return false;
  const box = boxAt(position, model.half);
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= model.width && box.y + box.height <= model.height
    && !layer.colliders.some(r => overlap(box, r));
}

export function buildInteriorModel(proposal, { resolveMove, baseMoveSpeed }) {
  if (proposal.status !== 'proposal-not-approved' || proposal.productionApproved !== false
    || proposal.userReview !== 'pending' || proposal.artReview !== 'pending') throw new Error('This viewer only accepts unapproved proposals');
  const { width, height } = proposal.source;
  const scale = proposal.worldWidthHypothesis / width, half = proposal.actorHalfSizeWorld / scale;
  if (![width, height, scale, half, baseMoveSpeed].every(n => Number.isFinite(n) && n > 0)
    || typeof resolveMove !== 'function') throw new Error('Invalid scale, actor or resolver');
  const checkedRect = bounds => {
    if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite)) throw new Error('Invalid bounds');
    const r = rect(bounds);
    if (r.x < 0 || r.y < 0 || r.width <= 0 || r.height <= 0 || r.x + r.width > width || r.y + r.height > height) throw new Error('Bounds outside source');
    return r;
  };
  const units = structuredClone(proposal.units);
  const model = { width, height, scale, half, baseMoveSpeed, resolveMove, units };
  const unique = list => new Set(list.map(x => x.id)).size === list.length;
  if (!units.length || !unique(units)) throw new Error('Empty or duplicate units');
  for (const unit of units) {
    checkedRect(unit.viewBounds);
    if (!unit.layers.length || !unique(unit.layers)) throw new Error('Empty or duplicate layers');
    for (const layer of unit.layers) {
      if (!layer.floors.length) throw new Error('No floor');
      const floors = layer.floors.map(f => checkedRect(f.bounds));
      layer.voids = floorComplement(floors, width, height);
      layer.colliders = [...layer.obstacles.map(o => checkedRect(o.bounds)), ...layer.voids];
      if (!legalPosition(model, layer, { x: layer.start[0], y: layer.start[1] })) throw new Error(`Illegal study start: ${unit.id}/${layer.id}`);
    }
    for (const t of unit.transitions) {
      const from = unit.layers.find(l => l.id === t.fromLayer), to = unit.layers.find(l => l.id === t.toLayer);
      checkedRect(t.from);
      if (!from || !to || from === to || !legalPosition(model, to, { x: t.to[0], y: t.to[1] })) throw new Error(`Invalid stair connection: ${t.id}`);
    }
    const seams = unit.walkConnections ?? [];
    if (!unique(seams) || (seams.length && unit.transitions.length)) throw new Error('Ambiguous walking / interaction connections');
    for (const t of seams) {
      const from = unit.layers.find(l => l.id === t.fromLayer), to = unit.layers.find(l => l.id === t.toLayer);
      if (!from || !to || from === to || t.axis !== 'y' || ![-1, 1].includes(t.direction)
        || !Number.isFinite(t.at) || !Array.isArray(t.span) || t.span.length !== 2
        || !t.span.every(Number.isFinite) || t.span[1] - t.span[0] <= 2 * half) throw new Error(`Invalid walking seam: ${t.id}`);
      // Every center along the opening must fit on BOTH layers at the seam.
      const envelope = checkedRect([t.span[0], t.at - half, t.span[1] - t.span[0], 2 * half]);
      if ([from, to].some(l => l.colliders.some(r => overlap(envelope, r)))) throw new Error(`Unsupported walking seam: ${t.id}`);
      if (!seams.some(r => r.fromLayer === t.toLayer && r.toLayer === t.fromLayer && r.direction === -t.direction
        && r.axis === t.axis && r.at === t.at && r.span[0] === t.span[0] && r.span[1] === t.span[1])) throw new Error(`Missing return seam: ${t.id}`);
      if (seams.some(r => r !== t && r.fromLayer === t.fromLayer && r.direction === t.direction && r.at === t.at
        && r.span[0] < t.span[1] && r.span[1] > t.span[0])) throw new Error(`Overlapping walking seams: ${t.id}`);
    }
  }
  return model;
}

export function createInteriorStudy(model, unitId = model.units[0].id) {
  let unit, layer, position, transitionsTaken, crossings, blockedSteps, simulationMs;
  const snapshot = () => ({ unitId: unit.id, layerId: layer.id, position: { ...position },
    legal: legalPosition(model, layer, position), transitionsTaken: [...transitionsTaken], crossings: structuredClone(crossings), blockedSteps, simulationMs });
  const reset = () => {
    layer = unit.layers[0]; position = { x: layer.start[0], y: layer.start[1] };
    transitionsTaken = []; crossings = []; blockedSteps = 0; simulationMs = 0;
    return snapshot();
  };
  const selectUnit = id => {
    const selected = model.units.find(u => u.id === id);
    if (!selected) throw new Error(`Unknown unit: ${id}`);
    unit = selected; return reset();
  };
  const move = (direction, dtMs) => {
    if (![direction.x, direction.y, dtMs].every(Number.isFinite)) throw new Error('Nonfinite movement');
    if (!legalPosition(model, layer, position)) throw new Error('Illegal initial position');
    const dt = Math.max(0, Math.min(250, dtMs));
    simulationMs += dt;
    const length = Math.hypot(direction.x, direction.y);
    if (length === 0 || dt === 0) return snapshot();
    const distanceWorld = model.baseMoveSpeed * dt / 1000;
    const steps = Math.ceil(distanceWorld / 4);
    const desired = { x: direction.x / length * distanceWorld / model.scale / steps,
      y: direction.y / length * distanceWorld / model.scale / steps };
    for (let i = 0; i < steps; i++) {
      const bounded = {
        x: Math.max(model.half - position.x, Math.min(desired.x, model.width - model.half - position.x)),
        y: Math.max(model.half - position.y, Math.min(desired.y, model.height - model.half - position.y)),
      };
      const allowed = model.resolveMove(boxAt(position, model.half), bounded, layer.colliders);
      if (!allowed || !['x', 'y'].every(axis => Number.isFinite(allowed[axis])
        && allowed[axis] >= Math.min(0, bounded[axis]) && allowed[axis] <= Math.max(0, bounded[axis]))) {
        throw new Error('Resolver returned a displacement outside the requested segment');
      }
      let next = { x: position.x + allowed.x, y: position.y + allowed.y };
      let nextLayer = layer, crossing = null;
      // Y is resolved after X in the real movement resolver. Crossing keeps XY;
      // it changes only the layer when the full body passes a named stair end.
      const t = (unit.walkConnections ?? []).find(t => t.fromLayer === layer.id
        && (t.direction < 0 ? position.y >= t.at && next.y < t.at : position.y <= t.at && next.y > t.at)
        && next.x - model.half >= t.span[0] && next.x + model.half <= t.span[1]);
      if (t) {
        const targetLayer = unit.layers.find(l => l.id === t.toLayer), seamPosition = { x: next.x, y: t.at };
        if (legalPosition(model, layer, seamPosition) && legalPosition(model, targetLayer, seamPosition)
          && legalPosition(model, targetLayer, next)) {
          nextLayer = targetLayer;
          crossing = { id: t.id, fromLayer: layer.id, toLayer: targetLayer.id,
            fromPosition: { ...position }, seamPosition, toPosition: { ...next } };
        } else { allowed.y = 0; next = { x: next.x, y: position.y }; }
      }
      if (allowed.x !== desired.x || allowed.y !== desired.y) blockedSteps++;
      if (!legalPosition(model, layer, next)) throw new Error('Resolver escaped the current floor');
      position = next; layer = nextLayer;
      if (crossing) { crossings.push(crossing); transitionsTaken.push(crossing.id); }
    }
    return snapshot();
  };
  const interact = () => {
    if (!legalPosition(model, layer, position)) return null;
    const t = unit.transitions.find(t => t.fromLayer === layer.id && pointIn(position, rect(t.from)));
    if (!t) return null;
    const targetLayer = unit.layers.find(l => l.id === t.toLayer), target = { x: t.to[0], y: t.to[1] };
    if (!legalPosition(model, targetLayer, target)) return null;
    layer = targetLayer; position = target; transitionsTaken.push(t.id);
    return t.id;
  };
  selectUnit(unitId);
  return { snapshot, selectUnit, reset, move, interact };
}
