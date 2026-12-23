// Reproducible authoring, only the new v8 plan. No old input writes.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const dir = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = name => JSON.parse(fs.readFileSync(dir + name + '.json'));
const v7 = read('bell-sequence-v7'), base = read('direct-release-v6'), profile = read('bell-character-profile-v6');
const S = profile.worldPerImage, Y = 607 - 15 / S, strikeY = 573.78671875 + 52 / S;
const p = {
  schemaVersion: 1, id: 'bell-rescue-v8', date: '2026-12-01', status: 'proposal-not-approved', userReview: 'pending', artReview: 'pending', productionApproved: false,
  profileId: profile.id, worldPerImage: S, startMs: 9000, durationMs: 47000,
  units: { xy: '1254-source-image-px', z: 'world-up', lengths: 'world', time: 'global-ms-including-v7' },
  integration: {
    compile: 'compileBellRescueV8(plan, compiledFrozenProfile, v7PlanJSON, directReleaseV6PlanJSON)',
    sample: 'sampleBellRescueV8(model, globalTimeMs)',
    environment: 'Use rescue environment from0ms, not a scene switch at9000. Overlay Parfit finite player and SAME-ID sheath state at same global time, preserving new v8 installation/335 baseline IDs/key. Never substitute rescue inheritedV7EnvelopeOnly player for Parfit body.',
    rendering: 'ramp-prism.vertices are true slope material; conservative bounds must not be filled as solid stairs. Keep hollow bell and box-with-bore semantics. Capsule material uses centerline/radius, not solid AABB.',
    timing: 'External deterministic one clock; sampler pure/clamped, no auto play/replay. Rescue phases begin9000, end47000. No production events.'
  },
  sourceBindings: ['design/narrative/01-blood-night.md', 'tools/lib/bell-sequence-v7.mjs', 'tools/lib/bell-character-profile.mjs',
    'tools/lib/bell-direct-release.mjs', 'tools/lib/bell-assembly-study.mjs', 'tools/lib/bell-mechanism-study.mjs',
    ...['bell-sequence-v7', 'bell-character-profile-v6', 'direct-release-v6'].map(n => dir + n + '.json')]
    .map(path => ({ path, sha256: createHash('sha256').update(fs.readFileSync(path)).digest('hex') })),
  installation: {
    basis: 'new-v8-installation-hypothesis-present-from-time-zero; NOT a 9000ms teleport; old sources unchanged',
    bellCenterImage: [949, 573.78671875], bellTranslationImage: [949 - 964.1420289760387, 0],
    yokeCrossbarCenterZWorld: 554, yokePostTopZWorld: 554, hangerEndZWorld: 550,
    reason: 'Old bell X964.142 cannot receive the X949 YZ-plane head. Raise existing yoke beam (same4 radius) from354 to554 because the moving north brace crosses its Y during the northward carriage stroke. Preserve both posts and lengthen same hanger. Old v7 result is not a certificate for this changed installation.',
    unchanged: ['all original four columns/rails/deck/stair', 'seat', 'cradle retained at original position, unused', 'plate/current slot/receiver/rest/full retained sheath', 'same head/rope/guide/link/ties/braces/crossbar/rack IDs'],
  },
  motion: structuredClone(v7.motion),
  character: {
    initialRoot: [...v7.npc.root], riseRoot: [949, v7.npc.root[1] + 16 / S, 248],
    riseEndMs: 10800, gaitPelvisHeightWorld: 52, footLiftWorld: 24, footLiftRampFraction: .12,
    pillarRoot: [978.4, 602, 240], pillarHand: [984 - 3 / S, 608.7, 319], pillarHandIndex: 0,
    pillarId: 'bell-half-column-se', carryRootStart: [959, Y, 240], carryFacingDegrees: 180,
    carryTorsoPitchDegrees: Math.asin(8 / 24) * 180 / Math.PI,
    carryRootHeadOffsetWorld: [10 * S, -15, -60],
    carryGrip: { handIndex: 1, componentId: 'permanent-handle-0', tangentWorld: 26, palmCenterOffsetWorld: [5,0,0], note: 'Hand radius3 externally tangent to handle radius2; wrist/forearm endpoint stays outside material instead of put at shaft centerline.' },
    cradlePalm: { handIndex: 0, headOffsetWorld: [22, 0, -Math.sqrt(23 * 23 - 22 * 22)], contact: 'radius3 palm externally tangent to same radius20 head; no penetration exemption' },
    fullMovementSizeWorld: 40, fixedBonesWorld: { arms: [20, 18], legs: [24, 32] },
    gaitMeaning: 'Authored alternating feet; XY smoothstep each step. Lift24*min(smooth(u/.12),smooth((1-u)/.12)): early lift/high traverse/late lower, closing real fixed receiver corner witness retained in bell-rescue-v8-foot-red-01. At least one finite sole remains supported. On ramp pelvis bends by6*abs(normalY), foot tilts to source plane and ankle is4world along normal. No bone or body size change; not locomotion input or load approval.',
  },
  walks: [
    { id: 'to-pillar', fromMs: 10800, toMs: 15200, facingDegrees: 90, waypoints: [[949, v7.npc.root[1] + 16 / S], [949,594.8], [949,599], [949, 601], [978.4, 602]] },
    { id: 'to-hammer', fromMs: 18700, toMs: 21100, facingDegrees: 90, waypoints: [[978.4, 602], [961, 601.5], [959, Y]] },
    { id: 'down-stair', fromMs: 36700, toMs: 40000, facingDegrees: 90, waypoints: [[959, Y], [959, 606.2], [959,610], [959, 646]] },
    { id: 'return-stair', fromMs: 40700, toMs: 44000, facingDegrees: 270, waypoints: [[959, 646], [959,610], [959, 606.2], [959, Y]] },
  ],
  carry: { fromMs: 23900, strikeMs: 27900, returnStartMs: 28300, returnEndMs: 32300,
    footLandingsY: [601, 598.7, 597.2, 592.9, 591.8, 587.5, strikeY - 15 / S + 7 / S, strikeY - 15 / S - 7 / S],
    note: 'Alternating side0/1 northward footfalls avoid receiver/rest Y594.8..596.2. Root is exact midpoint of soles; pivot slide follows same root center. Return exactly reverses footfall schedule. No separate head proxy.' },
  contact: { headId: 'head', bellId: 'bell-lower-band', atMs: 27900, holdEndMs: 28300, headCenterAtContact: [949, strikeY, 300],
    meaning: 'One prescribed tangent arrival/short hold/retreat. No sound, damage, restitution or third-bell gameplay event emitted; no independent force prerequisite imposed.' },
  playerOccupancy: {
    status: 'coordination-proposal-pending-Parfit', initialAnchor: [965, 601.5, 240],
    requestedYieldRoute: [{ timeMs: 9000, position: [965, 601.5, 240] }, { timeMs: 10500, position: [974, 601.5, 240] }, { timeMs: 12500, position: [974, 583, 240] },
      { timeMs: 36100, position: [974, 583, 240] }, { timeMs: 39000, position: [973, 600, 240] }, { timeMs: 47000, position: [973, 600, 240] }],
    rule: 'Rescue emits reservation/request only. Main must consume Parfit finite player, not substitute these points for an approved pose. Full44 vs full40 and finite bodies need joint review. v7 pre9000 dodges not inherited.'
  },
  key: { id: 'v8-side-door-key', radiusWorld: 1, lengthWorld: 7, reachStartMs: 44000, inHandMs: 44800, releaseMs: 45300, arrivalMs: 46100,
    target: [970, 601, 314], arcHeightWorld: 12, handIndex: 0,
    note: 'Visible small finite key from belt to hand then deterministic arch; arrival is target, not player catch/inventory reward. Key target pending player contract.' },
  phases: [
    ['rise-from-actual-v7-feet', 9000, 10800], ['approach-real-pillar', 10800, 15200], ['reach-pillar', 15200, 16000], ['shared-downhill-look', 16000, 18000],
    ['release-pillar', 18000, 18700], ['approach-returning-hammer', 18700, 21100], ['raise-to-carry-height', 21100, 21900], ['take-same-handle-and-cradle', 21900, 22900],
    ['wait-steady', 22900, 23900], ['send-once', 23900, 27900], ['one-bell-contact', 27900, 28300], ['return-same-assembly', 28300, 32300],
    ['steady-return', 32300, 33300], ['release-carry-contact', 33300, 34100], ['suspended-stow', 34100, 36100], ['turn-to-stair', 36100, 36700],
    ['run-down-existing-stair', 36700, 40000], ['turn-back', 40000, 40700], ['run-back', 40700, 44000], ['reach-key', 44000, 44800],
    ['offer-key', 44800, 45300], ['throw-key-candidate', 45300, 46100], ['end-hold', 46100, 47000],
  ].map(([id, fromMs, toMs]) => ({ id, fromMs, toMs })),
  remaining: [
    'New installation and finite bodies require v8 review; v7/v6 passes do not transfer.',
    'Shared look is head/body orientation target, no live mountain/other NPC scene.',
    'Literal across-the-hammer two-person composition and immediate catch-of-pillar timing are not jointly closed. NPC reaches real southeast pillar only after explicit walking; do not label source103 fully reproduced.',
    'Player yield/catch/post-v7 hand-release contract pending; suggested positions are not fabricated approval.',
    'Suspended stow uses same rope/guide at45degrees, not the unused old cradle. Seat is not reset or hidden.',
    'Key is visual candidate; no production inventory/sound/combat outcome.',
    'Surface foothold/capsule checks are geometry, not load/skin/joint-limit approval. No dynamics requirement added.',
  ],
  retainedFailures: [
    { evidence: 'bell-rescue-v8-author-01/result.json', meaning: 'Original run: actual rail/forearm collisions, IK reach and full-sole support failures. Some old slab-box hits were conservative ramp envelope, not actual ramp material; retained literally.' },
    { evidence: 'bell-rescue-v8-author-02/result.json', meaning: 'Two remaining finite leg/south rail collisions; final route moves west before turning into head approach.' },
    { evidence: 'bell-rescue-v8-foot-red-01.stdout.txt', meaning: 'After provisional run04 PASS with unresolved foot/receiver pair, strict point inside foot and receiver material at25980/26000 confirmed RED. Corrected lift phase retains foot size,24world height,all fixed geometry and same motion XY.' }
  ],
};
const keys = structuredClone(v7.motion.keyframes);
const pushKey = (timeMs, angleDegrees, pivotHeightWorld, slideWorld = 0) => keys.push({ id: `v8-${timeMs}`, timeMs, angleDegrees, pivotHeightWorld, slideWorld });
pushKey(18000, 45, 420); pushKey(21100, 0, 420); pushKey(21900, 0, 440); pushKey(23900, 0, 440);
let feet = [Y + 7 / S, Y - 7 / S]; const forward = [];
for (let i = 0; i < p.carry.footLandingsY.length; i++) {
  const previous = [...feet]; feet[i % 2] = p.carry.footLandingsY[i];
  const timeMs = 23900 + 500 * (i + 1), slide = (Y - (feet[0] + feet[1]) / 2) * S;
  forward.push({ previous, feet: [...feet] }); pushKey(timeMs, 0, 440, slide);
}
pushKey(28300, 0, 440, keys.at(-1).slideWorld);
for (let i = 7; i >= 0; i--) { const f = forward[i].previous; pushKey(28300 + (8 - i) * 500, 0, 440, (Y - (f[0] + f[1]) / 2) * S); }
pushKey(33300, 0, 440); pushKey(34100, 0, 440); pushKey(36100, 45, 420); pushKey(47000, 45, 420);
p.motion.keyframes = keys; p.motion.pivotFormula = '[949,607-slideWorld/S,pivotHeightWorld]';
p.motion.revisionNote = 'Frozen v7 0..9000 motion prefix, then return/height440/same assembly north slide to one tangent bell contact/reverse/stow. No phantom independent head.';
delete p.motion.peakAngularSpeedDegreesPerSecond;
p.motion.interpolation = 'smoothstep each key; carry root equals midpoint of finite stance/swing sole XY and shares slide keys';
p.motion.basis = 'new-v8-full-story-kinematic-candidate';
fs.writeFileSync(dir + 'bell-rescue-v8.json', JSON.stringify(p, null, 2) + '\n');
console.log(JSON.stringify({ path: dir + 'bell-rescue-v8.json', durationMs: p.durationMs, contact: p.contact, keyCount: keys.length }));
