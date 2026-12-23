import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const bindings=new Map(),sha=b=>createHash('sha256').update(b).digest('hex');
const bind=(p,expected)=>{const b=fs.readFileSync(root+p),h=sha(b);if(expected)assert.equal(h,expected,p);bindings.set(p,{path:p,sha256:h,bytes:b.length});return b;};
const json=p=>JSON.parse(bind(p));
const runtime=json(base+'bell-held-review-runtime-03/verification.json');assert.equal(runtime.status,'PASS');assert.equal(runtime.checks.length,5);
assert.deepEqual(runtime.browserDiagnostics,[]);assert.equal(runtime.launchInfo.profileRemoved,true);assert.equal(runtime.productionApproved,false);assert.equal(runtime.integrationBlocked,true);
for(const b of runtime.sourceBindings)bind(b.path,b.sha256);
for(const n of fs.readdirSync(root+base+'bell-held-review-runtime-02').filter(n=>n.endsWith('.png')))bind(base+'bell-held-review-runtime-03/'+n);
const unit=json(base+'bell-held-geometry-01/02-run.json');assert.equal(unit.exitCode,0);for(const [p,h]of Object.entries(unit.hashes))bind(p,h);
assert.match(bind(base+'bell-held-geometry-01/02.stdout.txt').toString(),/^(?:#|ℹ) pass 23$/m);
const impact=json(base+'bell-impact-run-001.execution.json');assert.equal(impact.exitCode,0);for(const b of impact.sourceHashesAfter)bind(b.path,b.sha256);
assert.match(bind(base+'bell-impact-run-001.stdout.txt').toString(),/# pass 5\b/);
const scan=json(base+'bell-held-v4-continuous-03.json');assert.equal(scan.intervals,7551);assert.equal(scan.groups.length,3);assert.equal(scan.integrationBlocked,true);for(const b of scan.sourceBindings)bind(b.path,b.sha256);
assert.deepEqual(scan.routeTimeMapping.quarterTimePosition,[949,638.5]);assert.deepEqual(scan.routeTimeMapping.halfTimePosition,[949,631]);assert.deepEqual(scan.routeTimeMapping.threeQuarterTimePosition,[949,623.5]);
const plan=json(base+'bell-held-strike-v4.json');assert.equal(plan.integration.integrationBlocked,true);assert.equal(plan.clips.post.npcPreparation.active,false);for(const b of plan.sourceBindings)bind(b.path,b.sha256);
const retManifest=json(base+'bell-v4-return-contact-manifest.json');for(const b of retManifest.sourceChecks)bind(b.path,b.expectedSha256);for(const b of retManifest.files)bind(b.path,b.sha256);
const ret=json(base+'bell-v4-return-contact-run-02.json');assert.equal(ret.checks.length,10);assert.equal(ret.checks.filter(c=>c.pass).length,9);assert.equal(Number(bind(base+'bell-v4-return-contact-run-02.exit.txt').toString().trim()),2);
// Historical module bindings are retained; current consumer evidence binds the
// frozen module separately. Do not backfill an earlier review's source hash.
const impactReview=json(base+'bell-v4-impact-review.json'),historicalBindingChanges=[];
for(const b of impactReview.sourceHashesBefore){const current=sha(bind(b.path));if(current!==b.sha256)historicalBindingChanges.push({path:b.path,then:b.sha256,current});}
assert.equal(historicalBindingChanges.length,1);assert.equal(historicalBindingChanges[0].path,'tools/lib/bell-held-geometry.mjs');
const old=json(base+'goal-progress-bell-v3.json');
for(const b of old.bindings.filter(b=>b.path.startsWith('src/')||b.path.startsWith('design/')||b.path.includes('bell-held-strike-v3')||b.path.includes('bell-slot-v3.json')||b.path.includes('bell-pillar-grip-v3')))bind(b.path,b.sha256);
for(const p of ['bell-held-strike-v4.md','bell-v4-impact-review.md','bell-v4-continuous-review.md','bell-held-geometry-independent.md',
 'bell-held-review-runtime-01/verification.json','bell-held-v4-continuous-01.json','bell-held-geometry-01/01-run.json',
 'bell-held-v4-continuous-03.execution.json','bell-held-v4-build-final-03.execution.json','bell-held-review-runtime-03.execution.json',
 'run-bell-v4-final-checks.mjs','verify-bell-v4-final.mjs'])bind(base+p);
for(const p of ['active-execution.md','plan.md','todo.md','execution-2026-12-01.md'])bind('tasks/campaign-refactor/'+p);
for(const p of ['tools/build-bell-held-review.mjs','tools/build-campaign-review.mjs'])bind(p);
const main=bind('tasks/campaign-refactor/review-2026-11-28/index.html').toString();assert.ok(main.includes('href="bell-held-v4-review.html"'));
const git=args=>{const p=spawnSync('git',args,{cwd:root,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return{args,stdout:p.stdout,stderr:p.stderr,exitCode:p.status};};
const branch=git(['branch','--show-current']),head=git(['rev-parse','HEAD']),remote=git(['ls-remote','origin','refs/heads/codex/story-campaign']);
assert.equal(branch.stdout.trim(),'codex/story-campaign');assert.equal(head.stdout.trim(),'9ca4c6b0b4f50280a38ac74ad594a5cfe0ea7adb');assert.equal(remote.stdout.split(/\s+/)[0],head.stdout.trim());
const dest=root+base+'goal-progress-bell-v4.json';fs.writeFileSync(dest,JSON.stringify({kind:'v4-binding-and-preservation-audit-not-another-gameplay-run',status:'PASS',at:new Date().toISOString(),bindings:[...bindings.values()],historicalBindingChanges,
 evidence:{geometryUnit:23,impactUnit:5,reviewUI:5,reviewDiagnostics:0,profileRemoved:true,assemblyIntervals:7551,conservativeGroups:3,returnIntervals:2801,returnChecks:{pass:9,fail:1,exitCode:2},retainedReturnRedOrInterfaceCases:4,unresolvedGripGroups:6},
 git:{branch,head,remote,status:git(['status','--short','--branch'])},goal:{classification:'progress',complete:false,firstIncomplete:'M01',M01throughM04Accepted:false,userReview:'pending',artReview:'pending',actualFirstPlayers:0,requiredFirstPlayers:5,fullScope:'A-G'},
 limitations:['Bounded candidate geometry and diagnostic review UI only, not complete rescue/gameplay or production.',
 'Same rig, support gait, initial plate intersection, finite wrist/handle localization, direct lap release and actual return remain open.',
 'No Computer Use, desktop, existing browser, commit or push. All earlier failures and unaccepted gates preserved.']},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({status:'PASS',bindings:bindings.size,complete:false,dest}));
