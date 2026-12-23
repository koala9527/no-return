import fs from 'node:fs';
import assert from 'node:assert/strict';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const day = 'tasks/campaign-refactor/evidence/2026-12-01/';
const output = 'tasks/campaign-refactor/review-2026-11-28/bell-sequence-v7-review';
const sourceBindings = [], bytes = new Map();
function bound(path) {
  if (!bytes.has(path)) {
    const data = fs.readFileSync(resolve(root, path)); bytes.set(path, data);
    sourceBindings.push({ path, sha256: createHash('sha256').update(data).digest('hex') });
  }
  return bytes.get(path);
}
const json = path => JSON.parse(bound(path));
const plan = json(day + 'bell-sequence-v7.json'), profile = json(plan.profileSource.path), base = json(plan.baseSource.path);
assert.equal(createHash('sha256').update(bound(day + 'bell-sequence-v7.json')).digest('hex'), 'c3f45d508e326f49c9fbe0014671eed17e9fb1da19c1a81af3c12bd20274e59d');
// Bind exact consumed inputs and their declared immediate source records. A
// historical report's old execution hashes are not live transitive imports.
for (const value of [plan.profileSource, plan.baseSource, ...plan.sourceBindings,
  ...profile.sourceBindings, ...base.sourceBindings, base.profileSource, base.assemblyPlan.source]) {
  assert.ok(!value.path.includes('..') && !/^(?:[A-Za-z]:|\/)/.test(value.path), 'relative source path');
  assert.equal(createHash('sha256').update(bound(value.path)).digest('hex'), value.sha256, value.path);
}
const definitions = [
  ['motion', 'tools/lib/bell-mechanism-study.mjs', {}],
  ['assembly', 'tools/lib/bell-assembly-study.mjs', { './bell-mechanism-study.mjs': 'motion' }],
  ['character', 'tools/lib/bell-character-profile.mjs', {}],
  ['release', 'tools/lib/bell-direct-release.mjs', { './bell-character-profile.mjs': 'character', './bell-mechanism-study.mjs': 'motion', './bell-assembly-study.mjs': 'assembly' }],
  ['sequence', 'tools/lib/bell-sequence-v7.mjs', { './bell-character-profile.mjs': 'character', './bell-mechanism-study.mjs': 'motion', './bell-assembly-study.mjs': 'assembly', './bell-direct-release.mjs': 'release' }],
];
const snippets = definitions.map(([name, path, deps]) => {
  const code = ts.transpileModule(bound(path).toString(), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  return `const ${name}=(()=>{const exports={};const deps={${Object.entries(deps).map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}};const require=id=>{if(!(id in deps))throw Error(id);return deps[id]};${code};return exports})();`;
});
assert.equal(sourceBindings.find(b => b.path === 'tools/lib/bell-sequence-v7.mjs').sha256, '4b30e29ca8f061f62721ddc0bb401b62a32255ab267dd581ec393fee0d13898e');
for (const path of ['tools/build-bell-sequence-v7-review.mjs', 'tools/verify-bell-sequence-v7-review.mjs',
  'tools/lib/browser-cdp.mjs', 'tools/lib/headless-runtime.mjs', day + 'run-spatial-v6-command.mjs',
  day + 'bell-sequence-v7-independent-review.md', day + 'bell-sequence-v7-independent-freeze-01.json',
  day + 'bell-sequence-v7.md', 'node_modules/typescript/package.json', 'node_modules/typescript/lib/typescript.js']) bound(path);
const packet = { schemaVersion: 1, kind: 'bell-sequence-v7-review-ui', profile, base, plan, sourceBindings,
  userReview: 'pending', artReview: 'pending', productionApproved: false, firstTimePlayers: 0,
  limits: ['9-second prescribed kinematic review; no player-input encounter simulation.',
    'Before5500ms no player is present; first-two-dodges and third-knee clearance are not authored.',
    'Axial sheath geometry only; finite player hand pose, rotation stability, load, pillar/send/return pending.',
    'Native UI verification does not expand the separate finite geometry evidence.'] };

// This function is serialized as ordinary page code, with no external browser state.
function pageMain(data, character, sequence) {
  'use strict';
  const $ = id => document.getElementById(id), profile = character.compileBellCharacterProfile(data.profile);
  const model = sequence.compileBellSequenceV7(data.plan, profile, data.base), S = model.worldPerImage;
  const viewer = $('viewer'), scrub = $('scrub'), phaseSelect = $('phase-select');
  const labels = ['怀中待发', '第一次踩板', '直接释放／撤手', '首摆去程', '快速回摆', '第二次踩板／降低',
    '较低第三摆', '槌影退开／回弹', '进身短路线', '新槽插鞘', '完整鞘留置', '再踩受阻', '回弹／鞘仍留置'];
  const label = id => labels[data.plan.phases.findIndex(p => p.id === id)] ?? id;
  data.plan.phases.forEach((p, i) => phaseSelect.add(new Option(`${p.fromMs}ms · ${labels[i]}`, p.fromMs)));
  let t = 0, running = false, last = null, frames = 0, detail = false, boundsVisible = false, droppedMs = 0, generation = 0;
  const received = [], transitions = [], controls = [], renders = {}, errors = [];
  const push = (array, item) => { array.push(item); if (array.length > 3000) array.shift(); };
  const stamp = () => ({ timeMs: t, receivedAt: performance.now(), generation });
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'input', 'change', 'focusin', 'focusout']) {
    document.addEventListener(type, e => push(received, { ...stamp(), type, isTrusted: e.isTrusted, target: e.target.id || e.target.tagName,
      code: e.code ?? null, key: e.key ?? null, repeat: e.repeat ?? false,
      value: ['scrub', 'phase-select'].includes(e.target.id) ? e.target.value : null }), true);
  }
  function record(action, e, extra = {}) { push(controls, { ...stamp(), action, isTrusted: e?.isTrusted ?? null, ...extra }); }
  function pause(reason, e) { running = false; last = null; record(reason, e); draw(); }
  window.addEventListener('blur', e => { push(received, { ...stamp(), type: 'window-blur', isTrusted: e.isTrusted }); pause('window-blur', e); });
  document.addEventListener('visibilitychange', e => { if (document.hidden) pause('visibility-hidden', e); });
  viewer.addEventListener('blur', e => pause('viewer-blur', e));
  window.addEventListener('error', e => errors.push(String(e.message)));
  function reset(e) { running = false; last = null; t = 0; droppedMs = 0; generation++; transitions.length = 0; record('reset', e); draw(); }
  function toggle(e) { if (t === model.durationMs) { t = 0; generation++; transitions.length = 0; } running = !running; last = null; record(running ? 'play' : 'pause', e); draw(); }
  function seek(value, e, reason = 'seek') { running = false; last = null; t = Math.max(0, Math.min(model.durationMs, value)); record(reason, e, { targetTimeMs: t }); draw(); }
  for (const [id, fn] of [['play', toggle], ['reset', reset]]) $(id).addEventListener('click', e => { fn(e); viewer.focus({ preventScroll: true }); });
  for (const [id, time] of [['lap', 0], ['third', 3500], ['slot-ready', 5500], ['blocked', 8000]]) {
    $(id).addEventListener('click', e => { seek(time, e, id); viewer.focus({ preventScroll: true }); });
  }
  $('zoom').addEventListener('click', e => { detail = !detail; record('view-mode', e, { detail }); draw(); });
  $('bounds').addEventListener('change', e => { boundsVisible = e.target.checked; record('bounds-overlay', e); draw(); });
  phaseSelect.addEventListener('change', e => seek(Number(e.target.value), e, 'phase-select'));
  scrub.addEventListener('input', e => seek(Number(e.target.value), e, 'native-slider'));
  viewer.addEventListener('keydown', e => {
    if (!['Space', 'KeyR', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
    e.preventDefault(); if (e.repeat) return;
    if (e.code === 'Space') toggle(e); else if (e.code === 'KeyR') reset(e);
    else seek(t + (e.code === 'ArrowRight' ? 50 : -50), e, 'keyboard-seek');
  });
  const array = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
  const world = v => (v = array(v), [(v[0] - 949) * S, (v[1] - 600) * S, v[2]]);
  const palette = { moving: '#ae7423', static: '#69756d', support: '#22867c', character: '#8e477d', player: '#205eab', sheath: '#bb4b27' };
  function projection(ctx, axes, ranges, rect) {
    const z = Math.min(rect.w / (ranges[0][1] - ranges[0][0]), rect.h / (ranges[1][1] - ranges[1][0]));
    const ox = rect.x + (rect.w - (ranges[0][1] - ranges[0][0]) * z) / 2, oy = rect.y + (rect.h - (ranges[1][1] - ranges[1][0]) * z) / 2;
    const project = p => { const w = world(p); return [ox + (w[axes[0]] - ranges[0][0]) * z,
      axes[1] === 2 ? oy + (ranges[1][1] - w[axes[1]]) * z : oy + (w[axes[1]] - ranges[1][0]) * z]; };
    return { project, z, axes, ctx, rect };
  }
  function path(c, points, close = true) { c.beginPath(); points.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (close) c.closePath(); }
  function bbox(p, view, color, fill = false, dashed = false) {
    const { ctx: c, project } = view, a = project(p.bounds.min), b = project(p.bounds.max);
    c.strokeStyle = color; c.lineWidth = .9; c.setLineDash(dashed ? [3, 3] : []);
    const r = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
    if (fill) { c.fillStyle = color + '12'; c.fillRect(...r); } c.strokeRect(...r); c.setLineDash([]);
  }
  function part(p, view, color, kind) {
    const { ctx: c, project, z, axes } = view;
    c.lineWidth = 1; c.strokeStyle = color; c.fillStyle = color + '35';
    if (p.shape === 'box-with-bore') {
      bbox(p, view, color, false, true); // Outer envelope never represented as filled solid.
      const b = p.bore, a = project([b.xRange[0], ...b.centerYZ]), end = project([b.xRange[1], ...b.centerYZ]);
      c.strokeStyle = '#bd4a2b'; c.setLineDash([2, 3]); c.lineWidth = 1;
      if (axes[0] === 1) { c.beginPath(); c.arc(...a, b.radiusWorld * z, 0, Math.PI * 2); c.stroke(); }
      else { path(c, [a, end], false); c.stroke(); } c.setLineDash([]);
      return 'bore-outline-and-dashed-void';
    }
    if (p.center && p.radiusWorld) {
      c.beginPath(); c.arc(...project(p.center), p.radiusWorld * z, 0, Math.PI * 2); c.fill(); c.stroke();
    } else if (p.radiusWorld && (p.from || p.lines?.length === 1)) {
      const ends = p.from ? [p.from, p.to] : p.lines[0];
      const a = project(ends[0]), b = project(ends[1]);
      c.lineWidth = Math.max(.5, 2 * p.radiusWorld * z); c.lineCap = 'round'; path(c, [a, b], false); c.stroke(); c.lineCap = 'butt';
    } else if (p.shape === 'arc-cell-bound') {
      if (axes[0] === 1 && axes[1] === 2) { path(c, p.lines.map(l => project(l[0]))); c.fill(); c.stroke(); }
      else bbox(p, view, color + '90', true);
    } else if (p.centerImage && p.zWorld) {
      const inner = Array.isArray(p.innerRadiusWorld) ? p.innerRadiusWorld : [p.innerRadiusWorld, p.innerRadiusWorld];
      const outer = Array.isArray(p.outerRadiusWorld) ? p.outerRadiusWorld : [p.outerRadiusWorld, p.outerRadiusWorld];
      if (axes[1] === 1) {
        const a = project([...p.centerImage, p.zWorld[0]]); c.beginPath(); c.arc(...a, Math.max(...outer) * z, 0, Math.PI * 2);
        if (Math.min(...inner) > 0) c.arc(...a, Math.min(...inner) * z, 0, Math.PI * 2, true);
        c.fill('evenodd'); c.stroke();
      } else {
        for (const sign of [-1, 1]) {
          const v = (r, j) => { const a = [...p.centerImage, p.zWorld[j]]; a[axes[0]] += sign * r / S; return project(a); };
          path(c, [v(outer[0], 0), v(outer[1], 1), v(inner[1] || 0, 1), v(inner[0] || 0, 0)]); c.fill(); c.stroke();
        }
      }
    } else if (p.shape === 'oriented-box' && p.vertices) {
      // Current south-facing feet have exact axis-aligned projections.
      bbox(p, view, color, true);
    } else if (p.shape === 'box') bbox(p, view, color + (kind === 'static' ? '65' : 'b0'), true);
    else { bbox(p, view, color, false, true); return 'fallback-envelope'; }
    if (boundsVisible && p.shape !== 'box') bbox(p, view, '#545d6355', false, true);
    return p.shape;
  }
  function paint(id, frame) {
    const canvas = $(id), c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    c.clearRect(0, 0, W, H); c.fillStyle = '#faf7ef'; c.fillRect(0, 0, W, H);
    const axes = id === 'xy' ? [0, 1] : id === 'xz' ? [0, 2] : [1, 2];
    const allRange = [[(854 - 949) * S, (1039 - 949) * S], [(499 - 600) * S, (698 - 600) * S], [-25, 700]];
    const nearRange = [[(932 - 949) * S, (976 - 949) * S], [(575 - 600) * S, (640 - 600) * S], [225, 450]];
    const ranges = axes.map(i => (detail ? nearRange : allRange)[i]);
    const view = projection(c, axes, ranges, { x: 24, y: 34, w: W - 48, h: H - 62 });
    c.save(); c.beginPath(); c.rect(16, 28, W - 32, H - 48); c.clip();
    const drawn = [], modes = {}, fallbackIds = [];
    for (const [group, list] of [['static', frame.staticComponents], ['support', frame.supportComponents], ['moving', frame.components], ['character', frame.character.components]]) {
      for (const p of list) {
        const mode = part(p, view, p.id === 'v7-retained-sheath' ? palette.sheath : palette[group], group);
        drawn.push(p.id); modes[p.id] = mode; if (mode === 'fallback-envelope') fallbackIds.push(p.id);
      }
    }
    if (frame.player.active) { bbox({ bounds: frame.player.bounds }, view, palette.player, true, true); drawn.push('active-player-full44'); }
    c.restore(); c.fillStyle = '#3e5349'; c.font = '13px system-ui';
    c.fillText(detail ? '机构近景 · 画幅外组件未删除' : '全楼总览 · 含原地面、架、栏柱与旧器物', 16, 19);
    c.fillText(frame.player.active ? '蓝虚框：全44玩家脚本包络' : '玩家 inactive：前段楼梯躲闪未给出', 16, H - 9);
    renders[id] = { drawnIds: drawn, modes, fallbackIds, playerDrawn: frame.player.active, mode: detail ? 'detail-cropped' : 'overview-complete', boundsOverlay: boundsVisible };
  }
  function slotView(frame) {
    const canvas = $('slot-section'), c = canvas.getContext('2d', { willReadFrequently: true }), W = canvas.width, H = canvas.height;
    c.clearRect(0, 0, W, H); c.fillStyle = '#faf7ef'; c.fillRect(0, 0, W, H);
    const plate = frame.supportComponents.find(p => p.id === frame.plate.componentId), receiver = frame.slot.receiver, rest = frame.slot.rest, tool = frame.slot.sheath;
    const rendered = [], holes = [], pixels = {};
    c.font = '15px system-ui'; c.fillStyle = '#344e45';
    c.fillText('XZ 纵剖 · 切面 y=595.5px · Z比例为X的3倍（尺寸未改）', 24, 25);
    const r = { x: 24, y: 55, w: 700, h: 250 }, sx = r.w / ((970 - 940) * S), sy = sx * 3;
    const project = p => [r.x + (p[0] - 940) * S * sx, r.y + (253 - p[2]) * sy];
    const rect = bounds => { const a = project(bounds.min), b = project(bounds.max); return [a[0], b[1], b[0] - a[0], a[1] - b[1]]; };
    const material = (p, color) => {
      c.beginPath(); c.rect(...rect(p.bounds));
      if (p.bore) {
        const b = p.bore, xmin = Math.max(b.xRange[0], p.bounds.min[0]), xmax = Math.min(b.xRange[1], p.bounds.max[0]);
        const dy = (595.5 - b.centerYZ[0]) * S, radius = Math.sqrt(Math.max(0, b.radiusWorld ** 2 - dy ** 2));
        const voidBounds = { min: [xmin, 595.5, Math.max(p.bounds.min[2], b.centerYZ[1] - radius)], max: [xmax, 595.5, Math.min(p.bounds.max[2], b.centerYZ[1] + radius)] };
        c.rect(...rect(voidBounds)); holes.push({ id: p.id, voidBounds, method: 'evenodd-material-subtraction' });
      }
      c.fillStyle = color + '60'; c.fill('evenodd'); c.strokeStyle = color; c.lineWidth = 1.5; c.stroke(); rendered.push(p.id);
    };
    material(plate, palette.support); material(receiver, '#6a638b'); material(rest, '#366956');
    // A longitudinal cut through the exact capsule: ellipse caps use separate X/Z scale.
    const a = project(tool.tip), b = project(tool.grip), rx = sx * tool.radiusWorld, ry = sy * tool.radiusWorld;
    c.beginPath(); c.moveTo(a[0], a[1] - ry); c.lineTo(b[0], b[1] - ry);
    c.ellipse(b[0], b[1], rx, ry, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(a[0], a[1] + ry);
    c.ellipse(a[0], a[1], rx, ry, 0, Math.PI / 2, Math.PI * 1.5); c.closePath();
    c.fillStyle = '#db8e4eb0'; c.fill(); c.strokeStyle = palette.sheath; c.stroke(); rendered.push(tool.id);
    c.fillStyle = '#435b50'; c.font = '13px system-ui';
    for (const [text, at] of [['移动板／带孔', [945.5, 595.5, plate.bounds.max[2] + 1]], ['固定孔座', [957, 595.5, 251.3]],
      ['实体托条 Z245', [960.5, 595.5, 239]], ['完整鞘 44w · r1', [964, 595.5, 249.5]]]) c.fillText(text, ...project(at));
    const deckY = project([940, 595.5, 240])[1]; c.strokeStyle = '#747b71'; c.setLineDash([4, 4]);
    path(c, [[r.x, deckY], [r.x + r.w, deckY]], false); c.stroke(); c.setLineDash([]);
    c.fillText('楼板 Z240', r.x, deckY + 19);
    c.fillText(`实际 ${frame.plate.actualDepthWorld.toFixed(3)}w / 请求 ${frame.plate.desiredDepthWorld.toFixed(3)}w`, 24, 330);
    c.fillText('孔为扣除材料；刀鞘全部保留。托条只约束当前X轴方向，不证明自由转动稳定。', 24, 354);
    const endFace = (p, x, title, sampleX) => {
      const scale = 11, cy = 185, cx = x + 76;
      const P = (y, z) => [cx + (y - 595.5) * S * scale, cy - (z - 246) * scale];
      const lo = P(p.bounds.min[1], p.bounds.min[2]), hi = P(p.bounds.max[1], p.bounds.max[2]), h = P(...p.bore.centerYZ);
      c.font = '13px system-ui'; c.fillStyle = '#344e45'; c.fillText(title, x, 25); c.fillText(`局部切面 x=${sampleX}px`, x, 44);
      c.save(); c.beginPath(); c.rect(x, 55, 160, 210); c.clip();
      c.beginPath(); c.rect(lo[0], hi[1], hi[0] - lo[0], lo[1] - hi[1]);
      c.moveTo(h[0] + p.bore.radiusWorld * scale, h[1]); c.arc(...h, p.bore.radiusWorld * scale, 0, Math.PI * 2, true);
      c.fillStyle = p.id === plate.id ? '#22867c60' : '#6a638b60'; c.fill('evenodd'); c.strokeStyle = '#586959'; c.stroke();
      const present = sampleX >= tool.bounds.min[0] && sampleX <= tool.bounds.max[0];
      if (present) {
        const dx = Math.max(tool.tip[0] - sampleX, 0, sampleX - tool.grip[0]) * S;
        const radius = Math.sqrt(Math.max(0, tool.radiusWorld ** 2 - dx ** 2));
        c.beginPath(); c.arc(...P(tool.grip[1], tool.grip[2]), radius * scale, 0, Math.PI * 2);
        c.fillStyle = '#db8e4eb0'; c.fill(); c.strokeStyle = palette.sheath; c.stroke();
      }
      c.restore(); c.fillStyle = '#344e45'; c.fillText(`孔心 Z${p.bore.centerYZ[1].toFixed(3)}`, x, 282);
      c.fillText(present ? '鞘截面已在此处' : '鞘尚未到此切面', x, 303);
      c.fillText('等比例 YZ · 孔r1.4 / 鞘r1', x, 324);
      pixels[p.id] = { center: h, voidBelow: [h[0], h[1] + 1.2 * scale], material: [cx + 27, h[1]], sheathPresent: present };
      holes.push({ id: p.id, method: 'evenodd-circle-void', sampleX, sheathPresent: present });
    };
    endFace(plate, 756, '板孔 YZ端面', 955.2); endFace(receiver, 955, '固定孔 YZ端面', 957.4);
    renders.slot = { renderedIds: rendered, holes, pixels, outerBoxesFilledSolid: false, depthActual: frame.plate.actualDepthWorld,
      depthRequested: frame.plate.desiredDepthWorld, sheathLengthWorld: 44, verticalExaggerationXZ: 3, toolState: frame.slot.state };
  }
  function draw() {
    const s = sequence.sampleBellSequenceV7(model, t);
    for (const id of ['xy', 'xz', 'yz']) paint(id, s); slotView(s);
    scrub.value = t; phaseSelect.value = data.plan.phases.find(p => p.id === s.phase).fromMs;
    $('time').textContent = `${(t / 1000).toFixed(3)} / 9.000 s · ${label(s.phase)}${running ? ' · 播放中' : ' · 已暂停'}`;
    $('play').textContent = running ? '暂停 · Space' : '播放 · Space'; $('zoom').textContent = detail ? '切到全楼总览' : '切到机构近景';
    $('actual-depth').textContent = s.plate.actualDepthWorld.toFixed(3); $('requested-depth').textContent = s.plate.desiredDepthWorld.toFixed(3);
    $('actual-meter').value = s.plate.actualDepthWorld; $('request-meter').value = s.plate.desiredDepthWorld;
    $('player-status').textContent = s.player.active ? '玩家：全44短路线已启用（预定轨迹）' : '玩家 inactive · 5500ms前未绘制；不代表已完成楼梯躲闪';
    $('slot-status').textContent = `槽状态 ${s.slot.state} · 留鞘 ${s.slot.retained ? '是' : '否'} · 再踩受挡 ${s.plate.blocked ? '是' : '否'}`;
    $('stats').textContent = `同一槌心 ${[s.motion.head.x, s.motion.head.y, s.motion.head.z].map(n => n.toFixed(3)).join(' / ')}\n` +
      `悬点Z ${s.motion.pivot.z.toFixed(3)} · 角 ${s.motion.angleDegrees.toFixed(3)}°\n` +
      `移动 ${s.components.length} / 固定 ${s.staticComponents.length} / 支撑 ${s.supportComponents.length}\n` +
      `统一双臂20/18 · 双腿24/32 · NPC完整40\n足底 ${s.supportDiagnostics.feet.every(f => f.geometricContact) ? '几何接触' : '有缺口'} · 座面 ${s.supportDiagnostics.seat.geometricContact ? '几何接触' : '有缺口'}`;
    $('risk-list').textContent = '未证：前两次玩家避让／第三摆避膝、玩家有限手姿、刀鞘自由旋转稳定、扶柱／送钟／返程、承载及艺术审批。\n只播放预定候选；没有伤害、生产场景或首次玩家验收。';
  }
  function snapshot() {
    const s = sequence.sampleBellSequenceV7(model, t);
    return { ready: true, timeMs: t, durationMs: model.durationMs, running, frames, generation, detail, boundsVisible, droppedMs,
      phase: s.phase, label: label(s.phase), head: s.motion.head, pivot: s.motion.pivot, angleDegrees: s.motion.angleDegrees,
      plate: s.plate, slot: s.slot, player: s.player, character: { root: s.character.root, dimensions: s.character.dimensionsWorld,
        joints: s.character.joints, targetsReachable: s.character.targetsReachable }, support: s.supportDiagnostics,
      movingIds: s.components.map(c => c.id), staticIds: s.staticComponents.map(c => c.id), supportIds: s.supportComponents.map(c => c.id),
      render: structuredClone(renders), receivedEvents: structuredClone(received), transitions: structuredClone(transitions),
      controlActions: structuredClone(controls), errors: [...errors], productionApproved: false, userReview: 'pending', artReview: 'pending',
      prescribedAnimationOnly: true, playerDodgesVerified: false, firstTimePlayers: 0 };
  }
  function raf(now) {
    if (running && last !== null) {
      const elapsed = Math.max(0, now - last), step = Math.min(elapsed, 250), from = t; droppedMs += elapsed - step;
      t = Math.min(model.durationMs, t + step);
      for (const p of data.plan.phases) if (p.fromMs > from && p.fromMs <= t) push(transitions, { id: p.id, timeMs: p.fromMs, origin: 'native-clock', generation });
      if (t === model.durationMs) { running = false; record('ended', null); }
      draw();
    }
    last = running ? now : null; frames++; requestAnimationFrame(raf);
  }
  Object.defineProperty(window, '__BELL_SEQUENCE_V7_REVIEW__', { get: snapshot });
  draw(); requestAnimationFrame(raf);
}

const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>钟楼 v7 · 三摆与新槽审阅</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e8e2d5;color:#253e34;font:16px/1.55 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1512px;margin:auto;padding:20px 24px 36px}a{color:#286b64}h1{font-size:28px;margin:8px 0}p{margin:8px 0}.badge{font-size:13px;background:#e5cda7;padding:4px 10px;border-radius:4px;white-space:nowrap}.notice{background:#f6ecd8;border-left:4px solid #a37536;padding:10px 14px;font-size:14px}.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}button,select{font:inherit;padding:7px 10px;min-height:40px;border:1px solid #b1b9a9;border-radius:5px;background:#fcf8ef;color:#284638}button{cursor:pointer}#play{background:#305d4d;color:#fff}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #c38329;outline-offset:2px}.timeline{background:#faf7ef;padding:10px 14px;border:1px solid #c8ccbd;border-radius:6px}input[type=range]{width:100%;margin:8px 0;display:block}#time{font-variant-numeric:tabular-nums;font-weight:600}#phase-select{max-width:100%}.views{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:12px}figure{margin:0;min-width:0;border:1px solid #bdc5b4;border-radius:6px;overflow:hidden;background:#faf7ef}figcaption{padding:7px 12px;background:#f3f0e5;font-size:14px;font-weight:600}canvas{display:block;width:100%;height:auto}#viewer{outline:none}#viewer:focus-visible{outline:2px solid #bc9e64;outline-offset:4px}.legend{display:flex;flex-wrap:wrap;gap:12px;font-size:13px;margin:10px 0}.legend b{display:inline-block;width:12px;height:12px;margin-right:4px}.depths{display:flex;gap:20px;flex-wrap:wrap;align-items:center;padding:8px 0}meter{width:160px;max-width:45vw}.section-panel{margin-top:12px}.state{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:12px}pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f2e7;padding:12px;border-radius:5px;font:13px/1.6 ui-monospace,monospace}.subtle{font-size:13px;color:#51665c}.focus-sink{display:block;position:relative;margin-top:12px;width:max-content;max-width:100%}@media(max-width:800px){main{padding:12px}h1{font-size:23px}.views,.state{grid-template-columns:1fr}.controls{gap:6px}.controls button{font-size:14px}.section-scroll{overflow-x:auto}#slot-section{width:1160px;max-width:none}.section-panel figcaption{font-size:13px}.notice{font-size:13px}}
</style></head><body><main>
<a href="index.html">十章审阅包</a><h1>钟楼 v7 · 同一槌的三摆与新槽 <span class="badge">候选 · 用户／美术待审</span></h1>
<p class="notice">9秒预定运动学。只确认所给三摆、压板和轴向槽几何；前两次躲闪、玩家手姿、扶柱送钟与返程未完成。原v6历史保留，不继承旧槽通过。</p>
<div class="controls"><button id="play">播放 · Space</button><button id="reset">重置 · R</button><button id="lap">怀中起点</button><button id="third">低第三摆</button><button id="slot-ready">进身窗口</button><button id="blocked">留鞘再踩</button><button id="zoom">切到机构近景</button><label><input id="bounds" type="checkbox">叠加包络</label></div>
<div class="timeline"><div id="time"></div><label for="scrub" class="subtle">手动审图定位（不记为真实播放经历）</label><input id="scrub" type="range" min="0" max="9000" step="1" value="0"><label for="phase-select">相位选择 </label><select id="phase-select"></select><p class="subtle">聚焦三视图后：Space 播放／暂停，R 重置，左右键步进50ms。切出视图或窗口即暂停，无自动播放。</p></div>
<div class="depths"><label>实际板深 <strong id="actual-depth">0</strong>w <meter id="actual-meter" min="0" max="4" value="0"></meter></label><label>请求板深 <strong id="requested-depth">0</strong>w <meter id="request-meter" min="0" max="4" value="0"></meter></label></div>
<p id="player-status"></p><p id="slot-status" class="subtle"></p>
<div id="viewer" tabindex="0" aria-label="钟楼三视图键盘播放区域"><div class="views"><figure><figcaption>XY 俯视 · 地面、脚框与组件</figcaption><canvas id="xy" width="480" height="380"></canvas></figure><figure><figcaption>XZ 正视 · 高度与固定骨架</figcaption><canvas id="xz" width="480" height="380"></canvas></figure><figure><figcaption>YZ 侧视 · 同槌三摆与楼梯</figcaption><canvas id="yz" width="480" height="380"></canvas></figure></div></div>
<div class="legend"><span><b style="background:#ae7423"></b>槌／绳／槽／架</span><span><b style="background:#8e477d"></b>统一有限人体</span><span><b style="background:#22867c"></b>支撑／压板</span><span><b style="background:#bb4b27"></b>完整刀鞘</span><span><b style="background:#205eab"></b>active玩家44包络</span><span>虚线孔盒：外轮廓＋孔道，详见下方材料剖面</span></div>
<figure class="section-panel"><figcaption>新板同位置槽接口 · XZ纵剖＋两个YZ孔端面（窄屏可横向滚动此面板）</figcaption><div class="section-scroll" id="slot-scroll"><canvas id="slot-section" width="1160" height="380"></canvas></div></figure>
<div class="state"><pre id="stats"></pre><pre id="risk-list"></pre></div>
<button id="focus-away" class="focus-sink">移出播放区域 · 保持暂停</button>
<p class="subtle"><a href="bell-sequence-v7-review.json">完整来源及候选数据</a> · <a href="../evidence/2026-12-01/bell-sequence-v7.md">v7说明与RED历史</a> · <a href="../evidence/2026-12-01/bell-sequence-v7-independent-review.md">独立有限几何报告</a></p>
</main><script>${snippets.join('\n')}
(${pageMain.toString()})(${JSON.stringify(packet).replaceAll('<', '\u003c')},character,sequence);
</script></body></html>`;
fs.mkdirSync(dirname(resolve(root, output)), { recursive: true });
for (const [suffix, content] of [['.json', JSON.stringify(packet, null, 2) + '\n'], ['.html', html]]) fs.writeFileSync(resolve(root, output + suffix), content);
console.log(JSON.stringify({ output, sourceBindings: sourceBindings.length, durationMs: 9000,
  htmlSha256: createHash('sha256').update(html).digest('hex'), productionApproved: false, userReview: 'pending', artReview: 'pending' }));
