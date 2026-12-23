// Independent, bounded v4 review. No edits to frozen plans or implementation.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { compileImpactLaw, sampleImpactLaw, contactEvent } from '../../../../tools/lib/bell-impact-law.mjs';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from '../../../../tools/lib/bell-held-geometry.mjs';
import { sampleBellAssembly } from '../../../../tools/lib/bell-assembly-study.mjs';

const dir = 'tasks/campaign-refactor/evidence/2026-12-01/', stem = `${dir}bell-v4-impact-review`;
for (const suffix of ['json', 'md']) assert.equal(existsSync(`${stem}.${suffix}`), false, 'Never overwrite review evidence');
const hash = path => ({ path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') });
const sources = [`${dir}bell-held-strike-v4.json`, `${dir}bell-mechanism-v2.json`,
  `${dir}bell-held-strike-v3-evidence/03-exact-result.json`, 'tools/lib/bell-impact-law.mjs',
  'tools/lib/bell-held-geometry.mjs', 'tools/lib/bell-assembly-study.mjs', 'tools/lib/bell-mechanism-study.mjs'];
const before = sources.map(hash), p = JSON.parse(readFileSync(sources[0])), baseline = JSON.parse(readFileSync(sources[1]));
assert.equal(before[0].sha256, '59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c');
const old = JSON.parse(readFileSync(sources[2])), S = p.coordinates.worldPerImage;
const o = p.clips.post.impactOverride, theta = 32 * Math.PI / 180, L = baseline.motion.ropeLengthWorld;
const R = baseline.motion.headRadiusWorld, startY = 588, headX = 949 + L * Math.sin(theta) / S;
const headZ = 428 - L * Math.cos(theta), bellXY = p.bell.centerImage;
const D = o.distanceWorld, T = o.approachMs / 1000, U = o.returnMs / 1000, v = o.incomingSpeedWorldPerSecond;
const a = v * T / D, b = o.restitution * v * U / D;
assert.ok(a > 0 && a <= 3 && b >= 0 && b <= 3);
assert.ok(Math.abs(headX - bellXY[0]) < 1e-10);
const startRadial = (startY - bellXY[1]) * S, contactRadial = startRadial - D;
assert.ok(Math.abs(contactRadial - 52) < 1e-10);
const near = (x, y, tolerance = 1e-8) => assert.ok(Math.abs(x - y) <= tolerance, `${x} != ${y}`);

// Exact meridional solid distance for a surface of revolution. A 3D nearest
// material point shares the query azimuth; minimize Euclidean distance in(r,z).
// Closed polygon edges include inner/outer surfaces and finite annular ends.
function polygonDistance(point, vertices) {
  let inside = false, minimum = Infinity, closest = null;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const q = vertices[j], r = vertices[i], delta = r.map((x, k) => x - q[k]);
    if ((q[1] > point[1]) !== (r[1] > point[1])
      && point[0] < (r[0] - q[0]) * (point[1] - q[1]) / (r[1] - q[1]) + q[0]) inside = !inside;
    const t = Math.max(0, Math.min(1, delta.reduce((sum, x, k) => sum + x * (point[k] - q[k]), 0)
      / delta.reduce((sum, x) => sum + x * x, 0)));
    const candidate = q.map((x, k) => x + t * delta[k]);
    const distance = Math.hypot(...candidate.map((x, k) => x - point[k]));
    if (distance < minimum) { minimum = distance; closest = candidate; }
  }
  return { distance: inside ? 0 : minimum, nearestMeridian: inside ? point : closest };
}
const lower = p.bell.lowerBand, shoulder = p.bell.shoulderFrustum, crown = p.bell.crown;
const sections = [
  ['lowerBand', [[lower.innerRadiusWorld, lower.zWorld[0]], [lower.outerRadiusWorld, lower.zWorld[0]],
    [lower.outerRadiusWorld, lower.zWorld[1]], [lower.innerRadiusWorld, lower.zWorld[1]]]],
  ['shoulder', [[shoulder.innerRadiusWorld[0], shoulder.zWorld[0]], [shoulder.outerRadiusWorld[0], shoulder.zWorld[0]],
    [shoulder.outerRadiusWorld[1], shoulder.zWorld[1]], [shoulder.innerRadiusWorld[1], shoulder.zWorld[1]]]],
  ['crown', [[0, crown.zWorld[0]], [crown.radiusWorld, crown.zWorld[0]],
    [crown.radiusWorld, crown.zWorld[1]], [0, crown.zWorld[1]]]],
];
const shell = sections.map(([section, polygon]) => {
  const nearest = polygonDistance([contactRadial, headZ], polygon);
  return { section, meridianPolygon: polygon, minimumCenterDistanceWorld: nearest.distance,
    minimumSphereClearanceWorld: nearest.distance - R, nearestMeridian: nearest.nearestMeridian,
    attainedAtPostMs: o.contactMs,
    continuousArgument: 'For all material radii<=32 and path rho>=52 at fixedZ, squared distance to each material point increases with rho. Monotone approach/retreat therefore attain minima at contact, without time sampling.' };
});
near(shell[0].minimumSphereClearanceWorld, 0);
assert.ok(shell[1].minimumSphereClearanceWorld > 1 && shell[2].minimumSphereClearanceWorld > 20);
near(p.bell.strikeFace.point[1], bellXY[1] + 32 / S);
near(p.bell.strikeFace.headCenterAtContact[1], startY - D / S);
near(p.bell.strikeFace.point[2], headZ);

// Whole pre/core/post head path: simple separating half-spaces outside the
// send interval. Read/verify every key, then use monotone smoothstep range bounds.
const pre = p.clips.pre.keyframes, core = baseline.motion.keyframes, post = p.clips.post.keyframes;
const yAt = k => baseline.motion.pivotImage[1] - k.slideWorld / S;
for (const k of pre) assert.ok(yAt(k) >= 588 - 1e-10);
for (const k of core.filter(k => k.timeMs <= 8200)) assert.ok(yAt(k) >= 600 - 1e-10);
for (const k of core.filter(k => k.timeMs >= 8200)) assert.equal(k.pivotHeightWorld, 560);
for (const k of post.filter(k => k.timeMs <= 3600)) assert.equal(k.pivotHeightWorld, 560);
for (const k of post.filter(k => k.timeMs >= 3600 && (k.timeMs <= 7600 || k.timeMs >= 9400))) near(yAt(k), 588);
// z>=pivotZ-L is valid for any swing angle: no trigonometric sampling needed.
const entireHeadTimeline = [
  { clip: 'pre', intervalMs: [0, 5700], separatingAxis: 'Y', sphereShellClearanceLowerBoundWorld: startRadial - 32 - R },
  { clip: 'core', intervalMs: [0, 8200], separatingAxis: 'Y', sphereShellClearanceLowerBoundWorld: (600 - bellXY[1]) * S - 32 - R },
  { clip: 'core', intervalMs: [8200, 13300], separatingAxis: 'Z', sphereShellClearanceLowerBoundWorld: 560 - L - crown.zWorld[1] - R },
  { clip: 'post', intervalMs: [0, 3600], separatingAxis: 'Z', sphereShellClearanceLowerBoundWorld: 560 - L - crown.zWorld[1] - R },
  { clip: 'post', intervalMs: [3600, 7600], separatingAxis: 'Y', sphereShellClearanceLowerBoundWorld: startRadial - 32 - R },
  { clip: 'post', intervalMs: [7600, 9400], separatingAxis: 'exact meridian minima', minimumClearancesBySection: shell.map(s => [s.section, s.minimumSphereClearanceWorld]) },
  { clip: 'post', intervalMs: [9400, 11200], separatingAxis: 'Y', sphereShellClearanceLowerBoundWorld: startRadial - 32 - R },
];
entireHeadTimeline.filter(x => x.sphereShellClearanceLowerBoundWorld !== undefined)
  .forEach(x => assert.ok(x.sphereShellClearanceLowerBoundWorld > 0));

// Consumer interface check, separate from independent geometry oracle above.
// These finite comparisons are NOT a continuous whole-assembly collision proof.
const law = compileImpactLaw(o), g = compileBellHeldGeometry(p, baseline);
const original = sampleBellAssembly(g.clips.post.assembly, o.startMs);
const heldBase = sampleBellHeldGeometry(g, 'post', o.startMs), interfaces = [];
for (const t of [7600, 8000, 8400, 8600, 9200, 9400]) {
  const elapsed = t - o.startMs;
  let d;
  if (elapsed <= o.approachMs) {
    const u = elapsed / o.approachMs;
    d = D * (3 * u * u - 2 * u ** 3) + v * T * (u ** 3 - u * u);
  } else {
    const u = Math.min(1, (elapsed - o.approachMs) / o.returnMs);
    d = D * (1 - 3 * u * u + 2 * u ** 3) - o.restitution * v * U * (u ** 3 - 2 * u * u + u);
  }
  const actual = sampleBellHeldGeometry(g, 'post', t), oldSample = sampleBellAssembly(g.clips.post.assembly, t);
  near(actual.motion.head.x, headX); near(actual.motion.head.z, headZ); near(actual.motion.head.y, 588 - d / S);
  near(actual.roots.npc[1], actual.motion.head.y);
  for (const [i, c] of actual.components.entries()) {
    assert.equal(c.id, original.components[i].id);
    for (const key of ['min', 'max']) for (let axis = 0; axis < 3; axis++)
      near(c.bounds[key][axis], original.components[i].bounds[key][axis] - (axis === 1 ? d / S : 0));
    if (c.center) near(c.center.y, original.components[i].center.y - d / S);
    if (c.lines) for (const [j, line] of c.lines.entries()) for (const [k, point] of line.entries())
      near(point.y, original.components[i].lines[j][k].y - d / S);
  }
  for (const [i, c] of actual.handles.entries()) for (const key of ['min', 'max']) for (let axis = 0; axis < 3; axis++)
    near(c.bounds[key][axis], heldBase.handles[i].bounds[key][axis] - (axis === 1 ? d / S : 0));
  assert.deepEqual(actual.staticComponents, heldBase.staticComponents);
  assert.deepEqual(actual.fixedComponents, heldBase.fixedComponents);
  assert.deepEqual(actual.supportComponents, heldBase.supportComponents);
  interfaces.push({ postMs: t, displacementWorld: d, headY: actual.motion.head.y,
    velocityWorldPerSecondAlongDisplacement: actual.impact.velocityWorldPerSecond,
    legacySmoothstepHeadY: oldSample.motion.head.y, legacyVsOverrideDeltaWorld: (oldSample.motion.head.y - actual.motion.head.y) * S });
}
const atContact = sampleBellHeldGeometry(g, 'post', o.contactMs);
const shellSouthY = bellXY[1] + 32 / S;
const assemblyBellClearance = [...atContact.components.filter(c => c.id !== 'head'), ...atContact.handles]
  .map(c => ({ componentId: c.id, minimumYSeparationWorld: (c.bounds.min[1] - shellSouthY) * S }));
assert.ok(assemblyBellClearance.every(x => x.minimumYSeparationWorld > 0));
assemblyBellClearance.sort((x, y) => x.minimumYSeparationWorld - y.minimumYSeparationWorld);
const guide = baseline.mechanism.undergroove;
const oldWitnessChecks = {
  braceNpcYClearanceWorld: guide.sideBraces.yOffsetImage * S - guide.sideBraces.radiusWorld - p.actors.npc.halfWorld,
  guideCradleYClearanceWorld: (startY - D / S + guide.yOffsetImage - (p.cradle.plate.bounds[1] + p.cradle.plate.bounds[3])) * S - guide.yThicknessWorld / 2,
  ropeYokeCrossbarYClearanceWorld: contactRadial - baseline.mechanism.rope.radiusWorld - p.bell.yoke.crossbar.radiusWorld,
  guideBellShellYClearanceWorld: contactRadial + guide.yOffsetImage * S - guide.yThicknessWorld / 2 - 32,
  boundary: 'These positive separations address previous witnesses in the held/send interval only. They do not erase old RED, prove all pre/core assembly paths, or certify whole NPC/arms/static geometry.'
};
for (const [key, value] of Object.entries(oldWitnessChecks)) if (key !== 'boundary') assert.ok(value > 0);
const checks = {
  geometry: { centerImageX: headX, centerHeightWorld: headZ, startRadialWorld: startRadial,
    contactRadialWorld: contactRadial, sphereRadiusWorld: R, impactDistanceWorld: D, shell, entireHeadTimeline },
  impact: { approachRatio: a, returnRatio: b, bounds: law.bounds,
    event: contactEvent(law, 790, 810), normalVelocityAtContactWorldPerSecond: { incoming: -30, outgoing: 7.5 },
    meaning: 'Displacement positive north; south-facing shell normal is +Y. +30/-7.5 along displacement equals normal velocity -30/+7.5. Prescribed kinematics, not solved impulse, sound or mass/energy.' },
  assembly: { movingComponentsChecked: original.components.length, handlesChecked: atContact.handles.length,
    interfaceTimes: interfaces, minimumNonHeadShellYSeparation: assemblyBellClearance[0],
    continuousArgument: 'Constant theta32 and pivotZ428 make moving carrier a rigid Y translation over0..D; internal relative geometry is unchanged. All non-head moving bounds and handles remain south of whole shell with minimum at contact. Static frame/tracks, bell/yoke/cradle and support slab stay fixed.',
    oldWitnessChecks, globalCollisionProof: false }
};
const findings = [
  { severity: 'P2', id: 'legacy-interface-drops-impact',
    evidence: 'integration.sourceCoreAPI names only sampleBellMotion/sampleBellAssembly; post keyframes retain smoothstep/dwell. Reading those fields alone ignores impactOverride.',
    consequence: 'At8400 legacy incoming speed is0 instead of30; legacy remains tangent through8600 while override already retreats. No valid contact event can be inferred from legacy dwell.',
    recommendation: 'Use sampleBellHeldGeometry for overridden pose OR apply the same law to every moving component/handle. Call contactEvent with POST-local times minus7600 once on the authoritative global clock; do not use raw old samplers for the impact interval.' },
  { severity: 'P2', id: 'frozen-description-conflict',
    evidence: ['coordinates.interpolation says smoothstep for every scalar', 'post.stillUnproved says post-touch has zero normal velocity',
      'bell.strikeFace.intendedTimePostMs=[8400,8600] and post contact-dwell key remain',
      'impactOverride instead requires instantaneous contact at8400, return ending9200, hold9200..9400'],
    recommendation: 'Keep frozen file unchanged; consumer manifest must explicitly record override precedence and superseded descriptions. Do not present dwell or zero-speed contact as current execution semantics.' },
  { severity: 'P2', id: 'clock-event-and-bindings-external',
    evidence: 'v4 sourceBindings omit impact-law and held-geometry hashes; held sampler exposes pose/impact metadata but intentionally emits no contact crossing event.',
    recommendation: 'Bind both actual module hashes in the new consumer evidence; dispatch contactEvent separately with exactly-once interval ownership. Changing the module must invalidate prior review hashes.' },
  { severity: 'limit', id: 'assembly-and-body-driven-not-physical-rebound',
    evidence: 'The same instantaneous speed change is assigned to rack/carriage/guide/rope/head/handles and the following NPC root. Constant theta implies no angular response; static frame and bell stay fixed.',
    recommendation: 'Allow only labelled prescribed geometric preview. Do not infer whole-rig momentum response, rope tension, NPC balance, hand load, bell vibration or sound. Keep low-board support/gait, route/rig stitching and full assembly collisions pending.' }
];
const after = sources.map(hash); assert.deepEqual(after, before);
const result = { status: 'GEOMETRIC_CONTACT_SUPPORTED_CONDITIONAL_INTEGRATION_PENDING', reviewedAt: new Date().toISOString(),
  sourceHashesBefore: before, sourceHashesAfter: after, sourcesUnchanged: true, checks, findings,
  retainedOldRed: { status: old.status, sha256: before[2].sha256, ids: old.exactFailures.map(x => x.id), unchanged: true },
  recommendation: 'Can integrate into a labelled diagnostic preview only with impactOverride precedence, all moving components translated together, fixed geometry unchanged, explicit contactEvent clock wiring and source binding. No production/physics/sound approval.',
  productionApproved: false, userReview: 'pending', physicsVerified: false, fullAssemblyClearanceVerified: false };
writeFileSync(`${stem}.json`, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
const md = [
  '# Bell v4 impact 独立审查', '',
  '复核日期：2026-12-01。结论：**所声明的球—整钟壳路径支持“8400ms单次几何相切、随后退离”；可有条件接入诊断预览，尚不能视为整机构/物理击钟通过。** 没有发现本次送钟路径的槌球穿壳；发现三处需由消费者明确处理的接口/证据漂移。', '',
  `冻结v4 SHA-256：${before[0].sha256}，与指定值一致。全程只读，旧四RED证据哈希保持${before[2].sha256}。`, '',
  '## 独立整壳与全段检查', '',
  `固定theta32、pivotZ428给出球心x=${headX.toFixed(12)}image、z=${headZ.toFixed(12)}world，与钟轴X相同。球心到钟轴的水平径向距离从${startRadial.toFixed(12)}退进至${contactRadial.toFixed(12)}world再返回；D=${D.toFixed(12)}，球半径20，钟下段外半径32。`, '',
  '把钟的轴对称实体化为(r,z)截面多边形，计算球心至其边/面的精确距离，包括内壁、外壁、有限上下端面；未用钟壳AABB重叠冒充实体碰撞，也未用离散抽样冒充连续检查。所有钟壳材料半径≤32、路径半径≥52，固定球心Z下对每个材料点的距离随径向距离增加；因此三段钟壳的连续最小距离都在接触时刻取得。', '',
  '| 钟壳段 | 最小球面净距world | 最近截面点(r,z) |', '| --- | ---: | --- |',
  ...shell.map(s => `| ${s.section} | ${s.minimumSphereClearanceWorld.toFixed(9)} | ${s.nearestMeridian.map(v => v.toFixed(9)).join(', ')} |`), '',
  'lower band仅相切；shoulder虽进入球的Z投影范围，最近点仍为下端外沿且有正净距；crown也有正净距。其余pre/core/post区间用逐关键帧确认的Y或Z分离平面给出全区间下界；smoothstep单调性保证区间内范围。pre≥17.638world；core0..8200大于76world；core8200..13300及post0..3600保守≥62world；其余post固定Y区间≥17.638world。详细区间与数值见JSON。', '',
  '## 整机构平移的适用范围', '',
  `读取当前held sampler并在6个有辨别力的时间点检查${original.components.length}个moving组件及两个把手：bounds、center、lines均按同一-d/S移动；theta/Z不变，静态frame/tracks、钟/yoke/cradle和支撑板没有随动。该检查是接口核对，不是整场连续碰撞验收。`, '',
  `在7600..9400的固定姿态平移区间，除槌球外全部moving组件与把手均可用Y分离平面证明与整钟壳分离；最小保守净距为${assemblyBellClearance[0].minimumYSeparationWorld.toFixed(9)}world（${assemblyBellClearance[0].componentId}）。内部相对几何在刚体平移下不变，这不证明原内部几何本来无撞。`, '',
  `旧局部失败见证的针对性复核：brace对跟随NPC的Y净距${oldWitnessChecks.braceNpcYClearanceWorld.toFixed(9)}；guide对收浅cradle的Y净距${oldWitnessChecks.guideCradleYClearanceWorld.toFixed(9)}；rope对北钟yoke横梁的Y净距${oldWitnessChecks.ropeYokeCrossbarYClearanceWorld.toFixed(9)}world。这些只说明原见证在当前held/send局部被正分离，不撤销旧RED，不代替其他阶段的机构、手臂、slot和人物体积审查。`, '',
  '## 接口漂移与接入建议', '',
  ...findings.map(f => `- **${f.severity} ${f.id}**：${Array.isArray(f.evidence) ? f.evidence.join('; ') : f.evidence} 建议：${f.recommendation}`), '',
  '推荐保持原v4字节冻结，用新预览manifest记录overlay优先级、实际impact/held模块哈希及事件接线。送钟阶段使用held几何输出，或者显式将同一偏移应用到每个moving组件；固定钟/架/支撑不动。contactEvent接收(postFromMs−7600, postToMs−7600)，而非全局时间或原关键帧时间；8400后无200ms接触停留，9200..9400停在返回位。', '',
  '## 未证项', '',
  '沿北向位移的碰前+30、碰后−7.5world/s是运动学指定；对钟南侧+Y法线则分别为−30、+7.5。不是质量/冲量/能量或钟声求解。整套moving机构及跟随NPC同时改变速度，属于驱动路径假设；尚无角动量响应、绳张力、支架承载、手部受力、NPC平衡、低板支撑转换或真实骨骼接续证明。pre/core/post全机构与外部slot/人体/扶柱路线的连续净空仍由独立几何审核完成，不能继承本报告的球—壳结论。', '',
  '不重复运行impact单测；仅运行本次独立数学审查脚本。结果/哈希见[JSON](./bell-v4-impact-review.json)，脚本见[mjs](./bell-v4-impact-review.mjs)，原始stdout/stderr/退出码与命令另存同前缀证据。人类审核pending。', '',
];
writeFileSync(`${stem}.md`, md.join('\n'), { flag: 'wx' });
console.log(JSON.stringify({ status: result.status, frozenSha256: before[0].sha256,
  shellClearances: shell.map(s => ({ section: s.section, clearanceWorld: s.minimumSphereClearanceWorld })),
  nonHeadSeparation: assemblyBellClearance[0], oldWitnessChecks, interfaces,
  findings: findings.map(f => ({ severity: f.severity, id: f.id })), sourcesUnchanged: true }, null, 2));
