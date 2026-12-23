import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--out');
if (arg < 0 || !process.argv[arg + 1]) throw new Error('Provide a NEW --out evidence directory');
const out = resolve(root, process.argv[arg + 1]);
const within = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!within || within.startsWith('..') || isAbsolute(within)) throw new Error('Evidence directory must be inside tasks/campaign-refactor/evidence');
await mkdir(dirname(out), { recursive: true });
await mkdir(out); // Existing evidence is never overwritten, including after a failed run.
const pageRoot = 'tasks/campaign-refactor/review-2026-11-28/';
const proposalPath = 'tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json';
const hash = b => createHash('sha256').update(b).digest('hex');
const stdout = [], stderr = [];
const report = { kind: 'isolated-headless-gate-clearance-page-qa-not-gameplay', startedAt: new Date().toISOString(),
  status: 'RUNNING', checks: [], sources: [], productionApproved: false, userReview: 'pending', artReview: 'pending',
  scope: 'CLI file URL, fresh owned profile, actual CDP mouse/keyboard controls; no existing browser, full game regression, collision acceptance or art approval.',
  node: process.version };
const log = s => { stdout.push(s); console.log(s); };
const pass = (name, detail = {}) => { report.checks.push({ name, status: 'PASS', ...detail }); log('PASS ' + name); };
const closeTo = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const vectorClose = (a, b) => { assert.equal(a.length, b.length); a.forEach((n, i) => closeTo(n, b[i])); };
const box = (p, h) => [p[0] - h, p[1] - h, 2 * h, 2 * h];
const corners = b => [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]]];
const overlap = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
// Independent slab oracle: renderer uses polygon-edge intersections, not this routine.
function slab(origin, unit, b) {
  let enter = -Infinity, exit = Infinity;
  for (let i = 0; i < 2; i++) {
    if (Math.abs(unit[i]) < 1e-12) { if (origin[i] < b[i] || origin[i] > b[i] + b[i + 2]) return Infinity; }
    else { const a = (b[i] - origin[i]) / unit[i], z = (b[i] + b[i + 2] - origin[i]) / unit[i]; enter = Math.max(enter, Math.min(a, z)); exit = Math.min(exit, Math.max(a, z)); }
  }
  return exit >= enter && enter > 1e-9 ? enter : Infinity;
}
function inside(p, polygon) {
  let yes = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
let browser, D, data;
try {
  for (const path of ['tools/build-gate-clearance-review.mjs', 'tools/verify-gate-clearance-review.mjs',
    pageRoot + 'gate-clearance-review.html', pageRoot + 'gate-clearance-review.json', proposalPath,
    'tools/lib/browser-cdp.mjs', 'tools/lib/headless-runtime.mjs']) {
    report.sources.push({ path, sha256: hash(await readFile(resolve(root, path))) });
  }
  data = JSON.parse(await readFile(resolve(root, pageRoot + 'gate-clearance-review.json')));
  D = JSON.parse(await readFile(resolve(root, proposalPath)));
  assert.deepEqual(data.proposal, D);
  assert.equal(D.productionApproved, false);
  for (const b of data.sourceBindings) assert.equal(hash(await readFile(resolve(root, b.path))), b.sha256, b.path);
  report.sourceBindings = data.sourceBindings;
  browser = await openBrowser(pathToFileURL(resolve(root, pageRoot + 'gate-clearance-review.html')).href, { width: 1440, height: 1100 });
  const snap = () => browser.read('window.__GATE_CLEARANCE_REVIEW__');
  const deadline = Date.now() + 10000;
  while (!(await snap())) { if (Date.now() > deadline) throw new Error('Page initialization timeout'); await delay(40); }
  const key = async (name, virtual) => {
    for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual });
  };
  const click = async id => {
    const r = await browser.read(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await browser.click(r.x, r.y);
  };
  const select = async (id, value) => {
    const index = await browser.read(`Array.from(document.getElementById(${JSON.stringify(id)}).options).findIndex(o=>o.value===${JSON.stringify(value)})`);
    assert.ok(index >= 0, `Missing option ${value}`);
    await click(id); await key('Home', 36);
    for (let n = 0; n < index; n++) await key('ArrowDown', 40);
    await key('Enter', 13);
    assert.equal(await browser.read(`document.getElementById(${JSON.stringify(id)}).value`), value, `CDP select ${id}`);
  };
  const midpoint = async () => { await click('fraction'); await key('Home', 36); for (let i = 0; i < 5; i++) await key('PageUp', 33); assert.equal((await snap()).fraction, .5); };
  const screenshot = async name => { await browser.read('document.getElementById("stage").scrollIntoView({block:"center"})'); await browser.capture(resolve(out, name)); };
  const geometry = async id => {
    const expected = D.geometryVariants.find(v => v.id === id).layer, s = await snap();
    assert.equal(s.variant, id);
    assert.deepEqual(s.obstacles, expected.obstacles.map(o => ({ id: o.id, bounds: o.bounds })));
    assert.deepEqual(s.floors, expected.floors.map(f => ({ id: f.id, bounds: f.bounds })));
    const actual = await browser.read(`Array.from(document.querySelectorAll('#structure rect')).map(e=>({id:e.dataset.obstacleId,bounds:['x','y','width','height'].map(k=>Number(e.getAttribute(k)))}))`);
    assert.deepEqual(actual, s.obstacles);
    const floorActual = await browser.read(`Array.from(document.querySelectorAll('#ground rect')).map(e=>({id:e.dataset.floorId,bounds:['x','y','width','height'].map(k=>Number(e.getAttribute(k)))}))`);
    assert.deepEqual(floorActual, s.floors);
  };
  const noAttack = async () => {
    assert.equal((await snap()).attack, null);
    assert.equal(await browser.read(`document.querySelectorAll('#attack-domain,#raw-pressure-sector,#clipped-pressure-sector,#source-60-sector,#pillar-shadow,#pillar-shadow-outline,#cover-guard').length`), 0);
  };
  const actualRect = id => browser.read(`['x','y','width','height'].map(k=>Number(document.getElementById(${JSON.stringify(id)}).getAttribute(k)))`);
  const actualPolygon = id => browser.read(String.raw`(document.getElementById(${JSON.stringify(id)}).getAttribute('d').match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)||[]).reduce((a,v,i,all)=>{if(i%2===0)a.push([Number(v),Number(all[i+1])]);return a},[])`);
  let s = await snap();
  assert.equal(s.variant, 'v2-33px-landing'); assert.equal(s.phaseCount, 19);
  assert.deepEqual(await browser.read('Array.from(document.getElementById("phase").options).map(o=>o.value)'), D.phases.map(p => p.id));
  assert.equal(s.productionApproved, false); assert.equal(s.userReview, 'pending'); assert.equal(s.artReview, 'pending');
  await geometry(s.variant); await noAttack();
  assert.equal(await browser.read('document.querySelectorAll("#failures li").length'), 15);
  assert.equal(await browser.read('document.body.textContent.includes("[object Object]")'), false);
  assert.equal(await browser.read('document.querySelectorAll("#stage image").length'), 0);
  assert.equal(await browser.read('document.getElementById("reference-image").complete && document.getElementById("reference-image").naturalWidth'), 1254);
  pass('Source bindings, full proposal data, pending flags, 19 phases and separate original image');

  await select('phase', 'g2-first-open-retreat'); await midpoint(); s = await snap();
  vectorClose(s.player, [620, 1069.5]); closeTo(s.doorAngle, 45);
  vectorClose(s.npc, [602 + 20 * Math.cos(20 * Math.PI / 180), 1034 - 20 * Math.sin(20 * Math.PI / 180)]);
  const cos = Math.SQRT1_2;
  const expectedDoor = corners([0, -1, 35, 2]).map(([u, v]) => [602 + (u + v) * cos, 1034 + (-u + v) * cos]);
  const drawnDoor = await actualPolygon('door'); expectedDoor.forEach((p, i) => vectorClose(drawnDoor[i], p));
  assert.deepEqual(s.frameIds, ['v2-hinge-stub', 'v2-hinge-knee', 'v2-east-latch-panel']);
  const frame = await browser.read(`Array.from(document.querySelectorAll('#fixed-frame rect')).map(e=>({id:e.dataset.frameId,bounds:['x','y','width','height'].map(k=>Number(e.getAttribute(k)))}))`);
  assert.deepEqual(frame, D.fixedDoorFrame.map(f => ({ id: f.id, bounds: f.bounds })));
  assert.equal(await browser.read('document.querySelectorAll("#full-sweep").length'), 1);
  assert.equal(await browser.read('(document.getElementById("full-sweep").getAttribute("d").match(/M/g)||[]).length'), 360);
  assert.equal(await browser.read('(document.getElementById("full-sweep").getAttribute("d").match(/Z/g)||[]).length'), 360);
  vectorClose(await actualRect('player-body'), box(s.player, 22 / (6144 / 1254)));
  vectorClose(await actualRect('npc-body'), box(s.npc, 20 / (6144 / 1254)));
  await screenshot('01-door-half-open.png');
  pass('Real CDP slider at 50%, door rotation, NPC arc, full AABBs and 360 independent sweep subpaths', { state: s });

  await select('phase', 'g2-enter-turn-bay'); await midpoint(); s = await snap();
  vectorClose(s.player, [610.5, 1075]);
  await click('end'); vectorClose((await snap()).player, [599.5, 1066.5]);
  pass('Arc-length path across unequal segments and real endpoint button');

  await select('phase', 'g2-column-blocked-cut'); s = await snap();
  assert.equal(s.attack.id, 'cut-toward-pillar'); assert.equal(s.attack.reachWorld, 170); assert.equal(s.attack.existingReachWorld, 60);
  vectorClose(s.player, [589.5, 1060]); vectorClose(s.npc, [609, 1032]);
  const raw = await actualPolygon('raw-pressure-sector'), clipped = await actualPolygon('clipped-pressure-sector');
  assert.deepEqual(raw, s.attack.raw); assert.deepEqual(clipped, s.attack.clipped);
  vectorClose(await actualRect('cover-guard'), D.attackSemantics.coverGuardBox);
  const source60 = await actualPolygon('source-60-sector');
  source60.slice(1).forEach(p => closeTo(Math.hypot(p[0] - 600, p[1] - 1037) * (6144 / 1254), 60, 1e-7));
  const column = [584, 1036, 14, 14], blockers = [...s.obstacles.map(o => o.bounds), ...D.fixedDoorFrame.map(f => f.bounds), [601, 999, 2, 35]];
  for (let i = 1; i < raw.length; i++) {
    const dx = raw[i][0] - 600, dy = raw[i][1] - 1037, r = Math.hypot(dx, dy), unit = [dx / r, dy / r];
    const expectedDistance = Math.min(170 / (6144 / 1254), ...blockers.map(b => slab([600, 1037], unit, b)));
    closeTo(Math.hypot(clipped[i][0] - 600, clipped[i][1] - 1037), expectedDistance, 1e-7);
  }
  const guardedCorners = corners(D.attackSemantics.coverGuardBox);
  assert.ok(guardedCorners.every(p => p[1] > 1050));
  for (const target of [...guardedCorners, [589.5, 1060]]) {
    assert.ok(inside(target, raw), 'Complete guard must start inside pressure sector');
    assert.ok(!inside(target, clipped), 'No phantom reachable knife behind pillar');
    const distance = Math.hypot(target[0] - 600, target[1] - 1037), unit = [(target[0] - 600) / distance, (target[1] - 1037) / distance];
    assert.ok(slab([600, 1037], unit, column) < distance, 'Pillar alone must block before target');
    assert.ok(s.attack.shadow.some(poly => inside(target, poly)), 'Visible pillar-shadow contour must contain guard');
  }
  assert.ok(s.attack.rayCount > 321, 'Corner angle events must supplement uniform rays');
  assert.equal(await browser.read('document.getElementById("pillar-shadow").getAttribute("stroke")'), 'none');
  assert.equal(s.attack.shadowOutlines.length, 1);
  assert.equal(await browser.read('(document.getElementById("pillar-shadow-outline").getAttribute("d").match(/M/g)||[]).length'), 1);
  assert.ok(await browser.read(`(()=>{const ids=Array.from(document.getElementById('stage').children).map(e=>e.id);return ['structure','fixed-frame','door','hinge'].every(id=>ids.indexOf(id)>ids.indexOf('attack-domain'))})()`));
  assert.notDeepEqual(D.clearanceDesign.clearSquareBounds, D.attackSemantics.coverGuardBox);
  await screenshot('02-column-shadow-full-box.png');
  pass('170 versus source 60, angle-event contours, slab first-hit oracle and whole guard in pillar shadow', {
    rays: s.attack.rayCount, shadowCells: s.attack.shadow.length, guard: D.attackSemantics.coverGuardBox,
    limitation: 'Renderer geometry only; current attack-sector has no occlusion. Full-box convex argument applies only at this fixed phase.' });

  await select('phase', 'g2-first-horizontal-cut'); s = await snap();
  assert.equal(s.attack.id, 'cut-toward-stairs'); assert.equal(s.guardShown, false);
  assert.equal(await browser.read('document.querySelectorAll("#cover-guard").length'), 0);
  await select('phase', 'g2-recovery-hold'); await noAttack();
  await select('phase', 'g2-hinge-window'); await midpoint();
  vectorClose((await snap()).player, [606.75, 1060]); await noAttack();
  await select('phase', 'g2-return-stairs'); await click('end');
  vectorClose((await snap()).player, [623, 1105]); await noAttack();
  pass('Both attack phases bind independently; recovery/window/return clear every attack visual');

  // Switch from an active attack into each old branch, then back, to catch stale overlays/state.
  await select('phase', 'g2-column-blocked-cut');
  for (const id of ['v1-9_5px', 'original-7px']) {
    await select('variant', id); await geometry(id); await noAttack(); s = await snap();
    assert.equal(s.phase, 'compare-static'); assert.equal(s.phaseCount, 3); assert.equal(s.fraction, 0);
    assert.equal(s.npc, null); assert.equal(s.doorAngle, null); assert.deepEqual(s.frameIds, []);
    assert.equal(await browser.read('document.querySelectorAll("#door,#fixed-frame,#turn-square,#full-sweep,#npc-body,#routes").length'), 0);
    const c = D.validation.result.comparison.find(v => v.id === id);
    vectorClose(s.player, c.mid);
    const overlaps = s.obstacles.filter(o => overlap(box(s.player, D.actors.player.halfImage), o.bounds)).length;
    assert.equal(overlaps, id === 'original-7px' ? 2 : 0);
    await select('phase', 'compare-north-step'); await click('end'); s = await snap();
    closeTo(s.player[1], c.mid[1] - D.movementEvidence.steadyStepImage);
    assert.equal(s.obstacles.filter(o => overlap(box(s.player, D.actors.player.halfImage), o.bounds)).length, id === 'original-7px' ? 2 : 1);
    await screenshot(id === 'original-7px' ? '04-original-7px-failure.png' : '03-old-9_5px-step-failure.png');
  }
  await select('variant', 'v2-33px-landing'); await geometry('v2-33px-landing'); await noAttack();
  assert.equal((await snap()).phase, 'g2-entry'); assert.equal((await snap()).phaseCount, 19);
  assert.ok(!(await snap()).obstacles.some(o => o.id.startsWith('v1-recess')));
  pass('All three branches rebuild exact floors/walls; no new door, actor, attack or phase leakage into old failures');

  const stationary = await snap(); await delay(450); assert.deepEqual(await snap(), stationary);
  assert.equal(await browser.read('document.querySelectorAll("audio,video").length'), 0);
  await browser.metrics(390, 844);
  assert.ok(await browser.read('document.documentElement.scrollWidth <= innerWidth'), 'Narrow viewport horizontal overflow');
  for (const id of ['variant', 'phase', 'fraction', 'start', 'end']) {
    const b = await browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {left:r.left,right:r.right,width:r.width}})()`);
    assert.ok(b.left >= 0 && b.right <= 390 && b.width > 20, `Control overflows: ${id}`);
  }
  await select('phase', 'g2-column-blocked-cut');
  await screenshot('05-narrow-column-shadow.png');
  await select('variant', 'original-7px'); await select('phase', 'compare-south-step'); await midpoint();
  assert.equal((await snap()).variant, 'original-7px'); await noAttack();
  await browser.read('window.scrollTo(0,0)'); await browser.capture(resolve(out, '06-narrow-controls.png'));
  await select('variant', 'v2-33px-landing'); await geometry('v2-33px-landing');
  pass('No automatic playback; 390px controls, real narrow selection/slider and reset remain usable');

  assert.deepEqual(browser.errors, []);
  assert.ok(browser.requests.every(url => url.startsWith('file:') || url.startsWith('data:')), 'Unexpected network request');
  for (const b of [...report.sources, ...data.sourceBindings]) assert.equal(hash(await readFile(resolve(root, b.path))), b.sha256, `Changed during QA: ${b.path}`);
  pass('No browser errors, no remote requests and all bound inputs unchanged during QA');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); stderr.push(report.error); console.error(report.error); process.exitCode = 1;
  if (browser) { try { await browser.capture(resolve(out, 'failure.png')); report.failureState = await browser.read('window.__GATE_CLEARANCE_REVIEW__'); } catch (captureError) { report.captureError = String(captureError); } }
  if (error.launchInfo) report.launchInfo = error.launchInfo;
} finally {
  if (browser) {
    report.browserErrors = browser.errors; report.requests = browser.requests;
    try { await browser.close(); } catch (error) { report.status = 'FAIL'; report.cleanupError = String(error); stderr.push(String(error)); process.exitCode = 1; }
    report.launchInfo = browser.launchInfo;
  }
  report.endedAt = new Date().toISOString();
  log(`${report.status} ${report.checks.length} checks; productionApproved=false; user/art=pending; out=${relative(root, out)}`);
  await writeFile(resolve(out, 'stdout.txt'), stdout.join('\n') + '\n', { flag: 'wx' });
  await writeFile(resolve(out, 'stderr.txt'), stderr.join('\n') + (stderr.length ? '\n' : ''), { flag: 'wx' });
  await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  const markdown = `**南门净空独立页面 QA：${report.status}**\n\n执行：${report.startedAt} → ${report.endedAt}。\n\n仅使用新建隔离配置的 headless 浏览器，file URL 与真实CDP鼠标/键盘操作；没有使用现有浏览器、桌面或Computer Use。页面渲染验证不批准物理、武器、世界大小、M01或美术。user/art pending，productionApproved false。\n\n${report.checks.map(c => '- '+c.status+' '+c.name).join('\n')}\n\n${report.error?'失败原文保存在stderr.txt和verification.json；修正后须换新证据目录。\n\n'+report.error+'\n':'浏览器已关闭；隔离profile清理状态：'+String(report.launchInfo?.profileRemoved)+'。\n'}\n限制：只检查所列关键相位和三分支切换，不是全游戏回归；170是压力刀域，60只作现有配置对照；源attack-sector无墙遮蔽。柱影解析条件依赖固定刀源，平台净空不等于全平台安全。\n\n来源哈希、交互状态、射线检查与启动参数见verification.json，字面输出见stdout.txt/stderr.txt，截图见本目录PNG。\n`;
  await writeFile(resolve(out, 'report.md'), markdown, { flag: 'wx' });
  const files = [];
  for (const name of await readdir(out)) files.push({ name, sha256: hash(await readFile(resolve(out, name))) });
  await writeFile(resolve(out, 'sha256.json'), JSON.stringify({ files }, null, 2) + '\n', { flag: 'wx' });
}
