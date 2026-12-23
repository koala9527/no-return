import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const hash=p=>createHash('sha256').update(fs.readFileSync(root+p)).digest('hex');
const p=JSON.parse(fs.readFileSync(root+base+'bell-held-strike-v3-evidence/01-proposal.json'));
const b=JSON.parse(fs.readFileSync(root+base+'bell-mechanism-v2.json'));
const v3=JSON.parse(fs.readFileSync(root+base+'bell-held-strike-v3.json'));
p.id='bell-held-strike-v4';p.revision=4;p.recordedAt=new Date().toISOString();
p.sourceBindings=[base+'bell-mechanism-v2.json',base+'bell-held-strike-v3.json',base+'bell-held-strike-v3-evidence/01-proposal.json',
 base+'bell-held-strike-v3-evidence/03-exact-result.json',base+'bell-pillar-grip-v3.json',base+'bell-slot-v3.json',
 'tools/lib/bell-assembly-study.mjs','tools/lib/bell-mechanism-study.mjs','design/narrative/01-blood-night.md',b.source.path].map(path=>({path,sha256:hash(path)}));
p.designIteration={id:'north-bell-following-body-shallow-cradle',origin:'main-agent-proposal-not-human-approval',
 changes:['Return to iteration1 north-side bell; yoke stays in bell Y plane, away from rope plane.',
  'Cradle XY[96158762] replaces depth4 with2 imagepx while preserving its contact center/height; not a mask or deletion of cradle.',
  'During the send/return only, full40 NPC root follows the same Y displacement as the head. It is no longer held at588 while side brace crosses it.',
  'Selected impact law supplies finite incoming speed and a velocity discontinuity at hard contact; no overlap, solved dynamics or audible third-bell claim.'],
 immutable:['original v2 keyframes','head/rope/guide dimensions','four columns/rails/deck/stairs XY','slot-v3 geometry','pillar-v3 geometry'],
 remaining:['No approved seated lap pose or immediate narrative release; inherited prelude still stages/lifts/repositions.',
  'Finite wrist/handle contact, load sharing, low-plate support crossing and stool/seat remain pending.']};
p.cradle.plate.bounds=[961,587,6,2];
p.cradle.legs.forEach(l=>{l.shape='flat-ended-cylinder';l.positionImage[1]=588;});
p.bell.yoke.posts.forEach(l=>l.shape='flat-ended-cylinder');
p.handles.distalGripContactZoneRadiusWorld=6;
p.integration.localTimeline='pre0..5700 -> original core0..13300 -> explicit slot/pillar/clearance holds -> post0..11200';
p.integration.readiness='CANDIDATE_PENDING_CURRENT_CONTINUOUS_CHECKS';p.integration.integrationBlocked=true;
p.integration.globalTiming='One advancing global clock; clip time derived from explicit phase start. No reset at layer seams. No autoplay past unmet slot/pillar/player-yield prerequisites.';
p.clips.post.npcPreparation={fromMs:0,toMs:1200,path:[[977,599],[975,599],[975,588]],layerId:'half',active:false,
 entryCondition:'Verify actual end of pillar-v3 at2000ms before enabling. Contact peak979.05,601.05 is not assumed to be final root.',
 sampling:'smoothstep arc-length; standing full40 envelope, lowplate support/foot timing separate'};
p.clips.post.playerPreparation={fromMs:0,toMs:2400,path:[[963,596],[963,602],[936,602],[936,580]],layerId:'half',
 sampling:'smoothstep arc length; full44; no automatic teleport or real player route acceptance implied'};
p.clips.post.followingRoot={fromMs:7600,toMs:9400,positionX:975,baseY:588,formula:'rootY=sampledHeadY; rootX=975',
 bodyHeightWorld:88,fullFootWorld:40,reason:'Preserve full body while same carrier approaches/returns; avoid previous right-brace intrusion',
 support:'248 overlaps low plate; whole support min240/max248 retained, physical stepping unresolved'};
p.clips.post.impactOverride={startMs:7600,contactMs:8400,endMs:9200,
 distanceWorld:(588-584.4)*p.coordinates.worldPerImage,approachMs:800,returnMs:800,incomingSpeedWorldPerSecond:30,restitution:0.25,
 mapping:'pivot/head/rope/guide/handles all translate in global image -Y by displacementWorld/S; theta32 and pivotZ428 remain fixed',
 impactMeaning:'Prescribed hard contact with finite incoming speed; restitution changes speed at contact. No mass/torque/force/audio implementation.',
 overlayRule:'Override old post7600..9400 north send keys. Hold returned pose at y588,z428 for9200..9400, then preserve old lowering/rest keys.'};
p.retainedFailures=[...v3.retainedFailures,{id:'v3-four-solid-overlaps',source:base+'bell-held-strike-v3-evidence/03-exact-result.json',
 sha256:hash(base+'bell-held-strike-v3-evidence/03-exact-result.json'),status:'RED-preserved',note:'Do not rewrite these results based on v4.'}];
p.verification={status:'pending-v4-current-checks',physicsVerified:false,poseApproved:false,productionApproved:false};
p.coordinationUpdate={source:'main-agent-design-not-user-instruction',pillarSource:base+'bell-pillar-grip-v3.json',
 note:'Parallel independent return-route audit must establish last root; do not infer from peak reach.'};
p.limits=[...p.limits,'All new body movement, shallow cradle and northern bell/yoke geometry require current full-component checks and real art review.'];
const dest=root+base+'bell-held-strike-v4.json';fs.writeFileSync(dest,JSON.stringify(p,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({path:dest,sha256:hash(base+'bell-held-strike-v4.json'),bell:p.bell.centerImage,cradle:p.cradle.plate.bounds,impact:p.clips.post.impactOverride}));
