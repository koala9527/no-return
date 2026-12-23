import fs from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),arg=process.argv.indexOf('--out');
assert.ok(arg>=0&&process.argv[arg+1]);const out=resolve(root,process.argv[arg+1]),rel=relative(resolve(root,'tasks/campaign-refactor/evidence'),out);assert.ok(rel&&!rel.startsWith('..')&&!/^[A-Za-z]:/.test(rel));await fs.mkdir(dirname(out),{recursive:true});await fs.mkdir(out);
const page='tasks/campaign-refactor/review-2026-11-28/stretcher-route-review.html',packetPath=page.replace('.html','.json'),packet=JSON.parse(await fs.readFile(resolve(root,packetPath))),hash=b=>createHash('sha256').update(b).digest('hex');
const report={status:'RUNNING',startedAt:new Date().toISOString(),checks:[],observations:[],dispatchedInputs:[],sources:[],sourceBindings:packet.sourceBindings,productionApproved:false,userReview:'pending',artReview:'pending',firstTimePlayers:0,
 limits:['Real-time native play/pause/retry of authored transport, not manually steered actors or gameplay.','Planar envelope/support only; no hand contact, load, terrain heights, final art or human approval.']};
for(const path of[page,packetPath,'tools/build-stretcher-route-review.mjs','tools/verify-stretcher-route-review.mjs','tools/lib/browser-cdp.mjs','tools/lib/headless-runtime.mjs'])report.sources.push({path,sha256:hash(await fs.readFile(resolve(root,path)))});
let browser;const pass=(name,data={})=>{report.checks.push({name,pass:true,...data});console.log('PASS '+name)};
try{
 for(const b of packet.sourceBindings)assert.equal(hash(await fs.readFile(resolve(root,b.path))),b.sha256,b.path);
 browser=await openBrowser(pathToFileURL(resolve(root,page)).href,{width:1500,height:1250});const snap=()=>browser.read('window.__STRETCHER_ROUTE_REVIEW__');
 const wait=async(predicate,ms=10000)=>{const end=Date.now()+ms;while(Date.now()<end){const s=await snap();if(predicate(s))return s;await delay(30)}throw Error('Timeout '+JSON.stringify(await snap()))};
 const click=async id=>{const p=await browser.read(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`);report.dispatchedInputs.push({kind:'click',id,...p,at:new Date().toISOString()});await browser.click(p.x,p.y)};
 const tap=async code=>{report.dispatchedInputs.push({kind:'key',code,at:new Date().toISOString()});await browser.tap(code,20)};
 const initial=await wait(s=>s?.ready);assert.equal(initial.canPlay,true);assert.equal(initial.storyFactsWritten,false);assert.equal(initial.legal,true);assert.deepEqual(initial.center,packet.plan.start.center);assert.equal(initial.imageLoaded,1254);await browser.capture(resolve(out,'01-rescue-start.png'));
 pass('Frozen candidate, full180x44 reservation and both full40 carriers are ready',{initial});
 await click('stage');await tap('Space');await wait(s=>s.timeMs>=450);await tap('Space');const paused=await snap();assert.equal(paused.playing,false);await delay(180);assert.equal((await snap()).timeMs,paused.timeMs);
 await tap('KeyR');const retried=await snap();assert.equal(retried.timeMs,0);assert.equal(retried.playedMs,0);assert.deepEqual(retried.center,initial.center);assert.deepEqual(retried.visited,[]);
 pass('Native pause freezes transport and retry restores exact starting pose',{paused,retried});
 const playbackStarted=performance.now();await tap('Space');let previous=await snap(),turnCaptured=false,lastProgress=-1;const deadline=Date.now()+packet.plan.durationMs+30000;
 while(!previous.finished){if(Date.now()>deadline)throw Error('Real-time route timeout');await delay(220);const s=await snap();assert.equal(s.legal,true);assert.equal(s.canPlay,true);assert.equal(s.seeks,0);assert.equal(s.storyFactsWritten,false);assert.equal(s.carriers.length,2);assert.ok(s.carriers.every(c=>c.footWorld===40));assert.ok(s.support.entireProjectionOnRegisteredGround);
  const delta=s.timeMs-previous.timeMs;assert.ok(delta>=0&&delta<1500);assert.ok(Math.hypot(s.center[0]-previous.center[0],s.center[1]-previous.center[1])*packet.plan.worldWidthHypothesis/packet.plan.source.width<=delta/1000*121+1e-5);
  report.observations.push({timeMs:s.timeMs,center:s.center,angleDegrees:s.angleDegrees,phaseId:s.phaseId,legal:s.legal,feet:s.carriers.map(c=>({id:c.id,center:c.center,polygon:c.polygon})),vehicle:s.vehicle.polygon,envelope:s.transportEnvelope.polygon});
  if(!turnCaptured&&s.phaseId.startsWith('turn')&&Math.hypot(s.center[0]-414,s.center[1]-748)<2&&s.phaseProgress>.25&&s.phaseProgress<.75){await browser.capture(resolve(out,'02-former-red-turn.png'));turnCaptured=true;report.turnWitness=s}
  const progress=Math.floor(s.timeMs/20000);if(progress!==lastProgress){console.log('TRANSPORT '+s.timeMs.toFixed(0)+'ms '+s.phaseId);lastProgress=progress}previous=s;
 }
 const final=previous;const playbackElapsed=performance.now()-playbackStarted;report.externalPlaybackClock={clock:'node:perf_hooks.performance.now',startMs:playbackStarted,elapsedMs:playbackElapsed,logicalMs:final.timeMs,earlyToleranceMs:500,lateToleranceMs:30000};assert.ok(playbackElapsed>=final.durationMs-500,'Native playback must not accelerate relative to external monotonic time');assert.ok(playbackElapsed<=final.durationMs+30000,'Playback exceeded scheduling tolerance');assert.deepEqual(final.center,packet.plan.end.center);assert.equal(final.playing,false);assert.equal(final.visited.length,packet.plan.timeline.length);assert.ok(Math.abs(final.playedMs-final.durationMs)<1e-4);assert.equal(final.seeks,0);assert.equal(turnCaptured,true,'Required original RED corner must be observed during native playback');await browser.capture(resolve(out,'03-rescue-exit.png'));
 pass('Entire authored transfer plays at native time through all phases without seek or unsupported footprint',{final,turnCaptured});
 await click('retry');await click('play');await wait(s=>s.timeMs>120);await browser.click(1480,100);const blurred=await snap();assert.equal(blurred.playing,false);await delay(150);assert.equal((await snap()).timeMs,blurred.timeMs);
 await click('scrub');const sought=await snap();assert.equal(sought.seeks,1);assert.equal(sought.playing,false);assert.ok(await browser.read('document.getElementById("state").textContent.includes("记录含跳时，不连续")'));pass('Native review seek is paused and explicitly labelled discontinuous',{sought});
 await click('overview');await click('layers');assert.equal((await snap()).layers,false);await click('layers');assert.equal((await snap()).layers,true);await browser.metrics(390,844);assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));await browser.capture(resolve(out,'04-narrow-layout.png'));assert.deepEqual(browser.errors,[]);
 report.receivedInputs=(await snap()).inputEvents;assert.ok(report.receivedInputs.every(e=>e.isTrusted));pass('Focus loss, view controls and mobile layout preserve paused candidate state',{blurred});report.status='PASS';
}catch(error){report.status='FAIL';report.error=error.stack??String(error);console.error(report.error);process.exitCode=1;if(browser)try{report.failureState=await browser.read('window.__STRETCHER_ROUTE_REVIEW__');await browser.capture(resolve(out,'failure.png'))}catch(e){report.captureError=String(e)}}
finally{if(browser){report.browserDiagnostics=browser.errors;try{await browser.close()}catch(e){report.cleanupError=String(e);report.status='FAIL';process.exitCode=1}report.launchInfo=browser.launchInfo}report.endedAt=new Date().toISOString();await fs.writeFile(resolve(out,'verification.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:report.status,checks:report.checks.length,observations:report.observations.length,out}))}
