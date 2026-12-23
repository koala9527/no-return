import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellSlot, inspectBellSlotSweep } from '../../../../tools/lib/bell-slot-study.mjs';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from '../../../../tools/lib/bell-held-geometry.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const hash=p=>createHash('sha256').update(fs.readFileSync(root+p)).digest('hex'),read=p=>JSON.parse(fs.readFileSync(root+p));
const old=read(base+'bell-slot-v3.json'),mechanism=read(base+'bell-mechanism-v2.json'),heldPlan=read(base+'bell-held-strike-v4.json');
const p=structuredClone(old);p.id='bell-slot-player-clearance-v5';p.revision=5;p.date='2026-12-01';
p.playerAnchor=[959.5,596.5];p.anchorToleranceImage=0.5;
p.sourceBindings=[base+'bell-slot-v3.json',base+'bell-held-strike-v4.json',base+'bell-mechanism-v2.json','tools/lib/bell-slot-study.mjs','tools/lib/bell-held-geometry.mjs','tools/lib/bell-assembly-study.mjs','tools/lib/bell-impact-law.mjs',base+'build-bell-slot-v5.mjs'].map(path=>({path,sha256:hash(path)}));
p.revisionScope={author:'main-agent-proposal-not-user-approval',change:'Only player target anchor/tolerance: old963596 ->959.5,596.5; tolerance1 ->0.5 image px. Full44 retained.',
 immutable:['beam','receiver','bore','sheath','keys','npcAnchor','worldPerImage'],
 collisionPolicy:'Player cannot step into low plate, new cradle/bell/yoke posts, fixed cheek, staticNPC, or retained shaft. This models planar exclusion, not NPC plate support.',
 inheritedHistoricalValidation:'Original slot-v3 validation/source hashes remain in old file only. This revision has new scoped checks; no old PASS transfers.',
 assemblyPropsSource:base+'bell-held-strike-v4.json',npcSupport:'unresolved; NPC remains static reference',
 playerPose:'No fitted crouch/arm/foot pose yet. Tool path stays fixed in world; actor anchor change is a geometric candidate only.'};
delete p.validation;p.physicsVerified=false;p.poseApproved=false;
for(const k of p.revisionScope.immutable)assert.deepEqual(p[k],old[k],k);
const c=compileBellSlot(p),S=c.worldPerImage,h=22/S,t=p.anchorToleranceImage;
const fullDomain={id:'player-anchor-domain44',min:[p.playerAnchor[0]-h-t,p.playerAnchor[1]-h-t,240],max:[p.playerAnchor[0]+h+t,p.playerAnchor[1]+h+t,328]};
const oldBox={min:[963-h,596-h,240],max:[963+h,596+h,328]};
const box=(id,b,z)=>({id,min:[b[0],b[1],z[0]],max:[b[0]+b[2],b[1]+b[3],z[1]]});
const overlap=(a,b)=>a.min.every((v,i)=>v<b.max[i]&&a.max[i]>b.min[i]);
const plate=box('low-plate',p.beam.bounds,[244,248]);assert.ok(overlap(oldBox,plate));assert.equal(overlap(fullDomain,plate),false);
const G=compileBellHeldGeometry(heldPlan,mechanism),F=sampleBellHeldGeometry(G,'core',13300,{playerRoot:p.playerAnchor,playerLayerId:'half'});
const obstacles=[...F.staticComponents,...F.fixedComponents,...F.handles,...F.components].map(a=>({id:a.id,...a.bounds}));
obstacles.push(plate,box('fixed-cheek',p.receiver.outerBounds,p.receiver.zWorld),{id:'npc-full40',...F.bodies[0].bounds});
const anchorConflicts=obstacles.filter(o=>overlap(fullDomain,o));assert.deepEqual(anchorConflicts,[]);
// The approach is monotone in X at fixedY596.5; inflate by the complete
// anchor-domain tolerance so small real-input positioning error is included.
const route={id:'full44-approach-corridor',min:[949-h-t,596.5-h-t,240],max:[959.5+h+t,596.5+h+t,328]};
assert.deepEqual(obstacles.filter(o=>overlap(route,o)),[]);
const sweep=inspectBellSlotSweep(c,0,c.durationMs,[...obstacles.filter(o=>!['low-plate','fixed-cheek'].includes(o.id)),fullDomain]);
assert.equal(sweep.conflict,false);
const oldIntersection=oldBox.min.map((v,i)=>Math.min(oldBox.max[i],plate.max[i])-Math.max(v,plate.min[i]));
const result={status:'SCOPED_GEOMETRY_PASS_CANDIDATE_ONLY',sourceBindings:p.sourceBindings,unchanged:p.revisionScope.immutable,
 oldPlayerPlateRed:{position:[963,596],intersectionWorld:oldIntersection.map((v,i)=>v*(i<2?S:1))},anchorDomain:fullDomain,approachCorridor:route,
 clearancesWorld:{anchorEastToPlate:(plate.min[0]-fullDomain.max[0])*S,anchorEastToCheek:(p.receiver.outerBounds[0]-fullDomain.max[0])*S,
 anchorNorthToRetainedSheath:(fullDomain.min[1]-p.bore.centerYZ[0])*S-p.sheath.radiusWorld},
 continuousToolSweep:sweep,limits:['Complete44 target domain and corridor vs static parked envelopes; no arms/crouch/support acceptance.',
 'No hand attachment or reliable catch forces. NPC support and shared skeleton remain open.','Only parked13300; whole action/runtime separately checked.'],productionApproved:false,userReview:'pending',artReview:'pending'};
fs.writeFileSync(root+base+'bell-slot-v5.json',JSON.stringify(p,null,2)+'\n',{flag:'wx'});
result.planSha256=hash(base+'bell-slot-v5.json');fs.writeFileSync(root+base+'bell-slot-v5-geometry.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({planSha256:result.planSha256,status:result.status,clearancesWorld:result.clearancesWorld}));
