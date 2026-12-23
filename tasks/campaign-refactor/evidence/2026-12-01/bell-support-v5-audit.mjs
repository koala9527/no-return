// Bounded evidence only; no writes, runtime integration or full animation.
import fs from 'node:fs';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {compileBellSlot,inspectBellSlotSweep,sampleBellSlot} from '../../../../tools/lib/bell-slot-study.mjs';
import {compileBellHeldGeometry,sampleBellHeldGeometry} from '../../../../tools/lib/bell-held-geometry.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const read=p=>JSON.parse(fs.readFileSync(root+p)),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(root+p)).digest('hex');
const D=read(base+'bell-support-v5-proposal.json'),V=read(base+'bell-held-strike-v4.json'),B=read(base+'bell-mechanism-v2.json'),old=read(base+'bell-slot-v3.json'),slot=read(base+'bell-slot-v5.json'),S=D.coordinates.worldPerImage;
const bindings=D.sources.map(s=>({...s,actual:hash(s.path),matches:hash(s.path)===s.sha256}));
if(bindings.some(s=>!s.matches))throw Error('Source changed; refuse stale result');
const overlap=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-8&&a.max[i]>b.min[i]+1e-8);
const box=(id,r,z)=>({id,min:[r[0],r[1],z[0]],max:[r[0]+r[2],r[1]+r[3],z[1]]});
const gap=(a,b)=>Math.hypot(...a.min.map((v,i)=>Math.max(0,v-b.max[i],b.min[i]-a.max[i])*(i<2?S:1)));
const h=22/S,t=.5,anchor=slot.playerAnchor;
const domain=box('full44-anchor-domain',[anchor[0]-h-t,anchor[1]-h-t,2*(h+t),2*(h+t)],[240,328]);
const corridor=box('full44-approach-domain',[949-h-t,596.5-h-t,959.5-949+2*(h+t),2*(h+t)],[240,328]);
const G=compileBellHeldGeometry(V,B),F=sampleBellHeldGeometry(G,'core',13300,{playerRoot:anchor,playerLayerId:'half'});
const obstacles=[...F.staticComponents,...F.fixedComponents,...F.handles,...F.components].map(p=>({id:p.id,...p.bounds}));
const plate=box('lowplate',slot.beam.bounds,[244,248]),cheek=box('slot-cheek',slot.receiver.outerBounds,slot.receiver.zWorld),npc={id:'npc-reference-full40',...F.bodies[0].bounds};
obstacles.push(plate,cheek,npc);
const c=compileBellSlot(slot),retained={id:'retained-shaft',...sampleBellSlot(c,c.durationMs).bounds};
const immutable=['beam','receiver','bore','sheath','keys','npcAnchor','worldPerImage'];
const invariants=immutable.map(k=>({key:k,unchanged:JSON.stringify(slot[k])===JSON.stringify(old[k])}));
const checks=[],check=(id,pass,detail)=>checks.push({id,pass,detail});
check('slot-v5-exact-hash',hash(base+'bell-slot-v5.json')==='6a0da8e14ebac1e59b855d7242708fd74aa2bf7ffc457eaf63603ee5b9952237');
check('frozen-slot-material-and-path',invariants.every(x=>x.unchanged),invariants);
check('anchor-and-tolerance',JSON.stringify(anchor)==='[959.5,596.5]'&&slot.anchorToleranceImage===.5);
for(const b of [domain,corridor])check(b.id+'-all-fixed-parked-solids',![...obstacles,retained].some(o=>overlap(b,o)),{bounds:b,conflicts:[...obstacles,retained].filter(o=>overlap(b,o)).map(o=>o.id)});
const deck=B.baseline.unit.layers.find(l=>l.id==='half').floors.find(f=>f.id==='bell-half-deck').bounds;
check('corridor-complete44-floor',corridor.min[0]>=deck[0]&&corridor.min[1]>=deck[1]&&corridor.max[0]<=deck[0]+deck[2]&&corridor.max[1]<=deck[1]+deck[3]);
const toolExternal=[...obstacles.filter(o=>!['lowplate','slot-cheek'].includes(o.id)),domain];
const sweep=inspectBellSlotSweep(c,0,c.durationMs,toolExternal);
check('rigid-tool-forward-sweep',!sweep.conflict,sweep);
// Every pre-release cancellation reverses a subset of the exact same monotone
// segments: its swept set is a subset of the certified forward set. No clock
// mutation or alternate tool interpolation is invented here.
check('all-pre-release-prefix-cancel-geometric-sweep',!sweep.conflict,{domain:'all cancel times0<=t<900',proof:'Reverse same time-parameterized rigid trajectory over[0,t]; identical spatial swept set, contained in full forward sweep.',doesNotProve:'input cancellation state machine or hand release; retained after900 is not cancelled by this rule'});
const margins={cheekWorld:(cheek.min[0]-domain.max[0])*S,plateWorld:(plate.min[0]-domain.max[0])*S,retainedWorld:(domain.min[1]-retained.max[1])*S,cradleWorld:(domain.min[1]-589)*S};
const half=B.baseline.unit.layers.find(l=>l.id==='half'),floorBox=box('deck',deck,[240,248]);
const foot=(p)=>box('foot',[p[0]-4/S,p[1]-6/S,8/S,12/S],[p[2],p[2]+3]);
const contains=(a,b)=>a.min[0]<=b.min[0]&&a.min[1]<=b.min[1]&&a.max[0]>=b.max[0]&&a.max[1]>=b.max[1];
const stations=[];
for(const route of ['down','up'])for(const [i,s]of D.npc.supportStations[route].entries())for(const sign of [-1,1]){
  const p=[s[0]+sign*5/S,s[1],s[2]],f=foot(p),support=s[2]===248?plate:floorBox;
  stations.push({route,station:i,foot:sign<0?'left':'right',centerImageWorldZ:p,fullSoleSupported:contains(support,f),supportId:support.id});
}
const supportTimeline={};
for(const route of ['down','up']){
  let clock=0;const rows=[],ss=D.npc.supportStations[route];
  const feetAt=s=>[-1,1].map(sign=>[s[0]+sign*5/S,s[1],s[2]]);
  let feet=feetAt(ss[0]),rootPos=[...ss[0]],hipZ=ss[0][2]+38;
  const emit=(id,duration,rootTo,feetTo,hipTo,support)=>{rows.push({id,tMs:[clock,clock+duration],rootFrom:rootPos,rootTo,hipZFrom:hipZ,hipZTo:hipTo,feetFrom:feet,feetTo,support,interpolation:'per-scalar smoothstep; stance foot immutable'});clock+=duration;rootPos=rootTo;feet=feetTo;hipZ=hipTo;};
  for(let i=1;i<ss.length;i++){
    const dest=feetAt(ss[i]);
    emit('shift-to-right-'+i,200,[feet[1][0],feet[1][1],feet[1][2]],feet,feet[1][2]+38,['left','right']);
    for(const side of [0,1]){
      const swing=side,stance=1-side,clearZ=Math.max(feet[swing][2],dest[swing][2])+6;
      let next=structuredClone(feet);next[swing][2]=clearZ;emit('lift-'+side+'-'+i,140,rootPos,next,hipZ,[stance===0?'left':'right']);
      next=structuredClone(feet);next[swing]=[dest[swing][0],dest[swing][1],clearZ];emit('swing-'+side+'-'+i,280,rootPos,next,hipZ,[stance===0?'left':'right']);
      next=structuredClone(feet);next[swing]=dest[swing];emit('land-'+side+'-'+i,180,rootPos,next,hipZ,[stance===0?'left':'right']);
      if(side===0)emit('transfer-to-left-'+i,300,[feet[0][0],feet[0][1],feet[0][2]],feet,feet[0][2]+38,['left','right']);
    }
    emit('recenter-'+i,200,ss[i],feet,ss[i][2]+38,['left','right']);
  }
  supportTimeline[route]={durationMs:clock,phases:rows};
}
// Full sole support at stations, continuous swing clearance by separation in Z
// or complete sole's side of board edge. This intentionally is not a knee/skin simulation.
const swingIssues=[],movementIssues=[];
for(const [route,timeline]of Object.entries(supportTimeline))for(const p of timeline.phases){
  for(let j=0;j<2;j++){
    const a=foot(p.feetFrom[j]),b=foot(p.feetTo[j]),swept={min:a.min.map((v,i)=>Math.min(v,b.min[i])),max:a.max.map((v,i)=>Math.max(v,b.max[i]))};
    if(overlap(swept,plate))swingIssues.push({route,id:p.id,foot:j,conflict:'plate',swept});
    for(const o of obstacles.filter(o=>!['lowplate','npc-reference-full40'].includes(o.id)))if(overlap(swept,o))swingIssues.push({route,id:p.id,foot:j,conflict:o.id});
  }
  const a=p.rootFrom,b=p.rootTo,move=box('full40',[Math.min(a[0],b[0])-20/S,Math.min(a[1],b[1])-20/S,Math.abs(a[0]-b[0])+40/S,Math.abs(a[1]-b[1])+40/S],[240,336]);
  // Lowplate is a support surface for NPC, not a removable wall. Actual sole
  // sweeps are checked above; the full40 planar reservation remains intact.
  if(!contains(floorBox,move))movementIssues.push({route,id:p.id,conflict:'outside-deck'});
  for(const o of obstacles.filter(o=>!['lowplate','npc-reference-full40'].includes(o.id)))if(overlap(move,o))movementIssues.push({route,id:p.id,conflict:o.id});
}
check('npc-station-soles-supported',stations.every(s=>s.fullSoleSupported),stations);
check('npc-swing-foot-solid-clearance',swingIssues.length===0,swingIssues);
check('npc-full40-reservation-external-solids',movementIssues.length===0,movementIssues);
const send=D.npc.sendStance;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const cornerPoints=[send.leftFootImageWorldZ,send.rightFootImageWorldZ].flatMap(p=>[-4,4].flatMap(dx=>[-6,6].map(dy=>[(p[0]-975)*S+dx,(p[1]-586.2)*S+dy]))).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
const lower=[],upper=[];
for(const p of cornerPoints){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
for(const p of [...cornerPoints].reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
const supportHull=lower.slice(0,-1).concat(upper.slice(0,-1));
const endpoints=[584.4,588].map(y=>{const q=[0,(y-586.2)*S];return{rootImage:[975,y],signedMinEdgeDistanceWorld:Math.min(...supportHull.map((a,i)=>{const b=supportHull[(i+1)%supportHull.length];return cross(a,b,q)/Math.hypot(b[0]-a[0],b[1]-a[1]);}))};});
const sendSupport={hypothesis:'COM projection=rootXY, unloaded quasistatic proxy only',soleCornersLocalWorld:cornerPoints,supportHullLocalWorld:supportHull,localOriginImage:[975,586.2],endpoints,minimumMarginWorld:Math.min(...endpoints.map(p=>p.signedMinEdgeDistanceWorld)),continuousProof:'Convex hull and linear root segment: both endpoints inside imply entire segment inside; impact timing only reparameterizes the same segment.',notForceOrBalanceProof:true};
check('finite-sole-convex-hull-send-proxy',sendSupport.minimumMarginWorld>0,sendSupport);
const correction={supersededFile:base+'bell-support-v5-result.json',supersededClaim:'2.819139world outside support hull',cause:'Incorrectly used midpoint of foot centers for the support-hull cross section; omitted finite sole widths. Replaced with monotone-chain convex hull of all8 sole corners.',geometryChanged:false,redRetracted:true};
let legMax=0;const legViolations=[];
for(const [route,timeline]of Object.entries(supportTimeline))for(const p of timeline.phases)for(const end of ['From','To'])for(let j=0;j<2;j++){
 const r=p['root'+end],f=p['feet'+end][j],h=p['hipZ'+end],distance=Math.hypot((f[0]-r[0])*S-(j===0?-4:4),(f[1]-r[1])*S,f[2]+3-h);legMax=Math.max(legMax,distance);if(distance>=48)legViolations.push({route,phase:p.id,end,side:j,distance});
}
check('leg-length-upper-bound-only',legViolations.length===0,{maximumWorld:legMax,violations:legViolations,method:'Within each phase hip and ankle use same smoothstep, delta is affine; convex norm maximum at endpoints. This proves length upper bound only; no knee-volume or support-force PASS.'});
const legLimits={sizes:D.npc.leg,notChecked:['continuous knee IK volume vs lowplate and mechanisms','actual pelvis/torso collision and load','single support stability/COM under mallet load','source17/15 versus24/24 ARMS','sit-to-stand and seated lap'],wholeGaitVerdict:'PENDING; foot support/clearance recipe is not completed skeletal animation'};
const result={status:'SLOT_V5_SCOPED_GEOMETRY_CONFIRMED_NPC_BOUNDED_PROPOSAL_PENDING',recordedAt:new Date().toISOString(),proposalSha256:hash(base+'bell-support-v5-proposal.json'),auditSha256:hash(base+'bell-support-v5-audit.mjs'),bindings,checks,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,slot:{domain,corridor,margins,unchanged:invariants,sweep,cancelRule:'all pre-release prefix geometric retraces; no runtime claim',notTransferredToHeldV4OrPost:true},npc:{stations,supportTimeline,swingIssues,movementIssues,sendSupport,correction,legLimits,footDimensions:D.npc.foot,newDesignNotMeasured:true},narrativeRed:{id:'cradle-release-is-not-direct-lap-sweep',v4PreKeys:V.clips.pre.keyframes,handPhases:V.clips.pre.handPhases,required:D.narrative.required,actual:D.narrative.v4Conflict,notResolved:true},retainedPriorRed:['player963596 lowplate corner intersection7.301435^2*4','floor240 return enters248 board','pillar17/15 versus24/24 arm continuity'],approvals:{human:'pending',art:'pending',production:false},limits:['No full animation or new mechanism implemented.','Standing support recipe does not supply narrative seated pose.','Slot new anchor clearance does not prove hand reach, crouch, grip or retainer force.']};
console.log(JSON.stringify(result,null,2));
process.exitCode=checks.every(c=>c.pass)?0:2;
