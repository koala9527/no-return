import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..'),base='tasks/campaign-refactor/evidence/2026-12-01/';
const output=process.argv[2];if(!output)throw Error('Fresh evidence output required');
const out=resolve(root,base,output),rel=relative(resolve(root,base),out);assert.ok(rel&&!rel.startsWith('..')&&!isAbsolute(rel));assert.equal(fs.existsSync(out),false);
const bindings=new Map(),hash=b=>createHash('sha256').update(b).digest('hex');
const bind=(path,expected)=>{const b=fs.readFileSync(resolve(root,path)),sha256=hash(b);if(expected)assert.equal(sha256,expected,path);bindings.set(path,{path,sha256,bytes:b.length});return b};
const json=path=>JSON.parse(bind(path));
const runtime=json(base+'bell-slot-runtime-03/verification.json');assert.equal(runtime.status,'PASS');assert.equal(runtime.checks.length,6);assert.equal(runtime.samples.length,60);
assert.deepEqual(runtime.browserErrors,[]);assert.equal(runtime.launchInfo.profileRemoved,true);assert.equal(runtime.productionApproved,false);
for(const b of[...runtime.sources,...runtime.sourceBindings])bind(b.path,b.sha256);
for(const name of fs.readdirSync(resolve(root,base+'bell-slot-runtime-03')).filter(n=>n.endsWith('.png')))bind(base+'bell-slot-runtime-03/'+name);
const unit=json(base+'bell-slot-unit-02/run.json');assert.equal(unit.exitCode,0);for(const b of unit.hashesAfter)bind(b.path,b.sha256);
for(const b of unit.preservedEvidence)bind(b.path,b.sha256);
assert.match(bind(base+'bell-slot-unit-02/stdout.txt').toString(),/# pass 30\b/);
const surface=json(base+'bell-surface-walk-run-002.execution.json');assert.equal(surface.exitCode,0);assert.equal(surface.status,'GREEN');
for(const b of surface.sourceHashesAfter)bind(b.path,b.sha256);assert.match(bind(base+'bell-surface-walk-run-002.stdout.txt').toString(),/# pass 9\b/);
const pillar=json(base+'bell-pillar-grip-v3-final-verification.json');assert.equal(pillar.passed,17);assert.equal(pillar.failed,0);
bind(base+'bell-pillar-grip-v3.json',pillar.proposalSha256);bind(base+'bell-pillar-grip-v3-audit.mjs',pillar.auditSha256);
const pillarPlan=json(base+'bell-pillar-grip-v3.json');for(const b of pillarPlan.sources)bind(b.path,b.sha256);
assert.equal(pillarPlan.productionApproved,false);assert.equal(pillarPlan.M01Approved,false);
const held=json(base+'bell-held-strike-v3.json'),heldManifest=json(base+'bell-held-strike-v3-evidence/manifest.json');
assert.equal(held.productionApproved,false);assert.equal(held.physicsVerified,false);assert.equal(held.integration.integrationBlocked??held.integrationBlocked,true);
bind(base+'bell-held-strike-v3.json',heldManifest.planSha256);bind(base+'bell-held-strike-v3.md',heldManifest.mdSha256);
for(const b of heldManifest.sources)bind(b.path,b.sha256);for(const b of heldManifest.artifacts)bind(b.path,b.sha256);
const exact=json(base+'bell-held-strike-v3-evidence/03-exact-result.json');assert.equal(exact.status,'EXACT_RED_CONFIRMED_NOT_APPROVED');assert.equal(exact.exactFailures.length,4);
assert.equal(exact.bellTouch.normalVelocityWorldPerSecond,0);assert.equal(exact.bellTouch.impulseOrSoundVerified,false);
const slot=json(base+'bell-slot-v3.json'),currentSlotCore=hash(bind('tools/lib/bell-slot-study.mjs'));
const historicalCore=slot.sourceBindings.find(b=>b.path==='tools/lib/bell-slot-study.mjs');assert.notEqual(historicalCore.sha256,currentSlotCore);
const historicalSourceChecks=slot.sourceBindings.map(b=>({path:b.path,recorded:b.sha256,current:hash(bind(b.path)),historical:b.path==='tools/lib/bell-slot-study.mjs'}));
assert.equal(historicalSourceChecks.filter(b=>b.recorded!==b.current).length,1);
assert.equal(slot.productionApproved,false);assert.equal(slot.poseApproved,false);assert.equal(slot.beam.neutralTopWorld,248);
assert.equal(json(base+'bell-slot-runtime-01/verification.json').status,'FAIL');assert.equal(json(base+'bell-slot-runtime-02/verification.json').status,'PASS');
for(const path of['bell-slot-v3.md','bell-slot-v3-review.md','bell-pillar-grip-v3.md','bell-pillar-grip-v3-red.json','bell-pillar-grip-v3-green.json',
  'bell-pillar-grip-v3-manifest.json','bell-surface-walk-brief-001.md','bell-slot-v3-build-01.json','bell-slot-unit-02/source-check.json'])bind(base+path);
for(const path of['tasks/campaign-refactor/active-execution.md','tasks/campaign-refactor/plan.md','tasks/campaign-refactor/todo.md',
  'tasks/campaign-refactor/execution-2026-12-01.md','tools/build-campaign-review.mjs'])bind(path);
assert.match(bind('tasks/campaign-refactor/review-2026-11-28/index.html').toString(),/href="bell-slot-v3-study.html"/);
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);return{args,exitCode:r.status,stdout:r.stdout,stderr:r.stderr}};
const branch=git(['branch','--show-current']),head=git(['rev-parse','HEAD']),remote=git(['ls-remote','origin','refs/heads/codex/story-campaign']);
assert.equal(branch.stdout.trim(),'codex/story-campaign');assert.equal(head.stdout.trim(),'9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');assert.equal(remote.stdout.split(/\s+/)[0],head.stdout.trim());
bind(relative(root,fileURLToPath(import.meta.url)).replaceAll('\\','/'));
const result={kind:'bell-v3-final-binding-audit-not-a-rerun',status:'PASS',recordedAt:new Date().toISOString(),bindings:[...bindings.values()],
  evidence:{slotUnitPass:30,slotPriorFailures:10,surfaceUnitPass:9,runtimePass:6,runtimeObservations:60,profileRemoved:true,pillarGeometryPass:17,heldStrike:'RED',heldExactFailures:4},
  historicalSourceChecks,git:{branch,head,remote,status:git(['status','--short','--branch'])},
  goal:{classification:'progress',complete:false,firstIncomplete:'M01',M01throughM04Accepted:false,userReview:'pending',artReview:'pending',actualFirstPlayers:0,requiredFirstPlayers:5},
  limitations:['Slot geometry/state and surface route only; real arm, plate support crossing, catch mechanics and forces not accepted.',
    'Pillar geometry has pending load/stability/plate step and assembled-motion validation.',
    'Held-release/strike has exact collisions and zero-speed contact; frozen RED and not integrated as completed story.',
    'Original slot JSON retains old-core validation. Current checks bind fixed core separately; no historical hash backfill.',
    'No game source or image change this increment; all edits local/uncommitted, no desktop/existing browser use.']};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:'PASS',bindings:bindings.size,out:relative(root,out),complete:false}));
