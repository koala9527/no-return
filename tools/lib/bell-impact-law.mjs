// Prescribed single-axis candidate contact law. No mass, energy or sound model.
const finite = Number.isFinite;
const positive = n => finite(n) && n > 0;
const compiled = new WeakSet();

/** Durations are milliseconds; distance and speed use world units and seconds. */
export function compileImpactLaw(input) {
  const { distanceWorld: D, approachMs, returnMs, incomingSpeedWorldPerSecond: incoming,
    restitution } = input ?? {};
  if (![D, approachMs, returnMs, incoming].every(positive)
    || !finite(restitution) || restitution < 0 || restitution > 1) {
    throw new Error('Invalid impact-law distance, duration, incoming speed or restitution [0,1]');
  }
  const approachSeconds = approachMs / 1000, returnSeconds = returnMs / 1000;
  const durationMs = approachMs + returnMs, rebound = restitution * incoming;
  const approachRatio = incoming * approachSeconds / D, returnRatio = rebound * returnSeconds / D;
  const approachScale = D / approachSeconds, returnScale = D / returnSeconds;
  // Hermite derivatives factor into nonnegative terms exactly for ratios0..3.
  // Above3 approach first moves backwards, or retreat overshoots the origin.
  if (![approachSeconds, returnSeconds, durationMs, approachScale, returnScale, approachRatio].every(positive)
    || durationMs <= approachMs || durationMs <= returnMs
    || !finite(returnRatio) || returnRatio < 0 || approachRatio > 3 || returnRatio > 3) {
    throw new Error('Impact law is unrepresentable or overshoots the monotone [0,D] path');
  }
  // For ratio r, normalized speed is (6-2r)u+(3r-6)u².
  // Inspect its stationary point as well as endpoints, without time sampling.
  const peak = (ratio, scale) => {
    const u = ratio < 1.5 ? (3 - ratio) / (3 * (2 - ratio)) : 1;
    return { u, speed: scale * u * (2 * (3 - ratio) * (1 - u) + ratio * u) };
  };
  const a = peak(approachRatio, approachScale), r = peak(returnRatio, returnScale);
  if (![a.speed, r.speed].every(positive)) throw new Error('Unrepresentable continuous speed bound');
  const bounds = Object.freeze({ minDisplacementWorld: 0, maxDisplacementWorld: D,
    maxApproachSpeedWorldPerSecond: a.speed, maxReturnSpeedWorldPerSecond: r.speed,
    maxSpeedWorldPerSecond: Math.max(a.speed, r.speed),
    approachPeakTimeMs: a.u * approachMs, returnPeakTimeMs: approachMs + (1 - r.u) * returnMs,
    approachMonotone: true, returnMonotone: true });
  const law = Object.freeze({ distanceWorld: D, approachMs, returnMs, durationMs,
    incomingSpeedWorldPerSecond: incoming, restitution, reboundSpeedWorldPerSecond: rebound,
    approachRatio, returnRatio, approachScale, returnScale, bounds });
  compiled.add(law); return law;
}

function check(law, ...times) {
  if (!compiled.has(law) || !times.every(finite)) throw new Error('Expected compiled impact law and finite time');
}

/**
 * Clamps time to [0,durationMs]. Contact is right-continuous: at approachMs,
 * displacement is D and velocity is already -restitution*incoming (phase return).
 * Before contact the limiting velocity is incoming >0, never smoothstep end0.
 */
export function sampleImpactLaw(law, timeMs) {
  check(law, timeMs);
  const t = Math.max(0, Math.min(law.durationMs, timeMs));
  if (t === law.durationMs) return { displacementWorld: 0, velocityWorldPerSecond: 0, phase: 'complete' };
  if (t === law.approachMs) return { displacementWorld: law.distanceWorld,
    velocityWorldPerSecond: -law.reboundSpeedWorldPerSecond, phase: 'return' };
  const retreat = t > law.approachMs;
  // Return is the time reversal of the same Hermite family. Its initial speed
  // is negative rebound, final speed0 and final position0.
  const u = retreat ? (law.durationMs - t) / law.returnMs : t / law.approachMs;
  const ratio = retreat ? law.returnRatio : law.approachRatio;
  const scale = retreat ? law.returnScale : law.approachScale;
  const fraction = u * u * ((3 - ratio) * (1 - u) + u);
  return { displacementWorld: law.distanceWorld * Math.max(0, Math.min(1, fraction)),
    velocityWorldPerSecond: (retreat ? -1 : 1) * scale * u * (2 * (3 - ratio) * (1 - u) + ratio * u),
    phase: retreat ? 'return' : 'approach' };
}

/** One event for a forward interval (fromMs,toMs] crossing contact; otherwise null. */
export function contactEvent(law, fromMs, toMs) {
  check(law, fromMs, toMs);
  if (toMs < fromMs) throw new Error('Contact crossing requires a forward time interval');
  if (!(fromMs < law.approachMs && toMs >= law.approachMs)) return null;
  return { kind: 'prescribed-kinematic-contact', timeMs: law.approachMs, displacementWorld: law.distanceWorld,
    incomingVelocityWorldPerSecond: law.incomingSpeedWorldPerSecond,
    outgoingVelocityWorldPerSecond: -law.reboundSpeedWorldPerSecond };
}
