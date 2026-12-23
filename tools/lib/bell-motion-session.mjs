import { sampleBellMotion, inspectBellExposure, headTouchesActor } from './bell-mechanism-study.mjs';

// Real-time candidate walking with a single independent mechanism clock.
// Exposure is a conservative diagnostic, never a combat/death/clearance verdict.
export function createBellMotionSession(interiorStudy, motion, halfSizeWorld = 22, inspectAssembly = null) {
  if (inspectAssembly !== null && typeof inspectAssembly !== 'function') throw new Error('Invalid assembly inspector');
  const stepMs = 1000 / 60;
  let accumulator = 0, clockMs = 0, running = false, paused = false, steps = 0;
  let exposureSteps = 0, exactEndpointSteps = 0, exposure = null, crossings = [], recentExposure = [];
  let assemblyExposure = null, assemblyExposureSteps = 0, recentAssemblyExposure = [];
  const asActor = state => ({ layerId: state.layerId, position: [state.position.x, state.position.y], halfSizeWorld });
  const snapshot = () => {
    const actor = interiorStudy.snapshot();
    return { ...actor, clockMs, motionRunning: running, paused, steps, fixedStepMs: stepMs,
      mechanism: sampleBellMotion(motion, clockMs), exactContact: headTouchesActor(motion, clockMs, asActor(actor)),
      exposureSteps, exactEndpointSteps, lastExposure: exposure ? structuredClone(exposure) : null,
      assemblyExposureSteps, lastAssemblyExposure: assemblyExposure ? structuredClone(assemblyExposure) : null,
      recentAssemblyExposure: structuredClone(recentAssemblyExposure),
      assemblyDiagnosticsConfigured: inspectAssembly !== null,
      crossingsWithTime: structuredClone(crossings), recentExposure: structuredClone(recentExposure),
      productionApproved: false, diagnosticOnly: true };
  };
  const reset = () => {
    interiorStudy.reset(); accumulator = 0; clockMs = 0; running = false; paused = false; steps = 0;
    exposureSteps = 0; exactEndpointSteps = 0; exposure = null; crossings = []; recentExposure = [];
    assemblyExposure = null; assemblyExposureSteps = 0; recentAssemblyExposure = [];
    return snapshot();
  };
  const startMotion = () => {
    // Explicit experiment control; never called on layer entry/exit or exposure.
    clockMs = 0; running = true; paused = false; accumulator = 0;
    exposureSteps = 0; exactEndpointSteps = 0; exposure = null; recentExposure = [];
    assemblyExposure = null; assemblyExposureSteps = 0; recentAssemblyExposure = [];
    return snapshot();
  };
  const setPaused = value => { paused = !!value; accumulator = 0; return snapshot(); };
  const advance = (direction, elapsedMs) => {
    if (!direction || ![direction.x, direction.y, elapsedMs].every(Number.isFinite) || elapsedMs < 0) throw new Error('Invalid session step');
    if (paused) return snapshot();
    // Ignore excess wall time after a suspended/background frame; do not leap
    // ahead and miss a hazard. UI separately pauses on blur/visibility loss.
    accumulator += Math.min(elapsedMs, 250);
    while (accumulator + 1e-9 >= stepMs) {
      accumulator = Math.max(0, accumulator - stepMs);
      const before = interiorStudy.snapshot(), timeBefore = clockMs;
      const after = interiorStudy.move(direction, stepMs);
      if (running) {
        clockMs = Math.min(motion.durationMs, clockMs + stepMs);
        if (clockMs >= motion.durationMs) running = false;
      }
      steps++;
      exposure = inspectBellExposure(motion, timeBefore, clockMs, asActor(before), asActor(after));
      assemblyExposure = inspectAssembly?.(timeBefore, clockMs, exposure.actorEnvelope) ?? null;
      if (assemblyExposure?.possibleExposure) {
        assemblyExposureSteps++;
        if (recentAssemblyExposure.length === 24) recentAssemblyExposure.shift();
        recentAssemblyExposure.push({ fromMs: timeBefore, toMs: clockMs, layerFrom: before.layerId, layerTo: after.layerId,
          positionFrom: before.position, positionTo: after.position, componentIds: structuredClone(assemblyExposure.componentIds ?? []),
          kind: assemblyExposure.kind ?? 'caller-supplied-conservative-diagnostic' });
      }
      if (exposure.possibleExposure) {
        exposureSteps++;
        if (recentExposure.length === 24) recentExposure.shift();
        recentExposure.push({ fromMs: timeBefore, toMs: clockMs, layerFrom: before.layerId, layerTo: after.layerId,
          positionFrom: before.position, positionTo: after.position, exactEndpoints: exposure.exactEndpointContacts });
      }
      if (exposure.exactEndpointContacts.from || exposure.exactEndpointContacts.to) exactEndpointSteps++;
      if (after.layerId !== before.layerId) crossings.push({ from: before.layerId, to: after.layerId,
        timeBefore, timeAfter: clockMs, positionBefore: before.position, positionAfter: after.position,
        exposure: exposure.possibleExposure, assemblyExposure: assemblyExposure?.possibleExposure ?? null });
    }
    return snapshot();
  };
  return { snapshot, advance, startMotion, setPaused, reset };
}
