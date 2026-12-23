import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellMotion, sampleBellMotion } from '../../../../../tools/lib/bell-mechanism-study.mjs';
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const D=JSON.parse(fs.readFileSync(root+base+'bell-held-strike-v3.json')),B=JSON.parse(fs.readFileSync(root+base+'bell-mechanism-v2.json'));
const S=D.coordinates.worldPerImage,pre=compileBellMotion({...B.motion,keyframes:D.clips.pre.keyframes}),post=compileBellMotion({...B.motion,keyframes:D.clips.post.keyframes});
const w=p=>[p[0]*S,p[1]*S,p[2]],distance=(a,b)=>Math.hypot(...a.map((v,i)=>(v-b[i])*(i<2?S:1)));
const s=sampleBellMotion(pre,0),theta=s.angleDegrees*Math.PI/180;
const r=(s.pivot.z-354)/Math.cos(theta),ropePoint=[s.pivot.x+r*Math.sin(theta)/S,s.pivot.y,354];
assert.ok(r>0&&r<120);assert.ok(ropePoint[0]>920&&ropePoint[0]<980);assert.equal(ropePoint[1],588);
const g=sampleBellMotion(pre,1550),guidePoint=[g.pivot.x,g.pivot.y+5.4,g.pivot.z-171];
const radialWorld=Math.hypot((guidePoint[0]-D.bell.centerImage[0])*S,(guidePoint[1]-D.bell.centerImage[1])*S);
assert.ok(radialWorld>28&&radialWorld<32);assert.ok(guidePoint[2]>280&&guidePoint[2]<316);
const first=JSON.parse(fs.readFileSync(root+base+'bell-held-strike-v3-evidence/01-proposal.json'));
const old=sampleBellMotion(compileBellMotion({...B.motion,keyframes:first.clips.post.keyframes}),8400);
const bracePoint=[old.pivot.x+27,old.pivot.y+5.4,320],npcBox={min:[975-20/S,588-20/S,240],max:[975+20/S,588+20/S,336]};
assert.ok(bracePoint.every((v,i)=>v>npcBox.min[i]&&v<npcBox.max[i]));
const cradlePoint=[old.pivot.x+161*Math.sin(24*Math.PI/180)/S,old.pivot.y+5.4,old.pivot.z-161*Math.cos(24*Math.PI/180)];
const cp=first.cradle.plate;
assert.ok(cradlePoint[0]>cp.bounds[0]&&cradlePoint[0]<cp.bounds[0]+cp.bounds[2]&&cradlePoint[1]>cp.bounds[1]&&cradlePoint[1]<cp.bounds[1]+cp.bounds[3]&&cradlePoint[2]>cp.zWorld[0]&&cradlePoint[2]<cp.zWorld[1]);
const final=sampleBellMotion(post,9000),bell=D.bell,radial=Math.hypot((final.head.x-bell.centerImage[0])*S,(final.head.y-bell.centerImage[1])*S);
assert.ok(Math.abs(radial-52)<1e-9);assert.ok(final.head.z>280&&final.head.z<316);
const joinPre=sampleBellMotion(pre,5700),oldStart=sampleBellMotion(compileBellMotion(B.motion),0),joinPost=sampleBellMotion(post,0),oldEnd=sampleBellMotion(compileBellMotion(B.motion),13300);
for(const key of ['pivot','head','ropeEnd']){assert.deepEqual(joinPre[key],oldStart[key]);assert.deepEqual(joinPost[key],oldEnd[key]);}
const handRefs=[];
for(const timeMs of [0,500,1100]){const p=sampleBellMotion(pre,timeMs),a=p.angleDegrees*Math.PI/180,H=[p.head.x,p.head.y,p.head.z];for(const y of [-8,8]){
 const hand=[H[0]+26*Math.cos(a)/S,H[1]+y/S,H[2]+26*Math.sin(a)],shoulder=[975,588+(y<0?-12:12)/S,308];
 handRefs.push({timeMs,hand,shoulder,distanceWorld:distance(hand,shoulder),headSurfaceGapWorld:Math.hypot(26,y)-20-3});}}
const outside=S*(596-22/S-(589.8+1.4));
const output={schemaVersion:1,at:new Date().toISOString(),status:'EXACT_RED_CONFIRMED_NOT_APPROVED',
 sha256:crypto.createHash('sha256').update(fs.readFileSync(root+base+'bell-held-strike-v3.json')).digest('hex'),
 exactFailures:[{id:'north-send-brace-enters-NPC',iteration:1,timeMs:8400,solidPoint:bracePoint,npcBox},
  {id:'north-send-guide-enters-cradle',iteration:1,timeMs:8400,solidPoint:cradlePoint,cradlePlate:cp},
  {id:'west-bell-yoke-crosses-rope',iteration:2,timeMs:0,ropeRadiusParameterWorld:r,ropeCenterlinePoint:ropePoint,
   crossbarCenterlineZ:354,crossbarRadiusWorld:4,ropeRadiusWorld:1.5,centerlineDistanceWorld:0,finiteRadiiPenetrationWorld:5.5},
  {id:'west-bell-shell-crossed-by-guide',iteration:2,timeMs:1550,guideRadialWorld:171,guideAngleDegrees:0,solidPoint:guidePoint,
   radialDistanceFromBellAxisWorld:radialWorld,bellSolidRadiusWorld:[28,32],bellSolidZWorld:[280,316]}],
 endpoints:{preJoinOldT0Exact:true,postJoinOld13300Exact:true},
 bellTouch:{timePostMs:9000,headCenter:final.head,headSphereRadiusWorld:20,bellRadiusWorld:32,axisDistanceWorld:radial,headSphereTangent:true,
   normalVelocityWorldPerSecond:0,impulseOrSoundVerified:false},handRefs,fullPlayerCheekGapWorld:outside,
 commandSpeeds:{playerPreparationMaxWorldPerSecond:55*S*1.5/2.4,npcPreparationMaxWorldPerSecond:13*S*1.5/1.2},
 physicsVerified:false,productionApproved:false,userReview:'pending',artReview:'pending'};
console.log(JSON.stringify(output,null,2));
if(process.argv[2])fs.writeFileSync(root+process.argv[2],JSON.stringify(output,null,2)+'\n',{flag:'wx'});
