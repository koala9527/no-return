import assert from 'node:assert/strict';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { openBrowser, delay } from '../../../../tools/lib/browser-cdp.mjs';

// QA only: synthetic choices live in an isolated profile. Downloads are intercepted;
// no human-review submission is saved or returned to the production gate.
const output = resolve(process.env.REVIEW_QA_OUTPUT ?? 'tasks/campaign-refactor/evidence/2026-11-29/review-page-revisions-v15');
await mkdir(output);
const pagePath = resolve('tasks/campaign-refactor/review-2026-11-28/index.html');
const packetPath = resolve('tasks/campaign-refactor/review-2026-11-28/packet.json');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const packetBytes = await readFile(packetPath);
const expected = JSON.parse(packetBytes);
const report = { kind: 'review-page-revisions-qa', status: 'RUNNING', productionApproval: false,
  humanSubmissionCreated: false, syntheticChoicesOnly: true, checks: [],
  inputs: { scriptSha256: sha(await readFile(new URL(import.meta.url))), htmlSha256: sha(await readFile(pagePath)), packetSha256: sha(packetBytes) } };
let browser;
try {
  assert.equal(expected.revisions.length, 15);
  assert.equal(new Set(expected.revisions.map(r => r.chapterId + ':' + r.version)).size, 15);
  assert.equal(new Set(expected.revisions.map(r => r.reviewId)).size, 15);
  assert(expected.revisions.some(r => r.chapterId === '01' && r.version === 'v15'));
  assert(expected.revisions.some(r => r.chapterId === '05' && r.version === 'v3'));
  assert(expected.revisions.some(r => r.chapterId === '01' && r.version === 'v3'));
  browser = await openBrowser(pathToFileURL(pagePath).href, { width: 1280, height: 900 });
  const deadline = Date.now() + 15000;
  let ready = false;
  while (!ready && Date.now() < deadline) {
    try { ready = await browser.read(`location.pathname.endsWith('/review-2026-11-28/index.html') && document.readyState === 'complete' && document.querySelectorAll('#maps article').length === 10`); }
    catch (error) { if (!/navigated|context|closed/i.test(error.message)) throw error; }
    if (!ready) await delay(50);
  }
  assert(ready, 'Review file navigation did not complete');
  const decoded = await browser.send('Runtime.evaluate', { expression: `(async()=>{await Promise.all([...document.images].map(async img=>{img.loading='eager';await img.decode()}));return true})()`, awaitPromise: true, returnByValue: true });
  assert.equal(decoded.exceptionDetails, undefined, JSON.stringify(decoded.exceptionDetails));
  const revisions = await browser.read(`JSON.parse(document.querySelector('#packet').textContent).revisions.map(r=>({...r,rendered:{width:document.querySelector('#'+r.sectionId+' img').naturalWidth,height:document.querySelector('#'+r.sectionId+' img').naturalHeight,style:document.getElementById(r.reviewId+'-style').value,layout:document.getElementById(r.reviewId+'-layout').value,notes:document.getElementById(r.reviewId+'-notes').value}}))`);
  const unreviewedVersions = [];
  for (const [i, revision] of revisions.entries()) {
    const { rendered, ...packetRevision } = revision;
    assert.deepEqual(packetRevision, expected.revisions[i]);
    assert.deepEqual(rendered, { width: revision.width, height: revision.height, style: 'pending', layout: 'pending', notes: '' });
    assert.equal(revision.sha256, sha(await readFile(resolve(revision.source))));
    assert.equal(revision.productionApproved, false);
    if (!revision.independentAgentReview) unreviewedVersions.push(revision.chapterId + ':' + revision.version);
    else assert.equal(revision.independentAgentReview.sha256, sha(await readFile(resolve(revision.independentAgentReview.source))));
    if (revision.layoutReview) {
      assert.equal(revision.chapterId, '01'); assert.equal(revision.version, 'v11');
      assert(revision.layoutReview.json.endsWith('layout-review-r2.json'));
      assert.equal(revision.layoutReview.jsonSha256, sha(await readFile(resolve(revision.layoutReview.json))));
      assert.equal(revision.layoutReview.localDefectClosure.scope, 'known-wood-overlap-only');
      assert.equal(revision.layoutReview.localDefectClosure.sha256, sha(await readFile(resolve(revision.layoutReview.localDefectClosure.source))));
    }
  }
  assert.deepEqual(unreviewedVersions, [], 'Every currently indexed revision has a separate or explicitly shared independent report');
  assert.equal(new Set(revisions.map(r => r.sha256)).size, revisions.length);
  report.checks.push({ name: 'All indexed revisions decode at recorded native sizes with distinct hashes and pending choices', versions: revisions.map(r => ({ chapterId: r.chapterId, version: r.version, sha256: r.sha256, width: r.width })), independentReviewPending: unreviewedVersions });
  const initial = await browser.read(`({originals:document.querySelectorAll('#maps article').length,selects:[...document.querySelectorAll('#maps select')].map(s=>s.value),images:[...document.images].every(i=>i.complete&&i.naturalWidth>0),overflow:document.documentElement.scrollWidth>innerWidth,packet:JSON.parse(document.querySelector('#packet').textContent)})`);
  assert.equal(initial.originals, 10); assert.equal(initial.selects.length, 20);
  assert(initial.selects.every(v => v === 'pending')); assert(initial.images); assert.equal(initial.overflow, false);
  assert.deepEqual(initial.packet, expected);
  assert.equal(initial.packet.legacyEvidence.appliesToRevisions, false);
  assert.equal(initial.packet.highResolution.binding.sourceSha256, expected.candidates[0].sha256);
  assert.equal(initial.packet.firstTimePlayers.actualRecords.length, 0);
  const overlay = await browser.read(`({arenas:document.querySelectorAll('#layout-01-v11 .layout-arena').length,main:document.querySelectorAll('#layout-01-v11 .layout-main').length,branch:document.querySelectorAll('#layout-01-v11 .layout-branch').length,gaps:document.querySelectorAll('#layout-01-v11 .layout-gap').length,points:document.querySelectorAll('#layout-01-v11 .layout-checkpoint').length})`);
  assert.deepEqual(overlay, { arenas: 4, main: 6, branch: 1, gaps: 2, points: 5 });
  await browser.metrics(1280, 1200);
  await browser.read(`document.getElementById('layout-01-v11').open=true;document.querySelector('#layout-01-v11 .layout-overlay').scrollIntoView();true`);
  await browser.capture(resolve(output, 'layout-r2-desktop.png'));
  report.checks.push({ name: 'Corrected layout overlay retains two unconnected gaps, four arena proposals and ambiguous route/checkpoint suggestions', counts: overlay });
  await browser.capture(resolve(output, 'desktop.png'));
  await browser.read(`document.getElementById('blood-night-v15').scrollIntoView();true`);
  await browser.capture(resolve(output, 'blood-night-v15-desktop.png'));
  await browser.read(`document.getElementById('imperial-city-v3').scrollIntoView();true`);
  await browser.capture(resolve(output, 'imperial-v3-desktop.png'));
  report.checks.push({ name: 'Original ten maps and legacy evidence bindings stay intact; no human/player records inferred' });

  await browser.metrics(390, 844, true);
  await browser.read(`document.querySelectorAll('#revisions details').forEach(el=>el.open=true);true`);
  const narrow = await browser.read(`({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth})`);
  assert.equal(narrow.overflow, false);
  await browser.read(`document.getElementById('imperial-city-v3').scrollIntoView();true`);
  await browser.capture(resolve(output, 'imperial-v3-mobile.png'));
  report.checks.push({ name: '390px viewport with expanded review text has no horizontal overflow', actual: narrow });

  await browser.read(`window.__qaBlob=null;window.__qaDownloadClicks=0;URL.createObjectURL=b=>{window.__qaBlob=b;return 'blob:qa-intercepted'};URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){window.__qaDownloadClicks++};document.getElementById('export').scrollIntoView();true`);
  const clickExport = async () => {
    const p = await browser.read(`(()=>{const r=document.getElementById('export').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await browser.click(p.x, p.y);
  };
  await clickExport();
  assert.equal(await browser.read('window.__qaBlob'), null);
  assert.match(await browser.read(`document.getElementById('result').textContent`), /填写实际审阅人/);
  report.checks.push({ name: 'Empty reviewer is rejected without producing a download' });

  await browser.read(`document.getElementById('reviewer-name').value='AUTOMATED QA — NOT HUMAN REVIEW';document.getElementById('revision-v3-layout').value='changes-requested';document.getElementById('revision-v3-notes').value='QA ONLY blood-night v3';document.getElementById('revision-05-v3-style').value='changes-requested';document.getElementById('revision-05-v3-notes').value='QA ONLY imperial-city v3';true`);
  await clickExport();
  const exported = await browser.send('Runtime.evaluate', { expression: `(async()=>JSON.parse(await window.__qaBlob.text()))()`, awaitPromise: true, returnByValue: true });
  assert.equal(exported.exceptionDetails, undefined);
  const record = exported.result.value;
  assert.equal(record.productionApproved, false);
  assert.equal(record.reviewer, 'AUTOMATED QA — NOT HUMAN REVIEW');
  assert.equal(await browser.read('window.__qaDownloadClicks'), 1);
  for (const r of record.revisions) {
    assert.deepEqual(r.binding, { chapterId: r.chapterId, version: r.version, source: r.source, sourceSha256: r.sha256, sourceRecordSha256: r.sourceRecordSha256 });
    assert.equal(r.productionApproved, false); assert.equal(r.userReview, 'pending'); assert.equal(r.artReview, 'pending');
    assert.deepEqual(r.decisions, r.chapterId === '01' && r.version === 'v3' ? { style: 'pending', layout: 'changes-requested', notes: 'QA ONLY blood-night v3' }
      : r.chapterId === '05' && r.version === 'v3' ? { style: 'changes-requested', layout: 'pending', notes: 'QA ONLY imperial-city v3' }
        : { style: 'pending', layout: 'pending', notes: '' });
  }
  assert(record.records.every(r => r.decisions.style === 'pending' && r.decisions.layout === 'pending' && r.decisions.notes === ''));
  assert.equal(record.highResolution.decision, 'pending'); assert.equal(record.worldBounds.decision, 'pending');
  assert.deepEqual(browser.errors, []);
  assert.equal(sha(await readFile(pagePath)), report.inputs.htmlSha256);
  assert.equal(sha(await readFile(packetPath)), report.inputs.packetSha256);
  report.checks.push({ name: 'Intercepted synthetic export distinguishes chapter-01 v3 from chapter-05 v3; all production/user/art statuses stay unapproved; no submission persisted' });
  report.status = 'PASS';
} catch (error) { report.status = 'FAIL'; report.error = error.stack; process.exitCode = 1; }
finally {
  if (browser) {
    try { await browser.close(); } catch (error) { report.status = 'FAIL'; report.cleanupError = error.stack; process.exitCode = 1; }
    report.launch = browser.launchInfo; report.browserErrors = browser.errors;
  }
  await writeFile(resolve(output, 'review-page-qa.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ status: report.status, checks: report.checks.length, error: report.error }));
