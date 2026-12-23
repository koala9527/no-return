import assert from 'node:assert/strict';
import test from 'node:test';
import { compileImpactLaw, sampleImpactLaw, contactEvent } from '../../tools/lib/bell-impact-law.mjs';

const close = (actual, expected, tolerance = 1e-9) => assert.ok(Number.isFinite(actual)
  && Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const input = { distanceWorld: 17.638, approachMs: 800, returnMs: 800,
  incomingSpeedWorldPerSecond: 30, restitution: .25 };

test('requested Hermite values and analytic derivatives have nonzero incoming contact velocity', () => {
  const law = compileImpactLaw(input);
  // At u=1/2: h01=1/2, h11=-1/8; retreat h00=1/2,h10=1/8.
  close(sampleImpactLaw(law, 400).displacementWorld, 17.638 / 2 - 30 * .8 / 8);
  close(sampleImpactLaw(law, 400).velocityWorldPerSecond, 1.5 * 17.638 / .8 - .25 * 30);
  close(sampleImpactLaw(law, 1200).displacementWorld, 17.638 / 2 - 7.5 * .8 / 8);
  close(sampleImpactLaw(law, 1200).velocityWorldPerSecond, -1.5 * 17.638 / .8 + .25 * 7.5);
  assert.deepEqual(sampleImpactLaw(law, 0), { displacementWorld: 0, velocityWorldPerSecond: 0, phase: 'approach' });
  const contact = sampleImpactLaw(law, 800);
  assert.deepEqual(contact, { displacementWorld: 17.638, velocityWorldPerSecond: -7.5, phase: 'return' });
  const epsMs = 1e-5, left = sampleImpactLaw(law, 800 - epsMs), right = sampleImpactLaw(law, 800 + epsMs);
  close(left.velocityWorldPerSecond, 30, 1e-5); close(right.velocityWorldPerSecond, -7.5, 1e-5);
  close(left.displacementWorld, contact.displacementWorld, 1e-6);
  close(right.displacementWorld, contact.displacementWorld, 1e-6);
  close((contact.displacementWorld - left.displacementWorld) / (epsMs / 1000), 30, 1e-5);
  assert.deepEqual(sampleImpactLaw(law, 1600), { displacementWorld: 0, velocityWorldPerSecond: 0, phase: 'complete' });
  assert.deepEqual(sampleImpactLaw(law, -100), sampleImpactLaw(law, 0));
  assert.deepEqual(sampleImpactLaw(law, 1e6), sampleImpactLaw(law, 1600));
});

test('continuous maximum speed uses analytic interior extrema, including faster middle retreat', () => {
  // D=1,T=1,vEnd=1 => approach x=2t²-t³, v=4t-3t²,
  // peak4/3 at2/3. Restitution0 => return v=-6t+6t², peak1.5 at1/2.
  const law = compileImpactLaw({ distanceWorld: 1, approachMs: 1000, returnMs: 1000,
    incomingSpeedWorldPerSecond: 1, restitution: 0 });
  close(law.bounds.maxApproachSpeedWorldPerSecond, 4 / 3);
  close(law.bounds.approachPeakTimeMs, 2000 / 3);
  close(law.bounds.maxReturnSpeedWorldPerSecond, 1.5); close(law.bounds.returnPeakTimeMs, 1500);
  close(law.bounds.maxSpeedWorldPerSecond, 1.5);
  close(sampleImpactLaw(law, 2000 / 3).velocityWorldPerSecond, 4 / 3);
  close(sampleImpactLaw(law, 1500).velocityWorldPerSecond, -1.5);
  // No discrete sampling oracle: these polynomial identities prove bounds on0..1.
  // 4/3-(4u-3u²)=3(u-2/3)²; 1.5-(6u-6u²)=6(u-1/2)².
  const asymmetric = compileImpactLaw({ distanceWorld: 1, approachMs: 1000, returnMs: 2000,
    incomingSpeedWorldPerSecond: 1, restitution: .5 });
  // Retreat distance=1 with initial speed.5 over2s: time-reversed same cubic,
  // hence max speed(4/3)/2 and peak one third of the way through return.
  close(asymmetric.bounds.maxReturnSpeedWorldPerSecond, 2 / 3);
  close(asymmetric.bounds.returnPeakTimeMs, 1000 + 2000 / 3);
  const actual = compileImpactLaw(input);
  assert.ok(actual.bounds.maxReturnSpeedWorldPerSecond > actual.reboundSpeedWorldPerSecond);
  close(sampleImpactLaw(actual, actual.bounds.returnPeakTimeMs).velocityWorldPerSecond,
    -actual.bounds.maxReturnSpeedWorldPerSecond);
});

test('monotone boundary ratio3 yields exact cubics without exceedingD; next larger ratios reject', () => {
  const law = compileImpactLaw({ distanceWorld: 1, approachMs: 1000, returnMs: 1000,
    incomingSpeedWorldPerSecond: 3, restitution: 1 });
  // At the acceptance boundary approach=u³ and return=(1-u)³.
  for (const u of [0, .125, .25, .5, .75, .875]) {
    const a = sampleImpactLaw(law, u * 1000), r = sampleImpactLaw(law, 1000 + u * 1000);
    close(a.displacementWorld, u ** 3); close(a.velocityWorldPerSecond, 3 * u ** 2);
    close(r.displacementWorld, (1 - u) ** 3); close(r.velocityWorldPerSecond, -3 * (1 - u) ** 2);
    assert.ok(a.displacementWorld >= 0 && a.displacementWorld <= 1);
    assert.ok(r.displacementWorld >= 0 && r.displacementWorld <= 1);
  }
  close(law.bounds.maxSpeedWorldPerSecond, 3); close(law.bounds.approachPeakTimeMs, 1000);
  close(law.bounds.returnPeakTimeMs, 1000);
  assert.equal(law.bounds.approachMonotone, true); assert.equal(law.bounds.returnMonotone, true);
  assert.throws(() => compileImpactLaw({ ...input, distanceWorld: 1, approachMs: 1000,
    returnMs: 1000, incomingSpeedWorldPerSecond: 3.00000001, restitution: 0 }), /overshoot/);
  assert.throws(() => compileImpactLaw({ ...input, distanceWorld: 1, approachMs: 1000,
    returnMs: 3000.00001, incomingSpeedWorldPerSecond: 1, restitution: 1 }), /overshoot/);
});

test('contact crossing interval emits once across adjacent frames, even when an entire cycle is skipped', () => {
  const law = compileImpactLaw(input), event = contactEvent(law, 790, 800);
  assert.deepEqual(event, { kind: 'prescribed-kinematic-contact', timeMs: 800, displacementWorld: 17.638,
    incomingVelocityWorldPerSecond: 30, outgoingVelocityWorldPerSecond: -7.5 });
  assert.equal(contactEvent(law, 780, 790), null); assert.equal(contactEvent(law, 800, 810), null);
  assert.equal(contactEvent(law, 800, 800), null); assert.equal(contactEvent(law, 0, 0), null);
  assert.deepEqual(contactEvent(law, -100, 3000), event);
  assert.equal(contactEvent(law, 1600, 3000), null);
  event.timeMs = -1; assert.equal(contactEvent(law, 790, 800).timeMs, 800);
});

test('invalid parameters and times reject; compiled coefficients/bounds are immutable and neverNaN', () => {
  for (const key of ['distanceWorld', 'approachMs', 'returnMs', 'incomingSpeedWorldPerSecond']) {
    for (const value of [0, -1, NaN, Infinity, '1', null]) assert.throws(() => compileImpactLaw({ ...input, [key]: value }));
  }
  for (const restitution of [-.1, 1.1, NaN, Infinity, undefined]) assert.throws(() => compileImpactLaw({ ...input, restitution }));
  for (const bad of [null, {}, { ...input, approachMs: Number.MIN_VALUE },
    { ...input, returnMs: Number.MIN_VALUE }, { ...input, approachMs: Number.MAX_VALUE, returnMs: Number.MAX_VALUE },
    { distanceWorld: 1, approachMs: 1e100, returnMs: 1000, incomingSpeedWorldPerSecond: 1e-98, restitution: 0 }]) {
    assert.throws(() => compileImpactLaw(bad));
  }
  const supplied = { ...input }, law = compileImpactLaw(supplied); supplied.distanceWorld = 999;
  assert.equal(law.distanceWorld, 17.638); assert.ok(Object.isFrozen(law)); assert.ok(Object.isFrozen(law.bounds));
  assert.throws(() => { law.bounds.maxDisplacementWorld = Infinity; });
  for (const t of [NaN, Infinity, -Infinity, '800', null]) {
    assert.throws(() => sampleImpactLaw(law, t)); assert.throws(() => contactEvent(law, 0, t));
  }
  assert.throws(() => contactEvent(law, 900, 800)); assert.throws(() => sampleImpactLaw({}, 0));
  assert.throws(() => contactEvent(input, 0, 900));
  for (const t of [0, 400, 800, 1200, 1600]) {
    const s = sampleImpactLaw(law, t);
    assert.ok(Number.isFinite(s.displacementWorld) && Number.isFinite(s.velocityWorldPerSecond));
    assert.ok(s.displacementWorld >= law.bounds.minDisplacementWorld && s.displacementWorld <= law.bounds.maxDisplacementWorld);
  }
});
