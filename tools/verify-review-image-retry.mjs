import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { openBrowser, delay } from './lib/browser-cdp.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const n = process.argv.indexOf('--out');
if (n < 0 || !process.argv[n + 1]) throw new Error('Supply new evidence --out');
const out = resolve(root, process.argv[n + 1]);
const within = relative(resolve(root, 'tasks/campaign-refactor/evidence'), out);
if (!within || within.startsWith('..') || /^[A-Z]:/i.test(within)) throw new Error('Evidence directory required');
await mkdir(dirname(out), { recursive: true }); await mkdir(out);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const base = 'tasks/campaign-refactor/review-2026-11-28/';
const bindings = [];
const load = async path => { const b = await readFile(resolve(root, path)); bindings.push({ path, sha256: hash(b) }); return b; };
for (const path of ['tools/build-campaign-review.mjs', 'tools/build-campaign-scale-study.mjs', 'tools/verify-review-image-retry.mjs', `${base}index.html`, `${base}scale-study.html`]) await load(path);
const packet = JSON.parse(await load(`${base}packet.json`));
const scale = JSON.parse(await load(`${base}scale-study.json`));
const report = { kind: 'image-review-page-qa-not-gameplay-or-human-approval', sourceBindings: bindings,
  startedAt: new Date().toISOString(), checks: [], productionApproved: false, humanSubmissionCreated: false };
const pass = name => { report.checks.push({ name, status: 'PASS' }); console.log('PASS ' + name); };
let browser;
try {
  assert.equal(packet.candidates.length, 10); assert.equal(packet.revisions.length, 20);
  assert.equal(new Set(packet.revisions.map(r => r.reviewId)).size, 20);
  assert.equal(packet.firstTimePlayers.actualRecords.length, 0);
  assert.equal(packet.legacyEvidence.appliesToRevisions, false);
  for (const r of packet.revisions) {
    assert.equal(hash(await readFile(resolve(root, r.source))), r.sha256);
    assert.equal(r.userReview, 'pending'); assert.equal(r.artReview, 'pending'); assert.equal(r.productionApproved, false);
    assert.ok(r.independentAgentReview, `Missing independent review ${r.version}`);
    assert.equal(hash(await readFile(resolve(root, r.independentAgentReview.source))), r.independentAgentReview.sha256);
  }
  for (const b of scale.sourceBindings) assert.equal(hash(await readFile(resolve(root, b.path))), b.sha256);
  assert.deepEqual(scale.maps.map(m => m.version), ['v13', 'v14', 'v15', 'v16', 'v17', 'v18', 'v19', 'v20']);
  pass('Ten originals, twenty unapproved revisions and independent reports bind to actual files');
  browser = await openBrowser(pathToFileURL(resolve(root, base, 'index.html')).href, { width: 1280, height: 1000 });
  const wait = async predicate => {
    const end = Date.now() + 15000;
    while (Date.now() < end) {
      try { if (await browser.read(predicate)) return; } catch (e) { if (!/context|navigat/i.test(e.message)) throw e; }
      await delay(50);
    }
    throw new Error('Page ready timeout');
  };
  await wait('document.readyState === "complete" && !!document.getElementById("blood-night-v20")');
  const decoded = await browser.send('Runtime.evaluate', { expression: '(async()=>{await Promise.all([...document.images].map(async i=>{i.loading="eager";await i.decode()}));return true})()', awaitPromise: true, returnByValue: true });
  assert.equal(decoded.exceptionDetails, undefined);
  for (const version of ['v17', 'v18', 'v19', 'v20']) {
    const info = await browser.read(`(()=>{const a=document.getElementById('blood-night-${version}'),i=a.querySelector('img');a.scrollIntoView();return {width:i.naturalWidth,height:i.naturalHeight,style:document.getElementById('revision-${version}-style').value,layout:document.getElementById('revision-${version}-layout').value,text:a.textContent}})()`);
    assert.equal(info.width, 1254); assert.equal(info.height, 1254);
    assert.equal(info.style, 'pending'); assert.equal(info.layout, 'pending'); assert.match(info.text, /不能均分 4×4/);
    await browser.capture(resolve(out, `review-${version}.png`));
  }
  assert.equal(await browser.read('document.querySelectorAll("#maps article").length'), 10);
  assert.equal(await browser.read('document.documentElement.scrollWidth > innerWidth'), false);
  pass('Four new revisions decode at native size and show pending status with 4×4 limitation');
  await browser.send('Page.navigate', { url: pathToFileURL(resolve(root, base, 'scale-study.html')).href });
  await wait('!!window.__SCALE_STUDY__?.ready');
  const click = async id => {
    await browser.read(`document.getElementById(${JSON.stringify(id)}).scrollIntoView({block:'center'});true`);
    const b = await browser.read(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);
    await browser.click(b.x, b.y);
  };
  const key = async (name, vk) => { for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: vk }); };
  const select = async (id, value) => {
    const index = await browser.read(`Array.from(document.getElementById(${JSON.stringify(id)}).options).findIndex(o=>o.value===${JSON.stringify(value)})`);
    assert.ok(index >= 0); await click(id); await key('Home', 36);
    for (let i = 0; i < index; i++) await browser.tap('ArrowDown', 15);
    await browser.tap('Enter', 15);
  };
  await select('anchor', 'archive'); await select('world', '6144');
  let before;
  for (const version of ['v17', 'v18', 'v19', 'v20']) {
    await select('map', version);
    const state = await browser.read('window.__SCALE_STUDY__');
    assert.equal(state.map, version); assert.equal(state.world, 6144);
    assert.equal(state.physics, false); assert.equal(state.productionApproved, false);
    if (before) { assert.deepEqual(state.actorA, before.actorA); assert.deepEqual(state.actorB, before.actorB); }
    before = state;
    await browser.read('document.getElementById("stage").scrollIntoView({block:"center"});true');
    await browser.capture(resolve(out, `scale-${version}-archive.png`));
  }
  await select('map', 'v14');
  assert.deepEqual((await browser.read('window.__SCALE_STUDY__')).actorA, before.actorA);
  pass('Real select input swaps v17/v18/v19/v20/v14 at archive while preserving both rulers and unapproved scope');
  await select('map', 'v20'); await browser.metrics(390, 844);
  assert.equal(await browser.read('document.documentElement.scrollWidth > innerWidth'), false);
  await browser.capture(resolve(out, 'scale-narrow.png'));
  assert.deepEqual(browser.errors, []);
  for (const b of bindings) assert.equal(hash(await readFile(resolve(root, b.path))), b.sha256);
  pass('390px layout fits; zero diagnostics; no files or review decisions altered by QA');
  report.status = 'PASS';
} catch (e) {
  report.status = 'FAIL'; report.error = e.stack; process.exitCode = 1;
  if (browser) try { await browser.capture(resolve(out, 'failure.png')); } catch (err) { report.captureError = String(err); }
} finally {
  if (browser) {
    report.errors = browser.errors;
    try { await browser.close(); } catch (e) { report.status = 'FAIL'; report.cleanupError = String(e); process.exitCode = 1; }
    report.launch = browser.launchInfo;
  }
  report.endedAt = new Date().toISOString();
  await writeFile(resolve(out, 'verification.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ status: report.status, checks: report.checks.length, error: report.error }));
}
