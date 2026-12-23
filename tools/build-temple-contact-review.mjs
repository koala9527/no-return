import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const reviewDirectory = 'tasks/campaign-refactor/review-2026-11-28';
export const proposalPath = 'tasks/campaign-refactor/evidence/2026-11-29/temple-lamp-contact-v2.json';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

/** Distance along the authored polyline, never a shortcut between its endpoints. */
export function alongPolyline(points, t) {
  if (t === 0) return points[0].slice();
  if (t === 1) return points.at(-1).slice();
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let d = lengths.reduce((a, b) => a + b, 0) * t;
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      const u = lengths[i] ? d / lengths[i] : 0;
      return points[i].map((v, axis) => v + (points[i + 1][axis] - v) * u);
    }
    d -= lengths[i];
  }
  return points[0].slice();
}

/** Pure review pose. Discrete contact changes at the END of its explicit phase. */
export function samplePhase(phase, t, handleOffset) {
  if (!Number.isFinite(t) || t < 0 || t > 1) throw new Error('Phase fraction must be in [0,1]');
  if (t === 0) return structuredClone(phase.start);
  if (t === 1) return structuredClone(phase.end);
  const s = structuredClone(phase.start);
  if (phase.kind === 'actor-path') {
    s.actors[phase.actor] = alongPolyline(phase.feetPolyline, t);
    const delta = s.actors[phase.actor].map((v, i) => v - phase.start.actors[phase.actor][i]);
    if (phase.lampFollowsActor) s.lampCenter = s.lampCenter.map((v, i) => v + delta[i]);
    if (phase.actor === 'shen') s.handPoint = s.handPoint.map((v, i) => v + delta[i]);
  } else if (phase.kind === 'hand-path') s.handPoint = alongPolyline(phase.handPolyline, t);
  else if (phase.kind === 'lamp-path') s.lampCenter = alongPolyline(phase.lampPolyline, t);
  else if (phase.kind === 'lift') {
    s.lampLift += (phase.end.lampLift - phase.start.lampLift) * t;
    // During lifting/lowering the lamp is held; support returns only at lowering's end.
    s.lampSupport = null;
  } else if (phase.kind !== 'contact') throw new Error('Unknown phase kind: ' + phase.kind);
  if (s.handContact) s.handPoint = s.lampCenter.map((v, i) => v + handleOffset[i]);
  return s;
}

export function centerBox(point, side) { return [point[0] - side / 2, point[1] - side / 2, side, side]; }
export function intersection(a, b) {
  const x = Math.max(a[0], b[0]), y = Math.max(a[1], b[1]);
  const w = Math.min(a[0] + a[2], b[0] + b[2]) - x, h = Math.min(a[1] + a[3], b[1] + b[3]) - y;
  return w > 1e-9 && h > 1e-9 ? [x, y, w, h] : null;
}
export function inside(a, b) {
  return a[0] >= b[0] - 1e-9 && a[1] >= b[1] - 1e-9 && a[0] + a[2] <= b[0] + b[2] + 1e-9 && a[1] + a[3] <= b[1] + b[3] + 1e-9;
}

/** Display raw intersections, including expected support overlaps. This is NOT a physics gate. */
export function projectionRecords(state, phase, plan, unit, revised = true) {
  const scale = plan.coordinates.worldPerImage, support = plan.selectedDesign.support;
  const objects = [
    { id: 'player-feet', bounds: centerBox(state.actors.player, 44 / scale), actor: true },
    { id: 'shen-feet', bounds: centerBox(state.actors.shen, 40 / scale), actor: true },
    { id: 'lamp-outer', bounds: centerBox(state.lampCenter, 26 / scale) },
    ...(revised ? [{ id: 'hand-marker', bounds: centerBox(state.handPoint, 6 / scale) }] : []),
  ];
  const records = [];
  for (const object of objects) for (const obstacle of unit.layers[0].obstacles) {
    const bounds = intersection(object.bounds, obstacle.bounds);
    if (!bounds) continue;
    const ownSupport = revised && !object.actor && obstacle.id === support.parentObstacleId && inside(bounds, support.bounds)
      && (state.lampSupport === support.id || phase?.allowedProjectionOverlapWith?.includes(obstacle.id));
    records.push({ object: object.id, obstacle: obstacle.id, bounds,
      classification: ownSupport ? 'support-projection-exception-pending-height' : 'unresolved-projection-conflict' });
  }
  const actors = objects.filter(o => o.actor), lamp = objects.find(o => o.id === 'lamp-outer');
  const pair = intersection(actors[0].bounds, actors[1].bounds);
  if (pair) records.push({ object: actors[0].id, obstacle: actors[1].id, bounds: pair, classification: 'unresolved-projection-conflict' });
  for (const actor of actors) {
    const bounds = intersection(lamp.bounds, actor.bounds);
    if (bounds) records.push({ object: lamp.id, obstacle: actor.id, bounds,
      classification: revised && actor.id === 'shen-feet' && state.handContact
        ? 'held-lamp-carrier-projection-contact-pending-pose' : 'unresolved-projection-conflict' });
  }
  return records;
}

const phaseLabels = {
  'approach-front-leaf': '接近承灯面', 'reach-handle': '伸手到灯把', 'grasp-supported-handle': '抓住仍受支撑的灯',
  'lift-clear-of-front-leaf': '原位提起 · 高度未定', 'withdraw-to-v1-carry': '抽离并接回旧携灯点',
  'shen-carry-table-to-stairs': '旧路线 1 · 携灯到阶前', 'place-stairs-move': '阶前 · 灯平移到放置点',
  'place-stairs-lower': '阶前 · 下降受支撑', 'place-stairs-release': '阶前 · 松手', 'place-stairs-hand-return': '阶前 · 收手',
  'shen-clear-door-after-lamp': '旧路线 · 沈让开门口', 'player-enter': '旧路线 · 玩家入殿',
  'shen-reach-stairs-lamp': '旧路线 · 沈回到阶前灯旁', 'pickup-stairs-reach': '阶前再取 · 伸手',
  'pickup-stairs-grasp': '阶前再取 · 抓持', 'pickup-stairs-lift': '阶前再取 · 原位提起',
  'pickup-stairs-withdraw': '阶前再取 · 抽离', 'shen-carry-stairs-to-column': '旧路线 · 携灯到柱脚',
  'place-column-move': '柱脚 · 平移灯', 'place-column-lower': '柱脚 · 下降受支撑',
  'place-column-release': '柱脚 · 松手', 'place-column-hand-return': '柱脚 · 收手',
  'shen-take-stance': '旧路线 · 沈站位', 'player-take-stance': '旧路线 · 玩家站位',
  'player-turn-half-step': '旧路线 · 转半步', 'player-enter-wrist-side': '旧路线 · 内侧进身参照',
  'shen-settle-at-column': '旧路线 · 沈退柱旁', 'player-approach-aftermath': '旧路线 · 战后靠近参照',
  'player-return-to-threshold': '旧路线 · 玩家返回门槛',
  'abort-return-lamp-to-support': '取消 1 · 反向放回台面上方', 'abort-lower-to-support': '取消 2 · 原位下降',
  'abort-release-supported-handle': '取消 3 · 受支撑后松手', 'abort-return-hand': '取消 4 · 收手', 'abort-retreat': '取消 5 · 沈退回起点',
};

// Serialized into the standalone page; no external script, game state or mutation API.
function installReview(data) {
  const plan = data.plan, unit = data.unit, layer = unit.layers[0], scale = plan.coordinates.worldPerImage;
  const $ = id => document.getElementById(id), mode = $('mode'), branch = $('branch'), phaseSelect = $('phase'), slider = $('fraction');
  const image = new Image(); let ready = false;
  const phases = () => branch.value === 'main' ? plan.phaseModel.main : plan.phaseModel.cancelBranch.phases;
  const pretty = p => '(' + p.map(v => v.toFixed(4).replace(/\.?0+$/, '')).join(', ') + ')';
  const labels = data.phaseLabels;
  function fillPhases() {
    phaseSelect.replaceChildren(...phases().map((p, i) => { const o = document.createElement('option'); o.value = p.id; o.textContent = (i + 1) + ' · ' + labels[p.id]; return o; }));
    slider.value = '0'; draw();
  }
  function stateAt() {
    if (mode.value === 'old') return { actors: { shen: plan.retainedV1Gap.carrierFeet.slice(), player: [625, 358] },
      lampCenter: plan.retainedV1Gap.lampCenter.slice(), lampSupport: 'original-table-unverified', lampLift: 0, handPoint: null, handContact: false };
    return samplePhase(phases().find(p => p.id === phaseSelect.value), Number(slider.value) / 1000, plan.selectedDesign.initialLamp.handleOffsetImage);
  }
  function transform(canvas, bounds) {
    const [x, y, w, h] = bounds, z = Math.min((canvas.width - 48) / w, (canvas.height - 48) / h);
    return { z, ox: (canvas.width - w * z) / 2 - x * z, oy: (canvas.height - h * z) / 2 - y * z };
  }
  function geometry(canvas, bounds, state, phase, records, revised, overview = false) {
    const ctx = canvas.getContext('2d'), { z, ox, oy } = transform(canvas, bounds);
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#273c3b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const rect = (b, fill, stroke, dash = []) => { ctx.save(); ctx.setLineDash(dash); ctx.lineWidth = 2; if (fill) { ctx.fillStyle = fill; ctx.fillRect(ox + b[0] * z, oy + b[1] * z, b[2] * z, b[3] * z); } if (stroke) { ctx.strokeStyle = stroke; ctx.strokeRect(ox + b[0] * z, oy + b[1] * z, b[2] * z, b[3] * z); } ctx.restore(); };
    const path = (points, color, dashed = true) => { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dashed ? [6, 5] : []); ctx.beginPath(); points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](ox + p[0] * z, oy + p[1] * z)); ctx.stroke(); ctx.restore(); };
    const label = (p, text, color) => { ctx.font = (overview ? '16' : '19') + 'px system-ui'; ctx.fillStyle = color; ctx.fillText(text, ox + p[0] * z, oy + p[1] * z); };
    for (const f of layer.floors) rect(f.bounds, '#dbe4cf', '#6e8b70');
    for (const o of layer.obstacles) rect(o.bounds, '#786052', '#4c382f');
    for (const t of layer.thresholds) rect(t.bounds, '#c9b77e', '#977a3e');
    if (revised) {
      rect(plan.selectedDesign.support.bounds, '#81c8c5bb', '#075b62', [7, 4]);
      rect(plan.selectedDesign.support.supportBraceBounds, '#41848baa', '#093b43');
      if (!overview && bounds[2] < 200) {
        label([574, 179], '供桌／台座：整块仍阻挡', '#fff2df');
        label([638, 200], '新承灯面 + 支撑', '#133b3e');
      }
    }
    if (phase && revised) {
      for (const [field, color] of [['feetPolyline', '#345daa'], ['lampPolyline', '#9d6500'], ['handPolyline', '#a0378a']]) if (phase[field]) path(phase[field], color);
    }
    const old = plan.retainedV1Gap;
    rect(centerBox(old.lampCenter, 18 / scale), null, '#c94e53', [4, 3]);
    path([old.lampCenter, old.carrierFeet], '#d37679');
    if (!overview && bounds[2] < 200) label([576, 230], '旧 (625,184) → 脚点：156.78 世界，未关闭', '#7f303b');
    for (const [id, size, color, name] of [['player', 44, '#12674d', 'P · 44'], ['shen', 40, '#285dab', '沈 · 40']]) {
      rect(centerBox(state.actors[id], size / scale), color + '33', color);
      label([state.actors[id][0] + size / scale / 2 + 1, state.actors[id][1] + 1], name, color);
    }
    rect(centerBox(state.lampCenter, 26 / scale), null, '#ad6700', [4, 3]);
    rect(centerBox(state.lampCenter, 18 / scale), '#f9ce65', '#64470f');
    for (const r of records) {
      const [x, y, w, h] = r.bounds, color = r.classification.startsWith('support-') ? '#c35b22' : r.classification.startsWith('held-') ? '#8a3ab4' : '#d12039';
      rect(r.bounds, color + '44', color);
      ctx.save(); ctx.beginPath(); ctx.rect(ox + x * z, oy + y * z, w * z, h * z); ctx.clip(); ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      for (let d = -h * z; d < w * z; d += 6) { ctx.beginPath(); ctx.moveTo(ox + x * z + d, oy + y * z); ctx.lineTo(ox + x * z + d + h * z, oy + (y + h) * z); ctx.stroke(); } ctx.restore();
    }
    if (revised) {
      const handle = state.lampCenter.map((v, i) => v + plan.selectedDesign.initialLamp.handleOffsetImage[i]);
      rect(centerBox(state.handPoint, 6 / scale), '#da87ce55', '#982782');
      // This segment connects two projected points; it is deliberately not an arm/skeleton.
      path([state.handPoint, handle], '#982782');
      path([[handle[0] - 0.7, handle[1]], [handle[0] + 0.7, handle[1]]], '#f9f7ef', false);
      path([[handle[0], handle[1] - 0.7], [handle[0], handle[1] + 0.7]], '#f9f7ef', false);
    }
    ctx.fillStyle = '#f8f1dc'; ctx.font = '16px system-ui'; ctx.fillText(overview ? '全殿定位 · 完整双人脚框' : '原图坐标 · 地面与器物投影', 12, 20);
  }
  function draw() {
    if (!ready) return;
    const revised = mode.value === 'new', phase = phases().find(p => p.id === phaseSelect.value), t = revised ? Number(slider.value) / 1000 : 0;
    const state = stateAt(), records = projectionRecords(state, revised ? phase : null, plan, unit, revised);
    const view = $('view').value, close = view === 'contact' || (view === 'auto' && (!revised || branch.value === 'cancel' || phases().indexOf(phase) < 5));
    const bounds = close ? [558, 160, 134, 78] : unit.viewBounds;
    geometry($('stage'), bounds, state, phase, records, revised);
    geometry($('overview'), unit.viewBounds, state, phase, records, revised, true);
    const ref = $('reference'), ctx = ref.getContext('2d'), tr = transform(ref, bounds);
    ctx.fillStyle = '#e5dcc8'; ctx.fillRect(0, 0, ref.width, ref.height);
    const [x, y, w, h] = bounds;
    ctx.drawImage(image, x, y, w, h, tr.ox + x * tr.z, tr.oy + y * tr.z, w * tr.z, h * tr.z);
    $('fraction-value').textContent = (t * 100).toFixed(1) + '%';
    for (const id of ['branch', 'phase', 'fraction', 'start', 'end', 'next']) $(id).disabled = !revised;
    $('next').disabled = !revised || t !== 1 || phases().indexOf(phase) === phases().length - 1;
    $('cancel').disabled = !revised || branch.value !== 'main' || phase.id !== plan.phaseModel.cancelBranch.fromPhase || t !== 1;
    $('state').textContent = (revised ? labels[phase.id] + '\n' + phase.id : 'v1 原缺口静态参照 · 无取灯轨迹') + '\n沈脚点 ' + pretty(state.actors.shen) + '  玩家 ' + pretty(state.actors.player)
      + '\n灯心 ' + pretty(state.lampCenter) + (revised ? '\n假设手点 ' + pretty(state.handPoint) : '\n旧方案没有已验证手点')
      + '\n受支撑：' + (state.lampSupport || '无 · 假设由手持住') + '\n抓持：' + (state.handContact ? '是（仅状态）' : '否');
    $('z-value').textContent = 'lift = ' + state.lampLift.toFixed(3) + '（无单位，实际灯高 = 未知）';
    $('z-fill').style.width = (state.lampLift * 100) + '%';
    $('phase-note').textContent = !revised ? '原灯与新灯属于不同初始设计；切换方案不是移动过程。旧156.78缺口保留。'
      : (phase.note || phase.phaseMeaning || phase.allowedOverlapMeaning || '按原提案点列手动查看，没有动作时长。')
        + (phase.kind === 'contact' ? ' 抓持/松手只在本阶段100%提交；XY不变。' : phase.kind === 'lift' ? ' 0→1仅为符号提起顺序；上提开始即离开支撑，下降到100%才重新受支撑。' : '');
    const list = $('overlaps'); list.replaceChildren();
    for (const r of records) {
      const item = document.createElement('li');
      item.textContent = r.object + ' × ' + r.obstacle + '：' + (r.classification.startsWith('support-') ? '橙斜线 · 自身支撑投影例外；高度仍待审' : r.classification.startsWith('held-') ? '紫斜线 · 携灯人与灯的接触投影；姿态待审' : '红斜线 · 未解决的投影冲突') + '，交集 [' + r.bounds.map(v => v.toFixed(4)).join(', ') + ']'; list.append(item);
    }
    if (!records.length) { const item = document.createElement('li'); item.textContent = '本姿态未发现所列矩形的投影交叠；不代表骨骼、物理、连续扫掠或可达通过。'; list.append(item); }
    $('overlap-count').textContent = records.length + ' 条当前投影交集（全部保留显示）';
    window.__TEMPLE_CONTACT_REVIEW__ = { ready, mode: mode.value, branch: branch.value, phase: revised ? phase.id : 'retained-v1-gap', fraction: t, state,
      records, viewBounds: bounds, supportVisible: revised, obstacleBounds: layer.obstacles.map(o => o.bounds),
      sourceSha256: data.plan.source.sha256, imageNaturalSize: [image.naturalWidth, image.naturalHeight],
      referenceUnannotated: true, scriptedOnly: true, automaticPlayback: false, animationVerified: false,
      physicsVerified: false, actualLampHeight: null, skeleton: null, userReview: 'pending', artReview: 'pending', productionApproved: false };
  }
  mode.addEventListener('change', () => { branch.value = 'main'; fillPhases(); });
  branch.addEventListener('change', fillPhases);
  phaseSelect.addEventListener('change', () => { slider.value = '0'; draw(); });
  slider.addEventListener('input', draw); $('view').addEventListener('change', draw);
  $('start').addEventListener('click', () => { slider.value = '0'; draw(); });
  $('end').addEventListener('click', () => { slider.value = '1000'; draw(); });
  $('next').addEventListener('click', () => { phaseSelect.selectedIndex++; slider.value = '0'; draw(); });
  $('cancel').addEventListener('click', () => { branch.value = 'cancel'; fillPhases(); });
  image.onload = () => { ready = true; fillPhases(); };
  image.onerror = () => { $('state').textContent = 'v14 原图加载失败；此页未就绪。'; };
  image.src = data.imageUrl;
}

export async function buildReview() {
  const bindings = [], bound = async path => { const b = await readFile(resolve(root, path)); bindings.push({ path, sha256: sha(b) }); return b; };
  const plan = JSON.parse(await bound(proposalPath));
  for (const binding of plan.sourceBindings) assert.equal(sha(await bound(binding.path)), binding.sha256, 'Changed source: ' + binding.path);
  for (const name of ['productionApproved', 'animationVerified', 'physicalReachVerified', 'verticalClearanceVerified']) assert.equal(plan[name], false);
  for (const name of ['userReview', 'artReview']) assert.equal(plan[name], 'pending');
  const base = JSON.parse(await readFile(resolve(root, 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json')));
  const unit = base.units.find(u => u.id === 'temple');
  const meta = await sharp(await readFile(resolve(root, plan.source.path))).metadata();
  assert.deepEqual([meta.width, meta.height], [plan.source.width, plan.source.height]);
  for (const phases of [plan.phaseModel.main, plan.phaseModel.cancelBranch.phases]) {
    for (let i = 1; i < phases.length; i++) assert.deepEqual(phases[i].start, phases[i - 1].end);
    for (const phase of phases) assert.ok(phaseLabels[phase.id], 'Unlabelled phase: ' + phase.id);
  }
  assert.deepEqual(plan.phaseModel.main[0].start, plan.phaseModel.initialState);
  assert.deepEqual(plan.phaseModel.cancelBranch.phases[0].start, plan.phaseModel.main.find(p => p.id === plan.phaseModel.cancelBranch.fromPhase).end);
  assert.deepEqual(plan.phaseModel.cancelBranch.phases.at(-1).end, plan.phaseModel.initialState);
  await bound('tools/build-temple-contact-review.mjs');
  const out = resolve(root, reviewDirectory);
  const data = { schemaVersion: 1, kind: 'manual-temple-contact-review-not-animation', plan, unit, phaseLabels,
    sourceBindings: bindings, imageUrl: relative(out, resolve(root, plan.source.path)).replaceAll('\\', '/'),
    userReview: 'pending', artReview: 'pending', productionApproved: false,
    viewSemantics: { contactBounds: [558, 160, 134, 78], wholeTempleBounds: unit.viewBounds,
      phaseProgress: 'arc-length position, not time; contact transitions at 100%; lift is dimensionless',
      reference: 'unannotated crop from original v14, not a rendering of the new furniture',
      oldMode: 'static retained gap; mode/branch/phase selection is a review jump, never a gameplay transition' } };
  const script = [alongPolyline, samplePhase, centerBox, intersection, inside, projectionRecords, installReview].map(f => f.toString()).join('\n');
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>正殿 · 供桌取灯接触审阅</title>
<style>
:root{font-family:system-ui,"Microsoft YaHei",sans-serif;color:#273c3b;background:#ede8da;line-height:1.55}*{box-sizing:border-box}body{max-width:1500px;margin:auto;padding:24px}a{color:#23616c}h1{font-size:30px;margin:4px 0 10px}h2{font-size:18px;margin:0 0 10px}p{margin:8px 0}.eyebrow{font-size:12px;letter-spacing:.12em;color:#58716e}.badge{display:inline-block;font-size:13px;padding:3px 10px;border:1px solid #b49d71;border-radius:20px;margin:4px 6px 4px 0}.warning{border-left:4px solid #ac6538;padding:8px 12px;background:#f8efdc;color:#71462b}.controls{display:grid;grid-template-columns:1fr 1fr 1.6fr 1fr;gap:12px;margin:18px 0 12px}label{display:flex;flex-direction:column;gap:5px;font-size:14px;min-width:0}select,button,input{font:inherit;color:inherit}select,button{padding:8px 10px;border:1px solid #9baca3;background:#fffdf4;border-radius:5px;max-width:100%;min-width:0}select{width:100%}button{cursor:pointer}button:disabled,select:disabled,input:disabled{opacity:.5;cursor:default}.scrub{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0 18px}.scrub label{flex:1 1 260px}.scrub input{width:100%;accent-color:#27676b}.panels{display:grid;grid-template-columns:1fr 1fr;gap:16px}.panel{background:#fcf9ed;border:1px solid #d6d0bf;padding:14px;min-width:0;border-radius:8px}figure{margin:0}figcaption{margin:8px 0;font-size:13px;color:#56645d}canvas{display:block;width:100%;height:auto;border:1px solid #c2c6b4}.lower{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:16px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.65 ui-monospace,Consolas,monospace;margin:8px 0}.legend{display:flex;flex-wrap:wrap;gap:5px 16px;margin:12px 0;font-size:13px}.legend span:before{content:'■ ';color:var(--color)}.gauge{height:10px;background:#e5dac0;border-radius:10px;overflow:hidden;margin:8px 0}.gauge>div{height:100%;background:#b08b3f;width:0}li{margin:7px 0;overflow-wrap:anywhere}.muted{color:#59665e;font-size:13px}details{margin-top:18px}summary{cursor:pointer}code{overflow-wrap:anywhere}#overview{max-height:300px;object-fit:contain;background:#273c3b}#phase-note{min-height:48px}@media(max-width:760px){body{padding:14px}h1{font-size:25px}.controls{grid-template-columns:1fr 1fr}.panels,.lower{grid-template-columns:minmax(0,1fr)}.scrub label{flex-basis:100%}.panel{padding:10px}}
</style></head><body><header><div class="eyebrow">M01 / 独立候选 / 手动接触编排</div><h1>从供桌上取灯，再接回旧路线</h1><span class="badge">用户 pending</span><span class="badge">美术 pending</span><span class="badge">生产未批准</span><p class="warning" id="claims">假设手点／灯高：无骨骼、无物理、无动画验证。滑条仅查看点列位置，不是时间或自动播放；lift 0→1 无单位，不能证明竖向净空。</p></header>
<p id="gap">旧灯 (625,184) 到脚点 (625,216)：<strong>156.78 世界单位，原缺口未关闭</strong>。新初始灯 (627,208) 位于拟议承灯面；这是需新绘审阅的家具设计。</p>
<div class="controls"><label>初始设计对照<select id="mode"><option value="new">v2 · 新承灯面提案</option><option value="old">v1 · 原156.78缺口</option></select></label><label>编排序列<select id="branch"><option value="main">主序列 · 29阶段</option><option value="cancel">取消退回 · 5阶段</option></select></label><label>手动相位<select id="phase"></select></label><label>查看范围<select id="view"><option value="auto">随阶段 · 取灯局部／全殿</option><option value="contact">固定供桌局部</option><option value="whole">固定全殿</option></select></label></div>
<div class="scrub"><label for="fraction">阶段内路径比例 <output id="fraction-value">0%</output><input id="fraction" type="range" min="0" max="1000" step="1" value="0"></label><button id="start">阶段起点</button><button id="end">阶段终点</button><button id="next">下一阶段起点</button><button id="cancel">从抽离终点取消</button></div>
<p class="muted">方案／序列／相位选择会跳到独立审阅状态，不代表游戏瞬移。「下一阶段」只在当前终点启用；取消分支只承接抽离终点。完整44／40脚框保持，原供桌台座整体阻挡保持。</p>
<div class="panels"><section class="panel"><h2>候选几何 · 支撑例外仍可见</h2><canvas id="stage" width="920" height="560" aria-label="候选地面、静态障碍、新构件、完整脚框及灯与手的投影"></canvas><div class="legend"><span style="--color:#7e9f7a">候选地面</span><span style="--color:#786052">原供桌／墙柱</span><span style="--color:#287e86">新承灯面／托架</span><span style="--color:#285dab">沈40脚框</span><span style="--color:#12674d">玩家44脚框</span><span style="--color:#ad6700">灯18底座／26虚线外框</span><span style="--color:#982782">假设手点／白十字灯把</span><span style="--color:#c35b22">支撑投影交叠斜线</span><span style="--color:#d12039">未解决交叠</span></div></section>
<section class="panel"><h2>v14 原图 · 单独并列对照</h2><canvas id="reference" width="920" height="560" aria-label="v14原图未叠加新设计的同范围局部"></canvas><p id="reference-note">仅裁取同一原图范围，不画新构件或角色。<strong>新承灯面没有画在 v14 中</strong>；左图是拟议几何，不是已完成美术。</p><p class="muted">坐标采用1254²原图；6144²世界及全部新尺寸是假设。v14 SHA：<code>${plan.source.sha256}</code></p></section></div>
<div class="lower"><section class="panel"><h2>接触与高度假设</h2><pre id="state" aria-live="polite">正在加载v14…</pre><strong id="z-value"></strong><div class="gauge" aria-hidden="true"><div id="z-fill"></div></div><p id="phase-note"></p><p class="muted">脚点不是肩；紫色标记不是手掌或整条手臂。原位提起时XY固定，不用向屏幕上方移动冒充真实高度。支持状态转换不等于动画完成。</p></section>
<section class="panel"><h2 id="overlap-count">投影交集</h2><ul id="overlaps"></ul><p class="warning">支撑例外仅限新承灯面 [621,188,12,23] 内的交集；不是取消供桌碰撞。角色脚框没有例外。当前没有真实高度、手臂或灯罩资产验证。</p><canvas id="overview" width="660" height="450" aria-label="全殿定位与另一人物完整脚框"></canvas></section></div>
<details><summary>来源、旧路线与未闭合项</summary><p>本页保留原12条角色路线；提供29个主阶段和5个取消阶段。此前581项平面断言与1664次原解析器调用属于数据提案证据，本页面QA不替代或重跑物理验收。</p><ul><li>真实肩肘腕、臂长、灯高、抬升净空、动作时长未定义。</li><li>新承灯面须作为供桌连体构件审阅；独立小几不能替代正文“供桌”。</li><li>两刀窗口、灯影、层间遮挡、完整章路线、出生、高清及生产仍未通过。</li></ul><p><a href="../evidence/2026-11-29/temple-lamp-contact-v2.md">原取灯提案与未闭合项</a> · <a href="temple-contact-review.json">本页数据与哈希</a> · <a href="encounter-space-review.html">保留的旧四场相位页</a></p></details>
<script id="data" type="application/json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script><script>${script}\ninstallReview(JSON.parse(document.getElementById('data').textContent));</script></body></html>`;
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, 'temple-contact-review.json'), JSON.stringify(data, null, 2) + '\n');
  await writeFile(resolve(out, 'temple-contact-review.html'), html);
  const result = { status: 'BUILT_UNAPPROVED_REVIEW', outputs: ['temple-contact-review.html', 'temple-contact-review.json'].map(name => `${reviewDirectory}/${name}`),
    phases: { main: plan.phaseModel.main.length, cancel: plan.phaseModel.cancelBranch.phases.length }, sourceBindings: bindings.length, productionApproved: false };
  console.log(JSON.stringify(result)); return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await buildReview();
