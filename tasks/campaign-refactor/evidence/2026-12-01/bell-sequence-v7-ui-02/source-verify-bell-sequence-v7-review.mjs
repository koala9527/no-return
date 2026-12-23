import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv.indexOf('--out');
assert.ok(arg >= 0 && process.argv[arg + 1], 'Fresh --out required');
const out = resolve(root, process.argv[arg + 1]), rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
assert.ok(rel && !rel.startsWith('..') && !/^[A-Za-z]:/.test(rel), 'Evidence output inside workspace');
await fs.mkdir(dirname(out), { recursive: true }); await fs.mkdir(out); // never overwrite FAILED evidence
const day = 'tasks/campaign-refactor/evidence/2026-12-01/';
const page = 'tasks/campaign-refactor/review-2026-11-28/bell-sequence-v7-review.html', packetPath = page.replace('.html', '.json');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const hashFile = async path => hash(await fs.readFile(resolve(root, path)));
const report = { schemaVersion: 1, status: 'RUNNING', startedAt: new Date().toISOString(), checks: [], observations: [],
  sourceBindings: [], protectedSources: [], artifacts: [], sentInputs: [],
  userReview: 'pending', artReview: 'pending', productionApproved: false, firstTimePlayers: 0,
  limits: ['Native CDP input for prescribed 9-second review UI only; not player-controlled encounter acceptance.',
    'No JS seek/DOM value injection, synthetic dispatchEvent, virtual-time playback, existing profile, or desktop control.',
    'Geometry scope stays limited to separate frozen evidence. No claim of earlier player dodges, hand poses, full story or production.'] };
let browser, packet, finalState;
const pass = (name, evidence = {}) => { report.checks.push({ name, status: 'PASS', ...evidence }); console.log('PASS ' + name); };
const write = (name, obj) => fs.writeFile(resolve(out, name), JSON.stringify(obj, null, 2) + '\n', { flag: 'wx' });
try {
  packet = JSON.parse(await fs.readFile(resolve(root, packetPath)));
  report.sourceBindings = [...packet.sourceBindings];
  for (const path of [page, packetPath, 'tools/build-bell-sequence-v7-review.mjs', 'tools/verify-bell-sequence-v7-review.mjs',
    'tools/lib/browser-cdp.mjs', 'tools/lib/headless-runtime.mjs', day + 'run-spatial-v6-command.mjs']) {
    if (!report.sourceBindings.some(b => b.path === path)) report.sourceBindings.push({ path, sha256: await hashFile(path) });
  }
  for (const b of report.sourceBindings) assert.equal(await hashFile(b.path), b.sha256, b.path);
  for (const path of ['tools/build-bell-direct-release-review.mjs', 'tools/verify-bell-direct-release-review.mjs',
    'tasks/campaign-refactor/review-2026-11-28/bell-direct-release-review.html',
    'tasks/campaign-refactor/review-2026-11-28/bell-direct-release-review.json']) report.protectedSources.push({ path, sha256: await hashFile(path) });
  for (const path of [page, packetPath, 'tools/build-bell-sequence-v7-review.mjs', 'tools/verify-bell-sequence-v7-review.mjs',
    'tools/lib/browser-cdp.mjs', 'tools/lib/headless-runtime.mjs']) {
    await fs.copyFile(resolve(root, path), resolve(out, 'source-' + path.split('/').at(-1)));
  }
  browser = await openBrowser(pathToFileURL(resolve(root, page)).href, { width: 1500, height: 1280 });
  report.browserBinary = { path: browser.launchInfo.executable, sha256: await hashFile(browser.launchInfo.executable) };
  report.browserVersion = await browser.send('Browser.getVersion');
  assert.ok(browser.launchInfo.args.includes('--headless=new'));
  assert.ok(browser.launchInfo.args.some(a => a === '--user-data-dir=' + browser.profile));
  const snap = () => browser.read('window.__BELL_SEQUENCE_V7_REVIEW__');
  const observe = s => { report.observations.push({ timeMs: s.timeMs, running: s.running, generation: s.generation, phase: s.phase,
    head: s.head, plateActual: s.plate.actualDepthWorld, plateRequested: s.plate.desiredDepthWorld, slot: s.slot.state,
    playerActive: s.player.active, playerDrawn: s.render.xy.playerDrawn, eventCount: s.receivedEvents.length }); return s; };
  const wait = async (predicate, label, timeout = 16000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { const s = await snap(); if (s?.ready) { observe(s); if (predicate(s)) return s; } await delay(60); }
    throw Error('Timed out ' + label + ' ' + JSON.stringify(await snap()));
  };
  const box = id => browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()`);
  async function wheel(deltaY, deltaX = 0, x = 1450, y = 900) {
    report.sentInputs.push({ type: 'mouseWheel', deltaY, deltaX, x, y });
    await browser.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX, deltaY }); await delay(120);
  }
  async function reveal(id) {
    for (let i = 0; i < 8; i++) {
      const r = await box(id), height = await browser.read('innerHeight');
      if (r.y >= 12 && r.y + r.height <= height - 12) return r;
      const delta = r.y < 12 ? r.y - 40 : r.y + r.height - height + 35;
      await wheel(delta, 0, (await browser.read('innerWidth')) - 12, height - 50);
    }
    return box(id);
  }
  async function click(id, fraction = .5) {
    const r = await reveal(id), x = r.x + r.width * fraction, y = r.y + r.height / 2;
    report.sentInputs.push({ type: 'click', id, x, y }); await browser.click(x, y);
  }
  async function key(code, keyValue, virtual) {
    report.sentInputs.push({ type: 'key', code });
    if (keyValue === undefined) await browser.tap(code, 15);
    else for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, code, key: keyValue, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual });
  }
  async function capture(name) { await browser.capture(resolve(out, name)); report.artifacts.push({ path: name, sha256: await hashFile(resolve(out, name)) }); }
  const initial = await wait(s => s.ready, 'initial page');
  assert.equal(initial.timeMs, 0); assert.equal(initial.running, false); assert.equal(initial.durationMs, 9000);
  assert.equal(initial.player.active, false); assert.equal(initial.prescribedAnimationOnly, true); assert.equal(initial.productionApproved, false);
  const allIds = [...initial.movingIds, ...initial.staticIds, ...initial.supportIds];
  assert.deepEqual([initial.movingIds.length, initial.staticIds.length, initial.supportIds.length], [111, 151, 73]);
  for (const id of ['xy', 'xz', 'yz']) {
    assert.ok(allIds.every(c => initial.render[id].drawnIds.includes(c)), 'Every component is submitted in ' + id);
    assert.equal(initial.render[id].playerDrawn, false); assert.deepEqual(initial.render[id].fallbackIds, []);
    for (const b of ['retained-v5-receiver-envelope', 'foot-beam-neutral-reference']) assert.equal(initial.render[id].modes[b], 'bore-outline-and-dashed-void');
  }
  await delay(200); assert.equal((await snap()).timeMs, 0);
  await capture('01-overview-inactive.png');
  pass('Bound frozen nine-second candidate, complete inventory and no initial autoplay/player', { counts: [111, 151, 73], initial });

  await click('zoom'); assert.equal((await snap()).detail, true);
  await click('third'); const third = await snap(); assert.equal(third.timeMs, 3500); assert.equal(third.player.active, false);
  assert.equal(third.plate.actualDepthWorld, 4); assert.equal(third.pivot.z, 408); assert.ok(third.support.feet.every(f => f.geometricContact));
  await capture('02-third-swing-detail.png');
  await click('blocked'); const blocked = await snap(); assert.equal(blocked.timeMs, 8000);
  assert.equal(blocked.plate.actualDepthWorld, .4); assert.equal(blocked.plate.desiredDepthWorld, 2); assert.equal(blocked.plate.blocked, true);
  assert.equal(blocked.slot.retained, true); assert.equal(blocked.render.slot.outerBoxesFilledSolid, false); assert.equal(blocked.render.xy.playerDrawn, true);
  assert.deepEqual(blocked.render.slot.renderedIds.sort(), ['foot-beam-neutral-reference', 'retained-v5-receiver-envelope', 'v7-sheath-rest', 'v7-retained-sheath'].sort());
  // Pixel evidence reads canvas material/void samples, not the renderer's declared booleans alone.
  const pixels = await browser.read(`(()=>{const c=document.getElementById('slot-section').getContext('2d'),r=window.__BELL_SEQUENCE_V7_REVIEW__.render.slot;return Object.fromEntries(Object.entries(r.pixels).map(([id,p])=>[id,Object.fromEntries(['center','voidBelow','material'].map(k=>[k,[...c.getImageData(Math.round(p[k][0]),Math.round(p[k][1]),1,1).data]]))]));})()`);
  for (const p of Object.values(pixels)) { assert.notDeepEqual(p.material, p.voidBelow); assert.notDeepEqual(p.center, p.voidBelow); }
  await reveal('slot-section'); await capture('03-slot-bore-rest-retained.png');
  pass('Native phase controls show lower swing and real material holes/rest/full sheath with actual/requested depth', { third, blocked, pixels });

  await click('phase-select'); await key('Home', 'Home', 36); await key('ArrowDown'); await key('Enter');
  const selected = await snap(); assert.equal(selected.timeMs, 600); assert.equal(selected.running, false);
  await click('scrub', .70); const slid = await snap(); assert.ok(slid.timeMs > 6000 && slid.timeMs < 6600); assert.equal(slid.running, false);
  assert.ok(slid.receivedEvents.some(e => e.type === 'input' && e.target === 'scrub' && e.isTrusted));
  assert.ok(slid.receivedEvents.some(e => e.type === 'change' && e.target === 'phase-select' && e.isTrusted));
  pass('Native select and range input seek while paused, with received trusted events', { selectedTime: selected.timeMs, sliderTime: slid.timeMs });

  await click('reset'); await key('ArrowRight'); assert.equal((await snap()).timeMs, 50);
  await key('KeyR'); assert.equal((await snap()).timeMs, 0);
  await key('Space'); await wait(s => s.timeMs >= 950, 'first release'); await key('Space');
  const paused = await snap(); assert.equal(paused.running, false); await delay(180); assert.equal((await snap()).timeMs, paused.timeMs);
  await key('Space'); const playingThird = await wait(s => s.timeMs >= 3900 && s.timeMs < 4700, 'third native swing');
  assert.equal(playingThird.player.active, false); await capture('04-native-third-playing.png');
  const active = await wait(s => s.timeMs >= 5600, 'player only after5500'); assert.equal(active.player.active, true);
  const ended = await wait(s => s.timeMs === 9000 && !s.running, 'native full nine seconds');
  assert.deepEqual(ended.transitions.map(e => e.id), packet.plan.phases.slice(1).map(p => p.id));
  assert.ok(ended.transitions.every(e => e.origin === 'native-clock'));
  assert.equal(ended.slot.retained, true); assert.equal(ended.plate.actualDepthWorld, 0);
  assert.deepEqual(ended.movingIds, initial.movingIds); assert.deepEqual(ended.staticIds, initial.staticIds); assert.deepEqual(ended.supportIds, initial.supportIds);
  assert.ok(report.observations.filter(o => o.generation === ended.generation && o.timeMs < 5500).every(o => !o.playerActive && !o.playerDrawn));
  await delay(160); assert.equal((await snap()).timeMs, 9000);
  await capture('05-native-end-retained.png');
  pass('Real RAF playback pause/resume completes all13 phases once on one clock with correct inactive player', { pausedTimeMs: paused.timeMs, ended });

  await click('reset'); assert.equal((await snap()).transitions.length, 0); await click('play'); await wait(s => s.timeMs > 120, 'blur trial');
  await click('focus-away'); const blurred = await snap(); assert.equal(blurred.running, false); await delay(160); assert.equal((await snap()).timeMs, blurred.timeMs);
  assert.ok(blurred.receivedEvents.some(e => e.type === 'focusout' && e.target === 'viewer' && e.isTrusted));
  pass('Native focus loss pauses the timeline; reset clears phase traversal', { blurredTimeMs: blurred.timeMs });

  await browser.metrics(390, 844);
  await wheel(-5000, 0, 380, 760); await click('reset');
  assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  const narrow = await snap(); assert.equal(narrow.timeMs, 0); assert.equal(narrow.player.active, false);
  await capture('06-narrow-controls.png');
  await click('blocked'); await reveal('slot-scroll');
  const sr = await box('slot-scroll');
  assert.ok(await browser.read('document.getElementById("slot-scroll").scrollWidth>document.getElementById("slot-scroll").clientWidth'));
  await wheel(0, 790, sr.x + sr.width / 2, Math.max(30, Math.min(760, sr.y + 150)));
  const horizontal = await browser.read('document.getElementById("slot-scroll").scrollLeft'); assert.ok(horizontal > 300);
  assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));
  await capture('07-narrow-slot-endfaces.png');
  finalState = await snap(); assert.deepEqual(finalState.errors, []); assert.deepEqual(browser.errors, []);
  assert.ok(finalState.receivedEvents.filter(e => ['click', 'keydown', 'input', 'change'].includes(e.type)).every(e => e.isTrusted));
  pass('390px layout contains overflow locally; native horizontal scroll reveals both bore endfaces', { horizontal, viewport: [390, 844] });
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAILED'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1;
  if (browser) try { finalState = await browser.read('window.__BELL_SEQUENCE_V7_REVIEW__'); await browser.capture(resolve(out, 'FAILED.png')); } catch (e) { report.failureCaptureError = String(e); }
} finally {
  if (browser) {
    try { finalState ??= await browser.read('window.__BELL_SEQUENCE_V7_REVIEW__'); } catch (e) { report.stateReadError = String(e); }
    report.browserDiagnostics = browser.errors; report.requests = browser.requests;
    try { await browser.close(); assert.equal(browser.launchInfo.profileRemoved, true); }
    catch (e) { report.status = 'FAILED'; report.cleanupError = String(e); process.exitCode = 1; }
    report.launchInfo = browser.launchInfo;
  }
  report.changedSources = [];
  for (const b of [...report.sourceBindings, ...report.protectedSources]) {
    try { const actual = await hashFile(b.path); if (actual !== b.sha256) report.changedSources.push({ ...b, actualSha256: actual }); }
    catch (e) { report.changedSources.push({ ...b, error: String(e) }); }
  }
  if (report.changedSources.length) { report.status = 'FAILED'; process.exitCode = 1; }
  if (finalState) {
    await write('final-state.json', finalState);
    await write('received-trusted-events.json', { events: finalState.receivedEvents, controls: finalState.controlActions, transitions: finalState.transitions,
      interpretation: 'Received DOM events with native isTrusted values; CDP sent inputs separately recorded. Manual seeks never count as native-clock traversal.' });
  }
  await write('sent-cdp-inputs.json', report.sentInputs);
  report.finishedAt = new Date().toISOString(); await write('verification.json', report);
  const md = `# v7审阅页原生输入复验\n\n状态：**${report.status}**；检查${report.checks.length}项。\n\n` +
    report.checks.map(c => `- ${c.status}：${c.name}`).join('\n') + '\n\n' +
    (report.error ? '实际错误（本目录保留，不覆盖）：\n\n```text\n' + report.error + '\n```\n\n' : '') +
    '来源、browser/headless helper与浏览器二进制SHA、隔离启动参数、实际观察、cleanup和变化检查见verification.json；received-trusted-events.json记录页面实际收到事件，sent-cdp-inputs.json记录发送输入。截图为本次实际输出。\n\n' +
    '仅审阅UI与预定9秒播放；不证明玩家躲闪、有限手姿、旋转稳定、扶柱送钟、完整M01或生产验收。user/art pending，productionApproved=false。\n';
  await fs.writeFile(resolve(out, 'report.md'), md, { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, out }));
}
