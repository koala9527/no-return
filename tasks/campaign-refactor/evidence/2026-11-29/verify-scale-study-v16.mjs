import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { openBrowser, delay } from '../../../../tools/lib/browser-cdp.mjs';

const output = resolve(process.env.SCALE_QA_OUTPUT ?? 'tasks/campaign-refactor/evidence/2026-11-29/scale-study-qa-v16');
await mkdir(output);
const page = resolve('tasks/campaign-refactor/review-2026-11-28/scale-study.html');
const packetPath = resolve('tasks/campaign-refactor/review-2026-11-28/scale-study.json');
const hash = b => createHash('sha256').update(b).digest('hex');
const html = await readFile(page), packetBytes = await readFile(packetPath), packet = JSON.parse(packetBytes);
const report = { kind: 'scale-study-ui-only', status: 'RUNNING', productionApproved: false, gameplayTest: false,
  inputs: {htmlSha256: hash(html), packetSha256: hash(packetBytes), scriptSha256: hash(await readFile(new URL(import.meta.url)))}, checks: [] };
let browser;
try {
  for (const binding of packet.sourceBindings) assert.equal(hash(await readFile(binding.path)), binding.sha256);
  assert.equal(packet.values.movementHalfSize, 22); assert.equal(packet.values.framePx * packet.values.displayScale, 148.48);
  assert.equal(packet.values.baseMoveSpeed, 200); assert.equal(packet.values.dodgeDistance, 50); assert.equal(packet.values.dashDistance, 80);
  browser = await openBrowser(pathToFileURL(page).href, {width:1280,height:1000});
  const deadline=Date.now()+12000;
  let ready=false;
  while(!ready && Date.now()<deadline){try{ready=await browser.read('!!window.__SCALE_STUDY__?.ready')}catch(e){if(!/navigated|context/i.test(e.message))throw e;}if(!ready)await delay(50);}
  assert(ready);
  const state = () => browser.read('window.__SCALE_STUDY__');
  assert.equal((await state()).map,'v15'); assert.equal((await state()).world,4096);
  assert.equal((await state()).physics,false); assert.equal((await state()).productionApproved,false);
  report.checks.push({name:'Real source bindings and existing actor parameters loaded; no physics or approval',bindings:packet.sourceBindings.length});
  // Actual UI input: focus a select and use keyboard rather than invoke render internals.
  await browser.read("document.getElementById('world').focus();true");
  await browser.tap('ArrowDown');
  assert.equal((await state()).world,6144);
  await browser.tap('ArrowDown');
  assert.equal((await state()).world,8192);
  assert.equal((await state()).scale,8192/1254);
  await browser.read("document.getElementById('anchor').focus();true");
  await browser.tap('ArrowDown');await browser.tap('ArrowDown');
  assert.deepEqual((await state()).actorA,{x:949,y:579});
  await browser.read("document.getElementById('stage').scrollIntoView({block:'center'});document.getElementById('stage').focus();true");
  const previous=await state();
  await browser.tap('ArrowRight');
  assert(Math.abs((await state()).actorA.x-previous.actorA.x-10*1254/8192)<1e-9);
  assert.deepEqual((await state()).actorB,previous.actorB);
  report.checks.push({name:'Keyboard world-size and building changes preserve source-pixel math; A moves 10 world units without moving B'});
  const canvas=await browser.read("(()=>{const r=document.getElementById('stage').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()");
  await browser.click(canvas.x+canvas.width/2,canvas.y+canvas.height/2);
  const clicked=await state();assert(Math.abs(clicked.actorA.x-949)<0.1);assert(Math.abs(clicked.actorA.y-579)<0.1);
  await browser.capture(resolve(output,'bell-8192-desktop.png'));
  await browser.read("document.getElementById('map').focus();true");await browser.tap('ArrowDown');await browser.tap('ArrowDown');
  assert.equal((await state()).map,'v13');assert.deepEqual((await state()).actorA,clicked.actorA);
  await browser.read("document.getElementById('stage').scrollIntoView({block:'center'});true");
  await browser.capture(resolve(output,'bell-v13-comparison.png'));
  report.checks.push({name:'Pointer placement maps CSS canvas center to image anchor; roof-view swap preserves both marker locations'});
  await browser.read("document.getElementById('map').focus();true");await browser.tap('ArrowDown');
  assert.equal((await state()).map,'v16');
  await browser.read("document.getElementById('zoom').focus();true");await browser.tap('ArrowDown');
  assert.equal((await state()).zoom,1.055);
  await browser.read("document.getElementById('facing').focus();true");await browser.tap('ArrowDown');
  assert.equal(await browser.read("document.getElementById('facing').value"),'east');
  await browser.read("document.getElementById('stage').scrollIntoView({block:'center'});true");
  const beforeShift=await state();
  const r=await browser.read("(()=>{const r=document.getElementById('stage').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()");
  for(const type of ['mousePressed','mouseReleased']) await browser.send('Input.dispatchMouseEvent',{type,x:r.x+r.width/2+50,y:r.y+r.height/2,button:'left',clickCount:1,modifiers:8});
  assert.deepEqual((await state()).actorA,beforeShift.actorA);
  assert(Math.abs((await state()).actorB.x-(949+50*1280/r.width/(8192/1254*1.055)))<0.1);
  await browser.capture(resolve(output,'bell-v16-east-combat.png'));
  report.checks.push({name:'v16 failure candidate selectable; combat zoom and facing change; Shift pointer moves B only with correct CSS/world inversion'});
  await browser.metrics(390,844,true);
  assert.equal(await browser.read('document.documentElement.scrollWidth>innerWidth'),false);
  await browser.read("document.getElementById('map').focus();true");await browser.tap('ArrowUp');await browser.tap('ArrowUp');await browser.tap('ArrowUp');
  assert.equal((await state()).map,'v15');
  await browser.read("document.getElementById('stage').scrollIntoView({block:'center'});true");
  await browser.capture(resolve(output,'bell-v15-mobile.png'));
  assert.deepEqual(browser.errors,[]);
  assert.equal(hash(await readFile(page)),report.inputs.htmlSha256);
  assert.equal(hash(await readFile(packetPath)),report.inputs.packetSha256);
  report.checks.push({name:'390px no horizontal overflow; zero browser errors; source page and packet unchanged'});
  report.status='PASS';
}catch(e){report.status='FAIL';report.error=e.stack;process.exitCode=1;}
finally{
  if(browser){try{await browser.close()}catch(e){report.status='FAIL';report.cleanupError=e.stack;process.exitCode=1;}report.launch=browser.launchInfo;report.browserErrors=browser.errors;}
  await writeFile(resolve(output,'verification.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({status:report.status,checks:report.checks.length,error:report.error}));
