// Compose an explicit candidate revision without rewriting the original F study.
export function applyBellStairStudy(base, plan) {
  if (plan.status !== 'proposal-not-approved' || plan.productionApproved !== false
    || plan.userReview !== 'pending' || plan.artReview !== 'pending'
    || plan.source.sha256 !== base.source.sha256 || plan.worldWidthHypothesis !== base.worldWidthHypothesis
    || plan.actorHalfSizeWorld !== base.actorHalfSizeWorld) throw new Error('Unbound / approved stair plan');
  const proposal = structuredClone(base), unit = proposal.units.find(u => u.id === plan.unitId);
  if (!unit || unit.layers.some(l => l.id === plan.newLayer.id)) throw new Error('Stair layer already present or missing bell');
  unit.transitions = [];
  unit.walkConnections = structuredClone(plan.walkConnections);
  unit.layers.push(structuredClone(plan.newLayer));
  unit.label = '钟楼：底层—连续短梯—半层（空间候选）';
  for (const layer of unit.layers) {
    layer.notes = [...plan.notes, ...plan.newLayer.notes];
  }
  unit.knownConflicts = [...plan.remaining];
  proposal.limits = [...base.limits.filter(n => !n.includes('transition') && !n.includes('六层')), ...plan.notes];
  return proposal;
}
