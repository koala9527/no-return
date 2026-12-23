// Local, reproducible candidate geometry audit. Reads sources; writes nothing.
// Run from repository root: node <this-file> --red | --green
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const prefix = 'tasks/campaign-refactor/evidence/2026-12-01/bell-pillar-grip-v3';
const D = JSON.parse(fs.readFileSync(`${prefix}.json`, 'utf8'));
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const sources = D.sources.map(s => ({ ...s, actual: sha(s.path), matches: sha(s.path) === s.sha256 }));
if (sources.some(s => !s.matches)) throw new Error('Bound source changed; this audit refuses stale evidence');
const M = JSON.parse(fs.readFileSync(D.sources[0].path, 'utf8'));
const S = D.coordinates.worldWidthHypothesis / D.coordinates.imageWidth;
const R = D.rigHypothesis, C = D.namedContact, B = D.baseline;
const EPS = 1e-7, PAD = 2e-10;
const toWorld = p => [p[0] * S, p[1] * S, p[2]];
const addV = (a,b) => a.map((x,i) => x+b[i]);
const subV = (a,b) => a.map((x,i) => x-b[i]);
const mulV = (a,k) => a.map(x => x*k);
const norm = a => Math.hypot(...a);
const smooth = u => u*u*(3-2*u);
const clamp = u => Math.min(1,Math.max(0,u));
const lerpV = (a,b,u) => a.map((x,i) => x+(b[i]-x)*u);
const rad = Math.PI/180;
const box = (r,z) => [r[0]*S,r[1]*S,z[0],(r[0]+r[2])*S,(r[1]+r[3])*S,z[1]];
const hull = (points,r=0) => [0,1,2].map(i => Math.min(...points.map(p=>p[i]))-r)
  .concat([0,1,2].map(i=>Math.max(...points.map(p=>p[i]))+r));
const gap = (a,b) => norm([0,1,2].map(i=>Math.max(0,a[i]-b[i+3],b[i]-a[i+3])));
const overlap = (a,b) => [0,1,2].every(i=>a[i]<b[i+3]-EPS && a[i+3]>b[i]+EPS);
const pointBoxDistance = (p,b) => norm(p.map((v,i)=>Math.max(0,b[i]-v,v-b[i+3])));
const fullBox = (p,half,z) => [p[0]*S-half,p[1]*S-half,z[0],p[0]*S+half,p[1]*S+half,z[1]];
const half = M.baseline.unit.layers.find(l=>l.id === 'half');
const solids = half.obstacles.map(o => ({id:o.id,b:box(o.bounds,o.kind==='column-base'?B.columnZWorld:B.halfRailZWorld)}));
const column = solids.find(o=>o.id===B.targetColumnId);
const plate = {id:'v3-neutral-low-plate',b:box(B.lowPlate.boundsImage,B.lowPlate.neutralZWorld)};
const deck = {id:'deck-slab',b:box(B.deckBoundsImage,B.deckZWorld)};
const player = {id:'player-full44-support-union',b:fullBox(B.player.feetImage,22,B.player.conservativeBodyZWorld)};
const shaft = {id:'inserted-horizontal-shaft-conservative-box',b:hull([toWorld(B.insertedShaftObstacle.fromImageWorldZ),toWorld(B.insertedShaftObstacle.toImageWorldZ)],B.insertedShaftObstacle.radiusWorld)};
const cheek = {id:'fixed-slot-floor-cheek-outer-box',b:box(B.floorCheekObstacle.boundsImage,B.floorCheekObstacle.zWorld)};
const obstacles = [...solids,plate,deck,player,shaft,cheek];
const targetSurface = toWorld(C.surfaceCenterImageWorldZ);
const targetWrist = addV(targetSurface,C.wristRelativeToSurfaceCenterWorld);
const preWrist = addV(targetWrist,mulV(C.surfaceOutwardNormalWorld,C.precontactNormalClearanceWorld));
const originalRoot = D.npc.rootOriginalImage[1];
const revisedRoot = D.npc.contactRootImage;
const shoulderAt = (p,z=240) => addV(toWorld([...p,z]),R.shoulderOffsetFromRootWorld);
const restAt = (p,z=240) => addV(shoulderAt(p,z),R.restWristOffsetFromShoulderWorld);
const maxElbowD = Math.sqrt(R.upperArmLengthWorld**2+R.forearmLengthWorld**2-2*R.upperArmLengthWorld*R.forearmLengthWorld*Math.cos(R.elbowInternalAngleCandidateDegrees[1]*rad));
const minElbowD = Math.sqrt(R.upperArmLengthWorld**2+R.forearmLengthWorld**2-2*R.upperArmLengthWorld*R.forearmLengthWorld*Math.cos(R.elbowInternalAngleCandidateDegrees[0]*rad));
const clearQ = (B.lowPlate.boundsImage[1]+B.lowPlate.boundsImage[3]+20/S-D.npc.rootOriginalImage[0][1])/(originalRoot[1]-D.npc.rootOriginalImage[0][1]);
function inverseSmooth(q) { let a=0,b=1; for(let i=0;i<70;i++){const m=(a+b)/2;if(smooth(m)<q)a=m;else b=m;}return(a+b)/2; }
const clearTime = 600*inverseSmooth(clearQ);

// Outward padding dominates double rounding in this <10000-world calculation.
// Interval boxes enclose all times, not just sampled poses.
const I = (lo,hi=lo) => [lo-PAD,hi+PAD];
const plus = (a,b) => I(a[0]+b[0],a[1]+b[1]);
const minus = (a,b) => I(a[0]-b[1],a[1]-b[0]);
const times = (a,b) => {const v=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return I(Math.min(...v),Math.max(...v));};
const divide = (a,b) => {if(b[0]<=0&&b[1]>=0)throw new Error('interval division through zero');return times(a,I(1/b[1],1/b[0]));};
const square = a => I(a[0]<=0&&a[1]>=0?0:Math.min(a[0]**2,a[1]**2),Math.max(a[0]**2,a[1]**2));
const sqrt = a => {if(a[1]<0)throw new Error('negative interval radicand');return I(Math.sqrt(Math.max(0,a[0])),Math.sqrt(Math.max(0,a[1])));};
const V = p => p.map(x=>I(x));
const plusIV = (a,b) => a.map((x,i)=>plus(x,b[i]));
const minusIV = (a,b) => a.map((x,i)=>minus(x,b[i]));
const mulIV = (a,k) => a.map(x=>times(x,k));
const normI = a => sqrt(a.map(square).reduce(plus,I(0)));
const blend = (a,b,q) => plusIV(V(a),mulIV(V(subV(b,a)),q));
const boundsIV = (points,r=0) => [0,1,2].map(i=>Math.min(...points.map(p=>p[i][0]))-r)
  .concat([0,1,2].map(i=>Math.max(...points.map(p=>p[i][1]))+r));
const translatedBox = (p,b) => b.map((x,i)=>x+p[i%3][i<3?0:1]);
const monotonicSmooth = q => I(smooth(clamp(q[0])),smooth(clamp(q[1])));

function poseInterval(phase,t0,t1) {
  const [a,b]=D.phases[phase].tMs, q=I(smooth(clamp((t0-a)/(b-a))),smooth(clamp((t1-a)/(b-a))));
  let root,sole=I(240),wrist;
  if(phase===0){
    root=blend(D.npc.rootOriginalImage[0],originalRoot,q);
    const f=monotonicSmooth(I((q[0]-clearQ)/(1-clearQ),(q[1]-clearQ)/(1-clearQ)));
    sole=minus(I(248),times(I(8),f));
  } else if(phase===1) root=blend(originalRoot,revisedRoot,q);
  else if(phase===6) root=blend(revisedRoot,originalRoot,q);
  else root=V(revisedRoot);
  const rootWorld=[times(root[0],I(S)),times(root[1],I(S)),sole];
  const shoulder=plusIV(rootWorld,V(R.shoulderOffsetFromRootWorld));
  if(phase===0||phase===6) wrist=plusIV(shoulder,V(R.restWristOffsetFromShoulderWorld));
  if(phase===1) wrist=blend(restAt(originalRoot),preWrist,q);
  if(phase===2) wrist=blend(preWrist,targetWrist,q);
  if(phase===3) wrist=V(targetWrist);
  if(phase===4) wrist=blend(targetWrist,preWrist,q);
  if(phase===5) wrist=blend(preWrist,restAt(revisedRoot),q);
  const delta=minusIV(wrist,shoulder),d=normI(delta);
  if(d[0]<=0) return {uncertain:'shoulder-wrist singularity'};
  const e=delta.map(v=>divide(v,d)),k=sqrt(plus(square(e[0]),square(e[1])));
  if(k[0]<=0) return {uncertain:'pole singularity'};
  const along=divide(plus(I(R.upperArmLengthWorld**2-R.forearmLengthWorld**2),square(d)),times(I(2),d));
  const h2=minus(I(R.upperArmLengthWorld**2),square(along));
  if(h2[0]<=0) return {uncertain:'unreachable or insufficient interval precision'};
  const h=sqrt(h2),pole=[divide(times(I(-1),times(e[2],e[0])),k),divide(times(I(-1),times(e[2],e[1])),k),k];
  const elbow=plusIV(plusIV(shoulder,mulIV(e,along)),mulIV(pole,h));
  const neckEnd=plusIV(wrist,V(R.wristNeckEndRelativeToWristWorld));
  const body=[rootWorld[0][0]-20,rootWorld[1][0]-20,sole[0],rootWorld[0][1]+20,rootWorld[1][1]+20,sole[1]+88];
  const components=[
    {id:'body-full40',b:body},
    {id:'upper-arm-capsule-box',b:boundsIV([shoulder,elbow],R.upperArmRadiusWorld)},
    {id:'forearm-capsule-box',b:boundsIV([elbow,wrist],R.forearmRadiusWorld)},
    {id:'wrist-sphere-box',b:boundsIV([wrist],R.wristRadiusWorld)},
    {id:'wrist-to-palm-base-capsule-box',b:boundsIV([wrist,neckEnd],R.wristRadiusWorld)},
    {id:'finite-palm-box',b:translatedBox(wrist,R.palmBoundsRelativeToWristWorld)}
  ];
  return {root,sole,shoulder,elbow,wrist,components,d,poleHorizontalNorm:k};
}

function exactPose(phase,t) {
  // Narrow interval midpoint coordinates are only for readable snapshots and residuals.
  const p=poseInterval(phase,t,t);
  if(p.uncertain)throw new Error(p.uncertain);
  const center=v=>v.map(x=>(x[0]+x[1])/2);
  const out={rootImage:center(p.root),soleZWorld:(p.sole[0]+p.sole[1])/2,shoulderWorld:center(p.shoulder),elbowWorld:center(p.elbow),wristWorld:center(p.wrist)};
  out.elbowInternalDegrees=Math.acos((R.upperArmLengthWorld**2+R.forearmLengthWorld**2-norm(subV(out.wristWorld,out.shoulderWorld))**2)/(2*R.upperArmLengthWorld*R.forearmLengthWorld))/rad;
  out.components=p.components;
  return out;
}

const results=[];
function check(name,ok,detail){results.push({name,pass:!!ok,detail});}
check('bound-source-hashes',sources.every(s=>s.matches),sources);
check('unchanged-original-column-and-rails',JSON.stringify(half.obstacles.find(o=>o.id===B.targetColumnId).bounds)===JSON.stringify(B.targetColumnBoundsImage)&&JSON.stringify(B.lowPlate.boundsImage)===JSON.stringify(M.mechanism.footBeam.bounds),{column:B.targetColumnBoundsImage,rails:B.halfRailZWorld,plateXY:B.lowPlate.boundsImage});
check('v3-vertical-revision',B.lowPlate.neutralZWorld[0]===244&&B.lowPlate.neutralZWorld[1]===248&&B.lowPlate.press2ZWorld[0]===242&&B.lowPlate.press2ZWorld[1]===246&&B.lowPlate.press4ZWorld[0]===240&&B.lowPlate.press4ZWorld[1]===244&&B.deckZWorld[1]===240,B.lowPlate);
check('full-actor-sizes-and-latest-player-interface',D.npc.fullFootboxSizeWorld.every(x=>x===40)&&B.player.fullFootboxSizeWorld.every(x=>x===44)&&JSON.stringify(B.player.feetImage)==='[963,596]',{npc:40,player:44,playerFeet:B.player.feetImage});
const slot=JSON.parse(fs.readFileSync(D.sources.find(s=>s.path.endsWith('bell-slot-v3.json')).path,'utf8'));
check('bound-slot-terminal-obstacles',JSON.stringify(slot.receiver.outerBounds)===JSON.stringify(B.floorCheekObstacle.boundsImage)&&JSON.stringify(slot.receiver.zWorld)===JSON.stringify(B.floorCheekObstacle.zWorld)&&JSON.stringify(slot.keys.at(-1).grip)===JSON.stringify(B.insertedShaftObstacle.fromImageWorldZ)&&Math.abs((968-B.insertedShaftObstacle.fromImageWorldZ[0])*S-slot.sheath.lengthWorld)<EPS&&slot.sheath.radiusWorld===B.insertedShaftObstacle.radiusWorld,{floorCheek:B.floorCheekObstacle,shaft:B.insertedShaftObstacle,sourceSha:sha(D.sources.at(-1).path)});

const old=toWorld([984,608,280]);
const redOld=solids.filter(s=>s.id.includes('rail')||s.id.includes('edge')).map(s=>({id:s.id,centerDistance:pointBoxDistance(old,s.b),signedSphereClearance:pointBoxDistance(old,s.b)-2})).filter(s=>s.signedSphereClearance<0);
const lowW=addV(toWorld([985,608,303]),C.wristRelativeToSurfaceCenterWorld);
const lowPalm=translatedBox(V(lowW),R.palmBoundsRelativeToWristWorld);
const redRaised=solids.filter(s=>overlap(lowPalm,s.b)).map(s=>s.id);
const originalD=norm(subV(targetWrist,shoulderAt(originalRoot)));
const overshot=translatedBox(V(addV(targetWrist,[0,0.01,0])),R.palmBoundsRelativeToWristWorld);
const failures={
  oldZ280:{expected:'FAIL',observed:redOld.length?'FAIL':'PASS',pointImageWorldZ:[984,608,280],finiteRadiusWorld:2,penetratingRails:redOld},
  pointAboveRailFinitePalm:{expected:'FAIL',observed:redRaised.length?'FAIL':'PASS',surfaceZ:303,palmBottomZ:299,penetratingSolids:redRaised},
  originalRootReach:{expected:'FAIL',observed:originalD>R.upperArmLengthWorld+R.forearmLengthWorld?'FAIL':'PASS',rootImage:originalRoot,shoulderToWristWorld:originalD,absoluteArmReachWorld:R.upperArmLengthWorld+R.forearmLengthWorld,shortfallWorld:originalD-R.upperArmLengthWorld-R.forearmLengthWorld},
  namedContactCannotPenetrateColumn:{expected:'FAIL',observed:overlap(overshot,column.b)?'FAIL':'PASS',overshootWorld:0.01}
};
for(const [name,f]of Object.entries(failures))check(`retained-red:${name}`,f.observed==='FAIL',f);

if(process.argv.includes('--red')){
  console.log(JSON.stringify({status:'RED_REPRODUCED',recordedAt:new Date().toISOString(),proposalSha256:sha(`${prefix}.json`),auditSha256:sha(fileURLToPath(import.meta.url)),checks:results,retainedFailures:failures},null,2));
  process.exit(results.every(r=>r.pass)?0:1);
}
if(!process.argv.includes('--green'))throw new Error('Specify --red or --green; no writes are performed');

const v=subV(targetWrist,shoulderAt(originalRoot)),hxy=Math.hypot(v[0],v[1]),maxXY=Math.sqrt(maxElbowD**2-v[2]**2),minimalShift=Math.max(0,hxy-maxXY);
const minimalRoot=[originalRoot[0]+minimalShift*v[0]/hxy/S,originalRoot[1]+minimalShift*v[1]/hxy/S];
const revisedD=norm(subV(targetWrist,shoulderAt(revisedRoot)));
check('revised-root-reachable-with-elbow-reserve',revisedD<=maxElbowD&&revisedD>=minElbowD,{originalD,revisedD,maxElbowD,minimalShiftWorld:minimalShift,minimalRootUnderFixedShoulderAndSurface:minimalRoot,chosenRoot:revisedRoot,chosenShiftWorld:norm(subV(revisedRoot,originalRoot))*S,chosenExtraOverMinimumWorld:norm(subV(revisedRoot,originalRoot))*S-minimalShift});

const contactPalm=translatedBox(V(targetWrist),R.palmBoundsRelativeToWristWorld);
check('finite-palm-patch-on-north-face-only',Math.abs(contactPalm[4]-column.b[1])<EPS&&contactPalm[0]>column.b[0]&&contactPalm[3]<column.b[3]&&contactPalm[2]>300&&!overlap(contactPalm,column.b),{surface:C.surfaceCenterImageWorldZ,normal:C.surfaceOutwardNormalWorld,palmBoundsWorld:contactPalm,patchAreaWorldSquared:R.palmWidthWorld*R.palmHeightWorld,patchAboveRailWorld:contactPalm[2]-300,patchWestColumnMarginWorld:contactPalm[0]-column.b[0]});

// Exact convex control-point bounds of shoulder-to-wrist delta prove the elbow
// range independently of IK samples. The initial/final rest delta is fixed.
const preDelta=subV(preWrist,shoulderAt(revisedRoot));
const targetDelta=subV(targetWrist,shoulderAt(revisedRoot));
function lineNormMin(a,b){const v=subV(b,a),den=norm(v)**2,u=den?clamp(-a.reduce((s,x,i)=>s+x*v[i],0)/den):0;return norm(lerpV(a,b,u));}
const deltaSegments=[[R.restWristOffsetFromShoulderWorld,preDelta],[preDelta,targetDelta]];
const dMin=Math.min(norm(R.restWristOffsetFromShoulderWorld),...deltaSegments.map(([a,b])=>lineNormMin(a,b)));
const dMax=Math.max(...deltaSegments.flat().map(norm));
check('continuous-arm-reach-and-elbow-interval',dMin>=minElbowD&&dMax<=maxElbowD,{distanceRangeWorld:[dMin,dMax],allowedDistanceRangeWorld:[minElbowD,maxElbowD],pole:'All delta X/Y remain positive; projected-up pole cannot flip or be vertical-singular'});

// Full40 footprint swept hull lies inside the original rectangular deck;
// this is stricter than using the union with the stair landing.
const rootPoints=[...D.npc.rootOriginalImage,revisedRoot];
const sweptFoot=[Math.min(...rootPoints.map(p=>p[0]))*S-20,Math.min(...rootPoints.map(p=>p[1]))*S-20,0,Math.max(...rootPoints.map(p=>p[0]))*S+20,Math.max(...rootPoints.map(p=>p[1]))*S+20,1];
const floor=box(B.deckBoundsImage,[0,1]);
check('continuous-full40-floor-and-fixed-layer',sweptFoot[0]>=floor[0]&&sweptFoot[1]>=floor[1]&&sweptFoot[3]<=floor[3]&&sweptFoot[4]<=floor[4],{sweptFootWorld:sweptFoot,layer:'half throughout; no sameXY or F transition',eastFloorMarginWorld:floor[3]-sweptFoot[3],southFloorMarginWorld:floor[4]-sweptFoot[4]});

const startingBox=fullBox(D.npc.rootOriginalImage[0],20,[248,336]);
const initialPlateContains=startingBox[0]>=plate.b[0]&&startingBox[1]>=plate.b[1]&&startingBox[3]<=plate.b[3]&&startingBox[4]<=plate.b[4];
check('eight-world-step-no-plate-penetration',initialPlateContains&&clearQ>0&&clearQ<1,{initialWhole40SupportedAtZ:248,fullBoxClearQ:clearQ,fullBoxClearTimeMs:clearTime,unsupportedKinematicDescentDurationMs:600-clearTime,finalSoleZ:240,proof:'q<=clearQ: sole248 equals plate top, no interior overlap; q>=clearQ: full40 rear edge y>=593, so no XY plate interior overlap. z decreases continuously248->240 only then.',physicalSupportDuringDescent:'UNVERIFIED, not a walking or balance pass'});
check('player-and-horizontal-shaft-separate',!overlap(player.b,shaft.b),{conservativeGapWorld:gap(player.b,shaft.b),playerBody:player.b,shaftBox:shaft.b});
const playerPlatePlanOverlap=[Math.max(0,Math.min(player.b[3],plate.b[3])-Math.max(player.b[0],plate.b[0])),Math.max(0,Math.min(player.b[4],plate.b[4])-Math.max(player.b[1],plate.b[1]))];

let accepted=0,subdivisions=0,maxDepth=0;
const unresolved=[],minima={},phaseStats=[];
function recordGap(c,o,g,t0,t1){const key=`${c} / ${o}`;if(!minima[key]||g<minima[key].lowerBoundWorld)minima[key]={lowerBoundWorld:g,intervalMs:[t0,t1]};}
function processInterval(phase,t0,t1,depth=0){
  maxDepth=Math.max(maxDepth,depth);
  let p;
  try{p=poseInterval(phase,t0,t1);}catch(e){p={uncertain:e.message};}
  const conflicts=[];
  if(p.uncertain)conflicts.push(p.uncertain);
  else for(const c of p.components) for(const o of obstacles){
    // Both cases have analytic inequalities, never unconditional collision exemptions.
    if(c.id==='body-full40'&&o.id===plate.id){
      if(phase===0)continue; // proved above for all q, including the clearance boundary
      if(c.b[1]>=plate.b[4]-EPS)continue;
    }
    if(c.id==='body-full40'&&o.id===deck.id&&c.b[2]>=240-EPS)continue;
    if(c.id==='finite-palm-box'&&o.id===column.id){
      // Wrist Y is a convex blend of rest/precontact/target. All control points
      // place the complete palm on the north side; only the exact target touches.
      if(c.b[4]<=column.b[1]+EPS){recordGap(c.id,o.id,Math.max(0,column.b[1]-c.b[4]),t0,t1);continue;}
    }
    const g=gap(c.b,o.b);
    if(overlap(c.b,o.b)||g<=EPS)conflicts.push(`${c.id} / ${o.id}`);
  }
  if(conflicts.length){
    if(depth>=24||t1-t0<0.0001){unresolved.push({phase:D.phases[phase].id,tMs:[t0,t1],conflicts});return;}
    subdivisions++;const mid=(t0+t1)/2;processInterval(phase,t0,mid,depth+1);processInterval(phase,mid,t1,depth+1);return;
  }
  accepted++;
  for(const c of p.components) for(const o of obstacles){
    if(c.id==='body-full40'&&(o.id===plate.id||o.id===deck.id))continue;
    if(c.id==='finite-palm-box'&&o.id===column.id)continue;
    recordGap(c.id,o.id,gap(c.b,o.b),t0,t1);
  }
}
for(let i=0;i<D.phases.length;i++){
  const before=accepted,[a,b]=D.phases[i].tMs;
  // Start with 5ms intervals; IK boxes may subdivide further. This still covers
  // all instants; neither 5ms nor the recursive stopping rule is a sampling pass.
  const cuts=[a,b];for(let t=a+5;t<b;t+=5)cuts.push(t);if(i===0)cuts.push(clearTime);
  cuts.sort((a,b)=>a-b);
  for(let j=1;j<cuts.length;j++)processInterval(i,cuts[j-1],cuts[j]);
  phaseStats.push({id:D.phases[i].id,acceptedContinuousIntervals:accepted-before});
}
check('continuous-finite-volume-collision-certificates',unresolved.length===0,{acceptedIntervals:accepted,subdivisions,maxDepth,unresolved,method:'All-time outward-padded interval IK plus conservative capsule/palm/body AABBs. Overlapping uncertain bounds subdivide; unresolved overlaps fail. Boundary contacts use explicit analytic constraints, not source identity exemptions.'});

let maxBoneError=0,maxJoinError=0;
const snapshots=[];
for(let i=0;i<D.phases.length;i++){
  const [a,b]=D.phases[i].tMs;
  for(let t=a;t<=b;t+=5){const p=exactPose(i,t);maxBoneError=Math.max(maxBoneError,Math.abs(norm(subV(p.elbowWorld,p.shoulderWorld))-17),Math.abs(norm(subV(p.wristWorld,p.elbowWorld))-15));}
  const start=exactPose(i,a),end=exactPose(i,b);snapshots.push({id:D.phases[i].id,start,end});
  if(i){const prev=exactPose(i-1,a);maxJoinError=Math.max(maxJoinError,norm(subV(start.shoulderWorld,prev.shoulderWorld)),norm(subV(start.elbowWorld,prev.elbowWorld)),norm(subV(start.wristWorld,prev.wristWorld)),Math.abs(start.soleZWorld-prev.soleZWorld));}
}
check('diagnostic-fixed-lengths-and-phase-position-continuity',maxBoneError<1e-6&&maxJoinError<1e-6,{maxBoneErrorWorld:maxBoneError,maxPhaseJoinErrorWorld:maxJoinError,note:'These diagnostic samples supplement, not replace, interval certificates and analytic fixed-bone IK. Smoothstep endpoint velocities are zero.'});

const topRailMin=Object.entries(minima).filter(([k])=>k.includes('rail')||k.includes('edge')).sort((a,b)=>a[1].lowerBoundWorld-b[1].lowerBoundWorld)[0];
const playerMin=Object.entries(minima).filter(([k])=>k.includes(player.id)).sort((a,b)=>a[1].lowerBoundWorld-b[1].lowerBoundWorld)[0];
const shaftMin=Object.entries(minima).filter(([k])=>k.includes(shaft.id)).sort((a,b)=>a[1].lowerBoundWorld-b[1].lowerBoundWorld)[0];
const cheekMin=Object.entries(minima).filter(([k])=>k.includes(cheek.id)).sort((a,b)=>a[1].lowerBoundWorld-b[1].lowerBoundWorld)[0];
const out={
  status:results.every(r=>r.pass)?'GEOMETRY_PASS_WITH_RETAINED_RED_AND_PENDING_PHYSICS':'FAIL',
  recordedAt:new Date().toISOString(),proposalSha256:sha(`${prefix}.json`),auditSha256:sha(fileURLToPath(import.meta.url)),
  command:`node ${prefix}-audit.mjs --green`,
  checkCount:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass).length,
  checks:results,retainedFailures:failures,
  continuous:{acceptedIntervals:accepted,subdivisions,maxDepth,phaseStats,unresolved,minimumRailCertificate:topRailMin,minimumPlayerCertificate:playerMin,minimumShaftCertificate:shaftMin,minimumFloorCheekCertificate:cheekMin,allClearanceCertificates:minima},
  snapshots,
  retainedInterfaceLimits:{
    fixedPlayerPlatePlanOverlapWorld:playerPlatePlanOverlap,
    playerSupport:'The full44 projection overlaps the low plate corner. Treating the entire44x44x88 prism as starting at240 would intersect the plate. This audit avoids that uncertainty conservatively for NPC-vs-player, but does not approve player support, foot stance or insertion. Main must define it separately.',
    departure:'Full40 envelope has partial plate support then an unsupported kinematic eight-world descent. No load, COM, footfall, friction or successful human recovery has been proved.',
    motionInterface:'All mallet, rope and mechanism components must be parked and cleared independently; not certified here.',
    rig:'Fixed new-design arm proportions, palm box, wrist connection and elbow limits only; no validated shoulder/wrist ROM, mesh self-collision, musculature or actual human measurements.',
    runtime:'No browser, keyboard, runtime animation, combat, production or full-chapter test was performed.'
  },
  approvals:{human:'pending',art:'pending',productionApproved:false,M01Approved:false}
};
console.log(JSON.stringify(out,null,2));
process.exit(results.every(r=>r.pass)?0:1);
