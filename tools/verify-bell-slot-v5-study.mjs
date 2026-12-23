import fs from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),arg=process.argv.indexOf('--out');
if(arg<0||!process.argv[arg+1])throw Error('Fresh --out required');
const out=resolve(root,process.argv[arg+1]),rel=relative(resolve(root,'tasks/campaign-refactor/evidence'),out);
assert.ok(rel&&!rel.startsWith('..')&&!/^[A-Za-z]:/.test(rel));await fs.mkdir(dirname(out),{recursive:true});await fs.mkdir(out);
const page='tasks/campaign-refactor/review-2026-11-28/bell-slot-v5-study.html',packetPath=page.replace('.html','.json');
const packet=JSON.parse(await fs.readFile(resolve(root,packetPath))),hash=b=>createHash('sha256').update(b).digest('hex');
const report={status:'RUNNING',startedAt:new Date().toISOString(),checks:[],samples:[],sourceBindings:packet.sourceBindings,sources:[],
  productionApproved:false,userReview:'pending',artReview:'pending',firstTimePlayers:0,
  limits:['Real CDP input candidate only; no coordinate/layer/clock injection.','Surface ramp adapter does not animate8world low plate or real crouch/arms.',
    'Latch is an authored neutral/retention constraint, not strength or reliable mechanism proof.','No NPC pillar/held/strike integration in this local viewer.']};
for(const path of[page,packetPath,'tools/build-bell-slot-v5-study.mjs','tools/verify-bell-slot-v5-study.mjs'])report.sources.push({path,sha256:hash(await fs.readFile(resolve(root,path)))});
let browser;const pass=(name,data={})=>{report.checks.push({name,status:'PASS',...data});console.log('PASS '+name)};
try{
 browser=await openBrowser(pathToFileURL(resolve(root,page)).href,{width:1440,height:1250});
 const snap=()=>browser.read('window.__BELL_SLOT_STUDY__');
 const wait=async(fn,label,ms=16000)=>{const end=Date.now()+ms;while(Date.now()<end){const s=await snap();if(fn(s))return s;await delay(15)}throw Error('Timeout '+label+' '+JSON.stringify(await snap()))};
 const click=async(id)=>{const p=await browser.read(`(()=>{const b=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);await browser.click(p.x,p.y)};
 await wait(s=>s?.ready,'load');await click('stage');
 for(const b of packet.sourceBindings)assert.equal(hash(await fs.readFile(resolve(root,b.path))),b.sha256,b.path);
 let s=await snap();assert.equal(s.heldExposureConfigured,true);assert.deepEqual(s.playerAnchor,[959.5,596.5]);assert.equal(s.anchorToleranceImage,0.5);assert.ok(s.fixedPlayerBlockerIds.includes('v5-low-plate-solid'));assert.equal(s.playerLowPlateOverlap,false);assert.equal(s.productionApproved,false);assert.equal(s.slot.mode,'carried');assert.equal(s.surfaceWalk.dynamicFootBeamSupported,false);
 pass('Bound v5 with real surface walking and explicit pending state',{initial:s});
 const tap=async(code,ms=25)=>{const b=await snap();await browser.tap(code,ms);const a=await snap();assert.equal(a.legal,true);assert.equal(a.playerLowPlateOverlap,false);
   assert.ok(a.surfaceWalk.totalDistanceWorld-a.surfaceWalk.totalBudgetWorld<1e-6);report.samples.push({position:a.position,layerId:a.layerId,clockMs:a.clockMs,
   simulationMs:a.simulationMs,slot:a.slot.mode,elapsed:a.slot.elapsedMs,distance:a.surfaceWalk.totalDistanceWorld,budget:a.surfaceWalk.totalBudgetWorld});return a};
 async function axis(key,target){let s=await snap();const end=Date.now()+12000;let stall=0;while(Math.abs(s.position[key]-target)>.22){if(Date.now()>end)throw Error('Waypoint '+key+target);
  const diff=target-s.position[key],old=s.position[key];s=await tap(key==='x'?diff>0?'ArrowRight':'ArrowLeft':diff>0?'ArrowDown':'ArrowUp',Math.max(12,Math.min(90,Math.abs(diff)*s.worldPerImage/200*1000-10)));
  stall=Math.abs(old-s.position[key])<1e-5?stall+1:0;if(stall>18)throw Error('Blocked waypoint '+JSON.stringify(s.position));}return s}
 const go=async(x,y)=>{await axis('x',x);return axis('y',y)};
 await tap('KeyF');assert.equal((await snap()).slot.mode,'carried');await go(949,646);await tap('Space');
 await wait(s=>s.clockMs>=3850,'first staging');await go(949,616);assert.ok((await snap()).clockMs<5650);
 await wait(s=>s.clockMs>=9500,'entire carrier parked');await go(949,596.5);await go(959.5,596.5);
 const arrived=await snap();assert.equal(arrived.layerId,'half');assert.ok(Math.hypot(arrived.position.x-959.5,arrived.position.y-596.5)<=0.5);
 assert.equal(arrived.assemblyExposureSteps,0);await browser.capture(resolve(out,'01-slot-arrival.png'));
 pass('Actual slope-length walk reaches revised full44 anchor without low-plate overlap',{arrived});
 await tap('ArrowRight',600);const plateBlocked=await snap();assert.ok(plateBlocked.position.x+22/plateBlocked.worldPerImage<=packet.slot.beam.bounds[0]+1e-7);assert.ok(plateBlocked.position.x>arrived.position.x);assert.equal(plateBlocked.playerLowPlateOverlap,false);
 await go(959.5,596.5);await tap('KeyF',20);await wait(s=>s.slot.mode==='inserting','eligible at revised anchor');await tap('Escape',20);await wait(s=>s.slot.mode==='carried','eligibility cancel');pass('Independent low-plate solid blocks full44 while revised anchor remains eligible',{plateBlocked});
 await tap('KeyF',20);await wait(s=>s.slot.elapsedMs>=200,'insertion lowering');const beforeCancel=await snap();assert.equal(beforeCancel.slot.mode,'inserting');
 await tap('Escape',20);await wait(s=>s.slot.mode==='carried','continuous withdrawal');const cancelled=await snap();assert.equal(cancelled.slot.lockEvents,0);
 assert.deepEqual(cancelled.position,beforeCancel.position);assert.equal(cancelled.latchedCollider,false);assert.ok(cancelled.history.some(e=>e.id==='cancel'));
 await browser.capture(resolve(out,'02-cancel-returned.png'));pass('Cancel before release reverses rigid pose, preserves feet and adds no retained collider',{beforeCancel,cancelled});
 await wait(s=>s.clockMs===13300,'parked clip hold');await tap('KeyF',20);await wait(s=>s.slot.elapsedMs>=220,'retry inserting after clip hold');
 await tap('KeyP',20);const paused=await snap();assert.equal(paused.paused,true);await delay(200);
 const pauseEnd=await snap();assert.equal(pauseEnd.slot.elapsedMs,paused.slot.elapsedMs);assert.equal(pauseEnd.simulationMs,paused.simulationMs);
 await click('pause');await wait(s=>s.slot.mode==='latched','retained after resume');const latched=await snap();
 assert.equal(latched.slot.lockEvents,1);assert.equal(latched.slot.held,false);assert.equal(latched.latchedCollider,true);
 assert.ok(latched.extraObstacleIds.half.includes('retained-rigid-sheath'));assert.deepEqual(latched.position,cancelled.position);
 assert.equal(latched.clockMs,13300);assert.ok(latched.simulationMs>paused.simulationMs);await browser.capture(resolve(out,'03-retained-after-pause.png'));
 pass('Global time drives retry after clip parking; pause freezes tool and exactly one latch installs solid',{paused,latched});
 await tap('KeyF');const pressed=await snap();assert.equal(pressed.lastPress.allowedStrokeWorld,0);assert.equal(pressed.lastPress.retriggerAllowed,false);
 assert.equal(pressed.slot.lockEvents,1);await tap('Space');assert.equal((await snap()).clockMs,13300);
 // Test west of the fixed cheek: its earlier collision must not be falsely
 // attributed to the retained shaft. Full foot east edge stays <964.8.
 await go(959.5,596.5);const beforeBlock=await snap();assert.ok(beforeBlock.position.x+22/beforeBlock.worldPerImage<packet.slot.receiver.outerBounds[0]);
 await tap('ArrowUp',700);const blocked=await snap();
 assert.ok(blocked.position.y>=packet.slot.keys.at(-1).grip[1]+packet.slot.sheath.radiusWorld/packet.slot.worldPerImage+22/packet.slot.worldPerImage-1e-6);
 assert.ok(blocked.position.y<beforeBlock.position.y);assert.equal(blocked.latchedCollider,true);
 await go(959.5,596);await go(949,596);await go(949,616);const escaped=await snap();assert.equal(escaped.layerId,'stair');assert.equal(escaped.slot.mode,'latched');
 pass('Retained sheath remains independently solid for full44 foot, repeated pressure/replay rejected, southwest withdrawal stays open',{pressed,blocked,escaped});
 await tap('KeyR');const reset=await snap();assert.deepEqual(reset.position,{x:949,y:699});assert.equal(reset.slot.mode,'carried');assert.deepEqual(reset.extraObstacleIds.half,[]);
 await browser.metrics(390,844);assert.ok(await browser.read('document.documentElement.scrollWidth<=innerWidth'));await browser.capture(resolve(out,'04-narrow-layout.png'));
 assert.deepEqual(browser.errors,[]);pass('Reset removes retained solid only; narrow page and zero diagnostics',{reset});report.status='PASS';
}catch(error){report.status='FAIL';report.error=error.stack??String(error);console.error(report.error);process.exitCode=1;
 if(browser)try{report.failureState=await browser.read('window.__BELL_SLOT_STUDY__');await browser.capture(resolve(out,'failure.png'))}catch(e){report.captureError=String(e)}
}finally{if(browser){report.browserErrors=browser.errors;try{await browser.close()}catch(e){report.cleanupError=String(e);report.status='FAIL';process.exitCode=1}report.launchInfo=browser.launchInfo}
 report.endedAt=new Date().toISOString();await fs.writeFile(resolve(out,'verification.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:report.status,checks:report.checks.length,samples:report.samples.length,out:relative(root,out)}))}
