import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), flag = process.argv.indexOf('--out');
if (flag < 0 || !process.argv[flag + 1]) throw new Error('Provide new --out');
const out = resolve(root, process.argv[flag + 1]), rel = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!rel || rel.startsWith('..') || /^[A-Z]:/i.test(rel)) throw new Error('Evidence directory required');
await mkdir(dirname(out), { recursive: true }); await mkdir(out);
const hash = b => createHash('sha256').update(b).digest('hex'), sources = [];
for (const path of ['tools/build-encounter-space-review.mjs', 'tools/verify-encounter-space-review.mjs',
  'tasks/campaign-refactor/review-2026-11-28/encounter-space-review.html', 'tasks/campaign-refactor/review-2026-11-28/encounter-space-review.json']) {
  sources.push({ path, sha256: hash(await readFile(resolve(root, path))) });
}
const data = JSON.parse(await readFile(resolve(root, sources.at(-1).path)));
const report = { kind: 'scripted-phase-page-qa-not-gameplay', sources, sourceBindings: data.sourceBindings,
  startedAt: new Date().toISOString(), checks: [], productionApproved: false, humanReview: false };
const pass = (name, detail = {}) => { report.checks.push({ name, status: 'PASS', ...detail }); console.log('PASS ' + name); };
let browser;
try {
  browser = await openBrowser(pathToFileURL(resolve(root, sources[2].path)).href, { width: 1440, height: 1100 });
  const snap = () => browser.read('window.__SPACE_REVIEW__');
  const end = Date.now() + 10000;
  while (!(await snap())) { if (Date.now() > end) throw new Error('Load timeout'); await delay(40); }
  const click = async id => {
    const r = await browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await browser.click(r.x, r.y);
  };
  const special = async (key, virtual) => {
    for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: virtual });
  };
  async function select(id, value) {
    const index = await browser.read(`Array.from(document.getElementById(${JSON.stringify(id)}).options).findIndex(o=>o.value===${JSON.stringify(value)})`);
    assert.ok(index >= 0); await click(id); await special('Home', 36);
    for (let i = 0; i < index; i++) await browser.tap('ArrowDown', 15);
    await browser.tap('Enter', 15);
  }
  for (const b of data.sourceBindings) assert.equal(hash(await readFile(resolve(root, b.path))), b.sha256);
  assert.equal((await snap()).scriptedOnly, true); assert.equal((await snap()).productionApproved, false);
  assert.equal(await browser.read('document.getElementById("gaps").textContent.includes("[object Object]")'), false);
  pass('Source hashes and scripted-only pending state');
  await select('phase', 'g-second-swing'); await click('fraction'); await special('Home', 36);
  for (let i = 0; i < 5; i++) await special('PageUp', 33);
  const middle = await snap(); assert.equal(middle.fraction, 0.5); assert.equal(middle.doorAngle, 45);
  assert.ok(Math.abs(middle.npc[0] - (613 + 20 * Math.cos(20 * Math.PI / 180))) < 1e-8);
  assert.ok(Math.abs(middle.npc[1] - (1043 - 20 * Math.sin(20 * Math.PI / 180))) < 1e-8);
  await browser.capture(resolve(out, '01-door-mid-swing.png'));
  pass('Slider and 45-degree door-follow arc', { middle });
  await select('option', 'gate-pillar-recess-proposal'); await select('phase', 'g-tell');
  const revised = await snap(); assert.equal(revised.revisionApplied, true); assert.deepEqual(revised.player, [591, 1054.75]);
  assert.ok(revised.obstacleBounds.some(b => JSON.stringify(b) === JSON.stringify([584, 1059.5, 14, 6.5])));
  await browser.capture(resolve(out, '02-recess-proposal.png'));
  await select('option', 'gate-baseline-side-hug'); await select('phase', 'g-tell');
  const original = await snap(); assert.equal(original.revisionApplied, false); assert.deepEqual(original.player, [604, 1049]);
  assert.ok(original.obstacleBounds.some(b => JSON.stringify(b) === JSON.stringify([573, 1057, 25, 9])));
  assert.ok(!original.obstacleBounds.some(b => JSON.stringify(b) === JSON.stringify([584, 1059.5, 14, 6.5])));
  pass('Structural option toggling restores original wall; no leaked recess', { revised, original });
  await select('option', 'archive-south-of-desk'); await select('phase', 'a-clean-end-bypass'); await click('end');
  let s = await snap(); assert.deepEqual(s.player, [204, 575]); assert.equal(s.ashActive, true);
  await browser.capture(resolve(out, '03-archive-end-bypass.png'));
  await select('phase', 'a-return-door'); await click('end'); s = await snap();
  assert.deepEqual(s.player, [240, 579]); assert.equal(s.ashActive, true);
  await select('phase', 'a-entry'); assert.equal((await snap()).ashActive, false);
  pass('Archive arc-length endpoints and ash persistence on return');
  await select('option', 'temple'); await select('phase', 'shen-carry-stairs-to-column'); await click('end');
  s = await snap(); assert.deepEqual(s.npc, [553, 284]); assert.deepEqual(s.player, [650, 286]); assert.deepEqual(s.lampPosition, [557, 282]);
  await select('phase', 'second-active'); s = await snap(); assert.deepEqual(s.player, [563, 294]); assert.deepEqual(s.lampPosition, [546, 284]);
  await browser.capture(resolve(out, '04-temple-second-reference.png'));
  await select('phase', 'player-enter-wrist-side'); await click('end'); assert.deepEqual((await snap()).player, [565, 283]);
  assert.ok(await browser.read('document.getElementById("conflict").textContent.includes("156.78")'));
  pass('Temple carry/ground lamp states and second-reference pose retain pickup gap');
  const stopped = await snap(); await delay(350); assert.deepEqual(await snap(), stopped);
  await browser.metrics(390, 844); assert.ok(await browser.read('document.documentElement.scrollWidth <= innerWidth'));
  await browser.capture(resolve(out, '05-narrow.png'));
  assert.deepEqual(browser.errors, []); pass('No automatic play, narrow layout fits, zero browser diagnostics');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL'; report.error = error.stack ?? String(error); console.error(report.error); process.exitCode = 1;
  if (browser) try { report.failureState = await browser.read('window.__SPACE_REVIEW__'); await browser.capture(resolve(out, 'failure.png')); } catch (e) { report.captureError = String(e); }
} finally {
  if (browser) { report.errors = browser.errors; try { await browser.close(); } catch (e) { report.cleanupError = String(e); report.status = 'FAIL'; process.exitCode = 1; } report.launchInfo = browser.launchInfo; }
  report.endedAt = new Date().toISOString(); await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, out: relative(root, out) }));
}
