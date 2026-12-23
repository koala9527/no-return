import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openBrowser, delay } from '../../../../tools/lib/browser-cdp.mjs';

// One-off isolated QA of the review artifact; no approval form is submitted.
const output = resolve(process.env.REVIEW_QA_OUTPUT ?? 'tasks/campaign-refactor/evidence/2026-11-28/review-page-final');
await mkdir(output);
const report = { kind: 'review-page-qa', status: 'RUNNING', productionApproval: false, checks: [] };
let browser;
try {
  browser = await openBrowser(pathToFileURL(resolve('tasks/campaign-refactor/review-2026-11-28/index.html')).href);
  const deadline = Date.now() + 15000;
  let ready = false;
  while (!ready && Date.now() < deadline) {
    try { ready = await browser.read(`location.pathname.endsWith('/review-2026-11-28/index.html') && document.readyState === 'complete' && document.querySelectorAll('article').length === 10`); }
    catch (error) { if (!/navigated|context|closed/i.test(error.message)) throw error; }
    if (!ready) await delay(50);
  }
  assert(ready, 'review page navigation did not finish');
  const decoded = await browser.send('Runtime.evaluate', { expression: `(async()=>{await Promise.all([...document.images].map(async img=>{img.loading='eager';await img.decode()}));return true})()`, awaitPromise: true, returnByValue: true });
  assert.equal(decoded.exceptionDetails, undefined, JSON.stringify(decoded.exceptionDetails));
  const revision = await browser.read(`({width:document.querySelector('#blood-night-v2 img').naturalWidth,style:document.querySelector('#revision-style').value,layout:document.querySelector('#revision-layout').value,packet:JSON.parse(document.querySelector('#packet').textContent).revisions})`);
  assert.equal(revision.width,1024);
  assert.equal(revision.style,'pending'); assert.equal(revision.layout,'pending');
  assert.equal(revision.packet.length,1); assert.equal(revision.packet[0].productionApproved,false);
  assert.equal(revision.packet[0].sha256,'d228b1f85983f133bd98e8955c702d098332320fe6960d4cb14bf82c42924fae');
  report.checks.push({name:'v2 loads with separate hash and pending review choices',actual:revision});
  const state = await browser.read(`({title:document.title,articles:document.querySelectorAll('article').length,images:[...document.images].map(i=>({src:i.src,loaded:i.complete&&i.naturalWidth>0})),selects:[...document.querySelectorAll('article select')].map(s=>({options:s.options.length,value:s.value})),overflow:document.documentElement.scrollWidth>innerWidth})`);
  report.initialState = state;
  assert.equal(state.articles, 10);
  assert(state.images.every(i => i.loaded));
  assert.equal(state.selects.length, 20);
  assert(state.selects.every(s => s.options === 3 && s.value === 'pending'));
  assert.equal(state.overflow, false);
  await browser.capture(resolve(output, 'review-page-desktop.png'));
  await browser.send('Runtime.evaluate',{expression:"document.getElementById('blood-night-v2').scrollIntoView()"});
  await browser.capture(resolve(output,'blood-night-v2-desktop.png'));
  report.checks.push({ name: 'ten original images and pending-only review choices load', actual: state });
  await browser.metrics(390, 844, true);
  const mobile = await browser.read(`({overflow:document.documentElement.scrollWidth>innerWidth,width:innerWidth})`);
  assert.equal(mobile.overflow, false);
  await browser.capture(resolve(output, 'review-page-mobile.png'));
  report.checks.push({ name: 'mobile page has no horizontal overflow', actual: mobile });
  assert.deepEqual(browser.errors, []);
  report.status = 'PASS';
} catch (error) { report.status = 'FAIL'; report.error = error.stack; process.exitCode = 1; }
finally {
  if (browser) {
    try { await browser.close(); } catch (error) { report.status = 'FAIL'; report.cleanupError = error.stack; process.exitCode = 1; }
    report.launch = browser.launchInfo;
  }
  await writeFile(resolve(output, 'review-page-qa.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ status: report.status, checks: report.checks.length }));
