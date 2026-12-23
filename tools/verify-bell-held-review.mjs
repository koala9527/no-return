import fs from 'node:fs';
import assert from 'node:assert/strict';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { openBrowser, delay } from './lib/browser-cdp.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),target=process.argv[2];
if(!target)throw Error('Fresh evidence directory required');const out=resolve(root,target),rel=relative(resolve(root,'tasks/campaign-refactor/evidence'),out);
if(!rel||rel.startsWith('..')||/^[A-Za-z]:/.test(rel))throw Error('Evidence output escape');fs.mkdirSync(out);
const html='tasks/campaign-refactor/review-2026-11-28/bell-held-v4-review.html',packet=JSON.parse(fs.readFileSync(resolve(root,html.replace('.html','.json'))));
const hash=p=>createHash('sha256').update(fs.readFileSync(resolve(root,p))).digest('hex');
const report={startedAt:new Date().toISOString(),status:'RUNNING',checks:[],sourceBindings:[...packet.sourceBindings,...[html,html.replace('.html','.json'),'tools/verify-bell-held-review.mjs'].map(path=>({path,sha256:hash(path)}))],
 scope:'Native input verification of diagnostic review UI only; not gameplay, full encounter or production acceptance.',productionApproved:false,integrationBlocked:true,userReview:'pending',artReview:'pending'};
let browser;const pass=(name,observations)=>{report.checks.push({name,status:'PASS',observations});console.log('PASS '+name);};
try{
 for(const b of report.sourceBindings)assert.equal(hash(b.path),b.sha256,b.path);
 browser=await openBrowser(pathToFileURL(resolve(root,html)).href,{width:1440,height:1320});const snap=()=>browser.read('window.__BELL_HELD_REVIEW__');
 const wait=async(fn,name,timeout=18000)=>{const until=Date.now()+timeout;while(Date.now()<until){const s=await snap();if(fn(s))return s;await delay(25);}throw Error('Timeout '+name+' '+JSON.stringify(await snap()));};
 const click=async id=>{const p=await browser.read(`(()=>{const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);await browser.click(p.x,p.y);};
 await wait(s=>s?.ready,'ready');await click('viewer');const initial=await snap();assert.equal(initial.clip,'pre');assert.equal(initial.productionApproved,false);assert.equal(initial.integrationBlocked,true);assert.deepEqual(initial.bodyWidths,[40,44]);assert.equal(initial.renderedMovingComponentIds.length,110);assert.equal(initial.renderedFixedComponentIds.length,10);
 pass('Bound complete components, fixed props and full40/44 candidate status',initial);await browser.capture(resolve(out,'01-pre-three-views.png'));
 await browser.tap('Digit2',15);assert.equal((await snap()).clip,'core');await browser.tap('ArrowRight',15);assert.equal((await snap()).timeMs,100);await browser.tap('KeyR',15);assert.equal((await snap()).timeMs,0);
 pass('Native clip selection, manual review seek and reset preserve independent clips');
 await browser.tap('Digit3',15);assert.equal((await snap()).npcPreparationActive,false);await browser.tap('Space',15);await wait(s=>s.timeMs>8500&&s.timeMs<9000,'finite-speed send',22000);await browser.tap('Space',15);const contact=await snap();assert.equal(contact.running,false);assert.equal(contact.clip,'post');assert.equal(contact.contactCount,1);assert.equal(contact.events[0].clipTimeMs,8400);assert.equal(contact.events[0].incomingVelocityWorldPerSecond,30);assert.equal(contact.events[0].outgoingVelocityWorldPerSecond,-7.5);assert.ok(contact.motion.pivot.y>584.4&&contact.motion.pivot.y<588);assert.equal(contact.roots.npc[1],contact.motion.head.y);assert.equal(contact.roots.npcSource,'authored-same-headY-follow');
 pass('Native timed playback emits one contact and translates the full carrier with authored NPC',contact);await browser.capture(resolve(out,'02-send-return-three-views.png'));
 await delay(160);assert.equal((await snap()).timeMs,contact.timeMs);await browser.tap('Space',15);await wait(s=>s.timeMs>=11200,'end',10000);const end=await snap();assert.equal(end.running,false);assert.equal(end.contactCount,1);assert.equal(end.clip,'post');assert.ok(Math.abs(end.motion.pivot.y-588)<1e-8);await delay(100);assert.equal((await snap()).timeMs,11200);
 pass('Pause freezes time; terminal hold never auto-joins another action',end);
 await browser.tap('KeyR',15);const reset=await snap();assert.equal(reset.contactCount,0);assert.equal(reset.timeMs,0);assert.equal(reset.running,false);assert.equal(reset.npcPreparationActive,false);assert.ok(reset.diagnostics.some(s=>s.includes('inactive')));
 await browser.tap('Space',15);await wait(s=>s.timeMs>100,'restart');await click('scrub');const blurred=await snap();assert.equal(blurred.running,false);await delay(100);assert.equal((await snap()).timeMs,blurred.timeMs);
 assert.deepEqual(browser.errors,[]);pass('Reset clears events, focus loss pauses inspection and diagnostics remain empty',blurred);report.status='PASS';
}catch(e){report.status='FAIL';report.error=e.stack??String(e);console.error(report.error);process.exitCode=1;}
finally{if(browser){report.browserDiagnostics=browser.errors;try{await browser.close();}catch(e){report.cleanupError=String(e);report.status='FAIL';process.exitCode=1;}report.launchInfo=browser.launchInfo;}report.finishedAt=new Date().toISOString();fs.writeFileSync(resolve(out,'verification.json'),JSON.stringify(report,null,2)+'\n');}
