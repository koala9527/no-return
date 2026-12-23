// Read-only bounded audit. Run from any cwd; outputs JSON to stdout only.
// --roots exports the independent candidate sampler, NOT v4 runtime integration.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellMotion, sampleBellMotion } from '../../../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from '../../../../tools/lib/bell-assembly-study.mjs';
import { compileImpactLaw, sampleImpactLaw } from '../../../../tools/lib/bell-impact-law.mjs';

const root=fileURLToPath(new URL('../../../../',import.meta.url));
const prefix='tasks/campaign-refactor/evidence/2026-12-01/bell-v4-return-contact';
const read=p=>JSON.parse(fs.readFileSync(root+p,'utf8'));
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(root+p)).digest('hex');
const D=read(prefix+'.json'),V=read(D.v4Dependency.path),B=read(D.sources[3].path),P=read(D.sources[0].path),PV=read(D.sources[1].path),Slot=read(D.sources[2].path);
const bindings=[...D.sources,{path:D.v4Dependency.path,sha256:D.v4Dependency.sha256}].map(s=>({...s,actual:hash(s.path),matches:hash(s.path)===s.sha256}));
if(bindings.some(s=>!s.matches))throw Error('Bound source changed; refuse stale PASS. Retain old evidence and explicitly rebind if required.');
const S=D.coordinates.worldPerImage,EPS=1e-7,PI=Math.PI;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),len=v=>Math.hypot(...v);
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const blend=(a,b,q)=>add(a,mul(sub(b,a),q)),W=p=>[p[0]*S,p[1]*S,p[2]],fromW=p=>[p[0]/S,p[1]/S,p[2]],pt=p=>W([p.x,p.y,p.z]);
const box=(min,max)=>({min,max}),pad=(b,r)=>box(b.min.map(x=>x-r),b.max.map(x=>x+r));
const bbox=(points,r=0)=>pad(box([0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))),r);
const hull=bs=>box([0,1,2].map(i=>Math.min(...bs.map(b=>b.min[i]))),[0,1,2].map(i=>Math.max(...bs.map(b=>b.max[i]))));
const rect=(b,z)=>box(W([b[0],b[1],z[0]]),W([b[0]+b[2],b[1]+b[3],z[1]]));
const overlap=(a,b)=>[0,1,2].every(i=>a.min[i]<b.max[i]-EPS&&a.max[i]>b.min[i]+EPS);
const gap=(a,b)=>len([0,1,2].map(i=>Math.max(0,a.min[i]-b.max[i],b.min[i]-a.max[i])));
const intersection=(a,b)=>{const min=a.min.map((v,i)=>Math.max(v,b.min[i])),max=a.max.map((v,i)=>Math.min(v,b.max[i]));return{min,max,extentsWorld:min.map((v,i)=>Math.max(0,max[i]-v)),positiveInterior:overlap(a,b)};};
const capsule=(id,a,b,r)=>({id,b:bbox([a,b],r),points:[a,b],r,shape:'capsule'});
const sphere=(id,p,r)=>({id,b:bbox([p],r),center:p,r,shape:'sphere'});
const pointBox=(p,b)=>len(p.map((x,i)=>Math.max(0,b.min[i]-x,x-b.max[i])));
function segmentBox(a,b,o){
  const d=sub(b,a),cuts=[0,1];
  for(let i=0;i<3;i++)if(d[i])for(const f of [o.min[i],o.max[i]]){const u=(f-a[i])/d[i];if(u>0&&u<1)cuts.push(u);}
  cuts.sort((a,b)=>a-b);let best=Infinity;
  for(let j=1;j<cuts.length;j++){
    const lo=cuts[j-1],hi=cuts[j],mid=blend(a,b,(lo+hi)/2);let A=0,C=0;
    for(let i=0;i<3;i++){const f=mid[i]<o.min[i]?o.min[i]:mid[i]>o.max[i]?o.max[i]:null;if(f!==null){A+=d[i]*d[i];C+=d[i]*(a[i]-f);}}
    for(const u of [lo,hi,...(A?[Math.max(lo,Math.min(hi,-C/A))]:[])])best=Math.min(best,pointBox(blend(a,b,u),o));
  }return best;
}
const simpleClearance=(c,o)=>c.center?pointBox(c.center,o.b)-c.r:c.points?segmentBox(...c.points,o.b)-c.r:gap(c.b,o.b);
const sampleRaw=structuredClone(B);sampleRaw.motion.keyframes=V.clips.post.keyframes;
const motion=compileBellMotion(sampleRaw.motion),assembly=compileBellAssembly(sampleRaw,motion),impact=compileImpactLaw(V.clips.post.impactOverride);
const raw=sampleBellAssembly(assembly,0);
const convert=c=>({id:c.id,b:box(W(c.bounds.min),W(c.bounds.max)),shape:c.shape,points:c.shape==='capsule-bound'?c.lines[0].map(pt):null,center:c.center?pt(c.center):null,r:c.radiusWorld||0});
const staticParts=raw.staticComponents.map(convert);
const half=B.baseline.unit.layers.find(l=>l.id==='half');
const deck={id:'deck-slab',b:rect([910,540,74,68],[228,240]),shape:'box'};
const plate={id:'neutral-v3-lowplate',b:rect(Slot.beam.bounds,[244,248]),shape:'box'};
const cheek={id:'floor-cheek',b:rect(Slot.receiver.outerBounds,Slot.receiver.zWorld),shape:'box'};
const shaft=capsule('retained-shaft',W(V.externalSlot.retainedShaft.from),W(V.externalSlot.retainedShaft.to),1);
const extras=[cheek,shaft,plate,deck];
const cyl=(id,xy,z,r)=>({id,b:box([xy[0]*S-r,xy[1]*S-r,z[0]],[xy[0]*S+r,xy[1]*S+r,z[1]]),shape:'flat-cylinder-bound'});
// Full outer shell bounds are conservative for actor exclusion, not a model
// of solid material in the open cavity and never an exact shell collision.
extras.push(cyl('bell-lower-band-outer-bound',V.bell.centerImage,V.bell.lowerBand.zWorld,V.bell.lowerBand.outerRadiusWorld));
extras.push(cyl('bell-frustum-outer-bound',V.bell.centerImage,V.bell.shoulderFrustum.zWorld,Math.max(...V.bell.shoulderFrustum.outerRadiusWorld)));
extras.push(cyl('bell-crown-bound',V.bell.centerImage,V.bell.crown.zWorld,V.bell.crown.radiusWorld));
for(const p of V.bell.yoke.posts)extras.push(cyl(p.id,p.positionImage,p.zWorld,p.radiusWorld));
for(const p of [V.bell.yoke.crossbar,V.bell.yoke.hanger])extras.push(capsule(p.id,W(p.from),W(p.to),p.radiusWorld));
extras.push({id:'cradle-plate',b:rect(V.cradle.plate.bounds,V.cradle.plate.zWorld),shape:'box'});
for(const p of V.cradle.legs)extras.push(cyl(p.id,p.positionImage,p.zWorld,p.radiusWorld));

function localSegment(rows,t){return rows.find(s=>t>=s.tMs[0]&&t<s.tMs[1])||(t<rows[0].tMs[0]?rows[0]:rows.at(-1));}
function scheduled(rows,t){const s=localSegment(rows,t);return blend(s.from,s.to,smooth((t-s.tMs[0])/(s.tMs[1]-s.tMs[0])));}
function state(t){
  const rawState=sampleBellAssembly(assembly,t),O=V.clips.post.impactOverride;
  const useImpact=t>=O.startMs&&t<=V.clips.post.followingRoot.toMs;
  const st=structuredClone(rawState.motion);let dy=0;
  if(useImpact){const displacement=sampleImpactLaw(impact,t-O.startMs).displacementWorld,desiredY=588-displacement/S;dy=desiredY-st.head.y;for(const k of ['head','pivot','ropeEnd'])st[k].y+=dy;st.slideWorld=(634-desiredY)*S;}
  const moving=rawState.components.map(c=>{
    const cc=structuredClone(c);if(dy){cc.bounds.min[1]+=dy;cc.bounds.max[1]+=dy;if(cc.center)cc.center.y+=dy;if(cc.lines)for(const line of cc.lines)for(const p of line)p.y+=dy;}
    return convert(cc);
  });
  const a=st.angleDegrees*PI/180,T=[Math.cos(a),0,Math.sin(a)],head=pt(st.head);
  const grips=V.handles.sideOffsetsWorld.map(y=>add(add(head,mul(T,V.handles.gripTangentWorld)),[0,y,0]));
  for(let i=0;i<2;i++)moving.push(capsule('handle-'+i,add(add(head,mul(T,V.handles.rods.fromTangentWorld)),[0,V.handles.sideOffsetsWorld[i],0]),add(add(head,mul(T,V.handles.rods.toTangentWorld)),[0,V.handles.sideOffsetsWorld[i],0]),V.handles.rods.radiusWorld));
  return{motion:st,moving,grips};
}
export function sampleReturnRoots(t){
  if(!Number.isFinite(t)||t<0)throw Error('finite nonnegative post time required');
  const s=state(t),npc=t<2400?scheduled(D.rootTimeline.npc,t):[975,t>=7600&&t<=9400?s.motion.head.y:588,248];
  const player=scheduled(D.rootTimeline.player,t);
  return{postTimeMs:t,npc:{rootImage:npc.slice(0,2),soleWorld:npc[2],layer:'half',fullFootWorld:40},player:{rootImage:player.slice(0,2),nominalFloorWorld:player[2],layer:'half',fullFootWorld:44},candidateOnly:true,v4NpcPreparationActive:V.clips.post.npcPreparation.active};
}
const body=(id,p,h,z)=>({id,b:box([p[0]*S-h,p[1]*S-h,z[0]],[p[0]*S+h,p[1]*S+h,z[1]]),shape:'body'});
function bodies(t){const r=sampleReturnRoots(t);return[
  body('npc40',r.npc.rootImage,20,[r.npc.soleWorld,r.npc.soleWorld+88]),
  body('player44',r.player.rootImage,22,[240,336])
];}

// Small interval algebra encloses all24/24 IK poses within each split interval.
const padNum=2e-10,I=(a,b=a)=>[a-padNum,b+padNum],iv=v=>v.map(x=>I(x));
const ia=(a,b)=>I(a[0]+b[0],a[1]+b[1]),is=(a,b)=>I(a[0]-b[1],a[1]-b[0]);
const im=(a,b)=>{const z=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return I(Math.min(...z),Math.max(...z));};
const iq=a=>I(a[0]<=0&&a[1]>=0?0:Math.min(a[0]*a[0],a[1]*a[1]),Math.max(a[0]*a[0],a[1]*a[1]));
const ir=a=>{if(a[1]<0)throw Error('negative radicand');return I(Math.sqrt(Math.max(0,a[0])),Math.sqrt(Math.max(0,a[1])));};
const idiv=(a,b)=>{if(b[0]<=0&&b[1]>=0)throw Error('singular denominator');return im(a,I(1/b[1],1/b[0]));};
const va=(a,b)=>a.map((x,i)=>ia(x,b[i])),vs=(a,b)=>a.map((x,i)=>is(x,b[i])),vm=(a,k)=>a.map(x=>im(x,k));
const vn=a=>ir(a.map(iq).reduce(ia,I(0)));
const vb=(points,r=0)=>box([0,1,2].map(i=>Math.min(...points.map(p=>p[i][0]))-r),[0,1,2].map(i=>Math.max(...points.map(p=>p[i][1]))+r));
const rangeV=(a,b)=>a.map((v,i)=>I(Math.min(v,b[i]),Math.max(v,b[i])));
function amount(t){let p=V.clips.post.handPhases.find(p=>t>=p.fromMs&&t<=p.toMs);if(!p)return 0;return p.mode==='grip'?1:p.mode==='rest'?0:p.mode==='rest-to-grip'?smooth((t-p.fromMs)/(p.toMs-p.fromMs)):1-smooth((t-p.fromMs)/(p.toMs-p.fromMs));}
function armIntervals(lo,hi){
  const a=sampleReturnRoots(lo).npc,b=sampleReturnRoots(hi).npc,npc=V.actors.npc;
  const roots=rangeV(W([...a.rootImage,a.soleWorld]),W([...b.rootImage,b.soleWorld]));
  const stA=state(lo),stB=state(hi),q=I(Math.min(amount(lo),amount(hi)),Math.max(amount(lo),amount(hi)));
  const parts=[],poses=[];
  for(let j=0;j<2;j++){
    const shoulder=va(roots,iv([npc.shoulderOffsetsWorld[j][0],npc.shoulderOffsetsWorld[j][1],npc.shoulderZWorld-248]));
    const rest=va(roots,iv([npc.restHandOffsetsWorld[j][0],npc.restHandOffsetsWorld[j][1],npc.restHandZWorld-248]));
    // Before5000 q is exactly0: no dependency on remote/high handle bounds.
    const grip=rangeV(stA.grips[j],stB.grips[j]);
    const hand=amount(lo)===0&&amount(hi)===0?rest:va(rest,vm(vs(grip,rest),q));
    const delta=vs(hand,shoulder),distance=vn(delta),perp=[im(I(-1),delta[2]),I(0),delta[0]],n=vn(perp);
    const h2=is(I(npc.upperArmLengthWorld**2),im(iq(distance),I(.25)));
    if(distance[1]>=48||n[0]<=0||h2[0]<=0)return{uncertain:true,reason:'reach or IK interval singularity',distance,n};
    const elbow=va(vm(va(shoulder,hand),I(.5)),vm(perp,idiv(ir(h2),n)));
    const center=v=>v.map(x=>(x[0]+x[1])/2);
    // Wrist is the last6world of the forearm, a finite capsule, not a point.
    const towardElbow=vm(vs(elbow,hand),I(1/24));
    const wristStart=va(hand,vm(towardElbow,I(6)));
    parts.push({id:'upper-'+j,b:vb([shoulder,elbow],3),side:j,endpointIntervals:[shoulder,elbow]},
      {id:'forearm-proximal-'+j,b:vb([elbow,wristStart],3),side:j,endpointIntervals:[elbow,wristStart]},
      {id:'wrist-distal-'+j,b:vb([wristStart,hand],3),side:j,endpointIntervals:[wristStart,hand]},
      {id:'hand-'+j,b:vb([hand],3),side:j,endpointIntervals:[hand,hand]});
    poses.push({side:j,shoulderWorld:center(shoulder),elbowWorld:center(elbow),handWorld:center(hand),distanceWorld:distance,gripWorld:center(grip)});
  }
  return{parts,poses,q};
}

const checks=[],assert=(id,pass,details)=>checks.push({id,pass:!!pass,details});
const terminal=PV.snapshots.at(-1).end;
assert('actual-pillar-endpoint',JSON.stringify(terminal.rootImage)==='[977,599]'&&terminal.soleZWorld===240&&P.phases.at(-1).tMs[1]===2000,{timeMs:2000,root:terminal.rootImage,sole:terminal.soleZWorld,peakIsNotEnd:P.npc.contactRootImage});
assert('sources-bound',bindings.every(x=>x.matches),bindings);
assert('independent-candidate-not-integrated',V.clips.post.npcPreparation.active===false,{active:V.clips.post.npcPreparation.active,sampler:'independent proposed root trajectory, not v4 implementation or runtime result'});

const reds=[];
const oldFloorBody=body('naive-floor240',[975,596],20,[240,328]);
reds.push({id:'return-floor240-enters-lowplate',status:'RED-actual-volume-intersection',rootImage:[975,596],intersection:intersection(oldFloorBody.b,plate.b)});
const playerStart=bodies(0)[1];
reds.push({id:'player-start-lowplate-corner',status:'RED-under-complete-solid-body-prism-model',rootImage:[963,596],intersection:intersection(playerStart.b,plate.b),meaning:'Movement footprint may represent two smaller real feet, but none have been authored. No full support or body/plate PASS.'});
const startDual=armIntervals(0,0).poses[1];
const sourceAbsoluteDual=Object.fromEntries(['shoulderWorld','elbowWorld','handWorld'].map(k=>[k,add(startDual[k],[0,0,8])]));
reds.push({id:'pillar17-15-to-dual24-24',status:'RED-fixed-rig-incompatibility',pillarLengths:[17,15],newLengths:[24,24],boneChangesWorld:[7,9],pillarFinalShoulder:terminal.shoulderWorld,pillarFinalElbow:terminal.elbowWorld,pillarFinalWrist:terminal.wristWorld,
  sourceV4AbsoluteZRigAtSameRoot:sourceAbsoluteDual,
  sourceV4AbsoluteZJumpWorld:{shoulder:len(sub(sourceAbsoluteDual.shoulderWorld,terminal.shoulderWorld)),elbow:len(sub(sourceAbsoluteDual.elbowWorld,terminal.elbowWorld)),hand:len(sub(sourceAbsoluteDual.handWorld,terminal.wristWorld))},
  independentSoleRelativeDual24Right:startDual,independentSoleRelativeJumpWorld:{shoulder:len(sub(startDual.shoulderWorld,terminal.shoulderWorld)),elbow:len(sub(startDual.elbowWorld,terminal.elbowWorld)),hand:len(sub(startDual.handWorld,terminal.wristWorld))},
  meaning:'Source v4 absolute shoulder308/rest286 and this independent sole-relative envelope are separately shown. Neither certifies a transition from existing17/15 bones. No bone morph or new gesture is proposed.'});
const fixedNpc=body('old-static588',[975,588],20,[240,336]),strike=state(8400),brace=strike.moving.find(c=>c.id==='guide-side-brace-1');
const witness=[976*S,589.8*S,320];
reds.push({id:'stationary588-during-north-send',status:'RED-exact-brace-centerline-in-body',timePostMs:8400,pointImageWorldZ:fromW(witness),insideBody:pointBox(witness,fixedNpc.b)===0,onBraceCenterline:brace.points?segmentBox(...brace.points,bbox([witness]))<EPS:false});

function subtractRect(a,b){const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2]),v=Math.min(a[1]+a[3],b[1]+b[3]);if(r<=x||v<=y)return[a];return[[a[0],a[1],x-a[0],a[3]],[r,a[1],a[0]+a[2]-r,a[3]],[x,a[1],r-x,y-a[1]],[x,v,r-x,a[1]+a[3]-v]].filter(b=>b[2]>EPS&&b[3]>EPS);}
const floorChecks=[];
for(const who of ['npc','player'])for(const s of D.rootTimeline[who]){
  const h=(who==='npc'?20:22)/S,r=[Math.min(s.from[0],s.to[0])-h,Math.min(s.from[1],s.to[1])-h,Math.abs(s.to[0]-s.from[0])+2*h,Math.abs(s.to[1]-s.from[1])+2*h];
  let rest=[r];for(const f of half.floors)rest=rest.flatMap(b=>subtractRect(b,f.bounds));
  floorChecks.push({who,id:s.id,rectImage:r,uncovered:rest,peakSpeedWorldPerSec:1.5*len(sub(W(s.to),W(s.from)))*1000/(s.tMs[1]-s.tMs[0])});
}
const contactFootRect=[975-20/S,584.4-20/S,40/S,40/S];
let postRest=[contactFootRect];for(const f of half.floors)postRest=postRest.flatMap(b=>subtractRect(b,f.bounds));
assert('full-route-floor-coverage',floorChecks.every(x=>!x.uncovered.length)&&!postRest.length,{segments:floorChecks,contactFootRect,postUncovered:postRest});
assert('candidate-root-speed-below200',floorChecks.every(x=>x.peakSpeedWorldPerSec<=200),{max:Math.max(...floorChecks.map(x=>x.peakSpeedWorldPerSec)),note:'No control input or acceleration test'});
assert('npc-step-geometric-boundary',598-20/S>593,{preliftRoot:[975,598],rearEdgeBeforeEnteringPlate:598-20/S,plateSouth:593,preliftPlanClearanceWorld:(598-20/S-593)*S,firstOverlapAtRootY:593+20/S,wholePlateContains40WhenRootYAtMost:593-20/S,soleBeforeOverlap:248,physicalSupport:'PENDING; entire rigid envelope lift has no authored supporting feet'});

const cutSet=new Set([0,motion.durationMs,7600,8400,9200,9400,...motion.keyframes.map(k=>k.timeMs)]);
for(const who of ['npc','player'])for(const s of D.rootTimeline[who])for(const t of s.tMs)cutSet.add(t);
for(const p of V.clips.post.handPhases){cutSet.add(p.fromMs);cutSet.add(p.toMs);}
const cuts=[...cutSet].sort((a,b)=>a-b),intervals=[];
for(let j=1;j<cuts.length;j++){const a=cuts[j-1],b=cuts[j],n=Math.ceil((b-a)/4);for(let i=0;i<n;i++)intervals.push([a+(b-a)*i/n,a+(b-a)*(i+1)/n]);}
function movingBound(lo,hi){
  const mid=(lo+hi)/2,st=state(mid),O=V.clips.post.impactOverride;
  let speed;
  if(mid>=7600&&mid<=9400)speed=mid<9200?impact.bounds.maxSpeedWorldPerSecond/1000:0;
  else {const keys=motion.keyframes,ki=keys.findIndex((k,i)=>i+1<keys.length&&mid>=k.timeMs&&mid<=keys[i+1].timeMs),a=keys[Math.max(0,ki)],b=keys[Math.max(0,ki)+1],peak=1.5/(b.timeMs-a.timeMs);speed=peak*(Math.abs(b.slideWorld-a.slideWorld)+Math.abs(b.pivotHeightWorld-a.pivotHeightWorld)+173*Math.abs(b.angleDegrees-a.angleDegrees)*PI/180);}
  const r=speed*(hi-lo)/2+1e-8;
  return{parts:st.moving.map(c=>({...c,b:pad(c.b,r)})),midpoint:st.moving,r};
}
const records=new Map(),minima={},record=(category,c,o,lo,hi,detail={})=>{const key=[category,c,o].join('/');let r=records.get(key);if(!r){r={category,component:c,obstacle:o,firstIntervalMs:[lo,hi],lastIntervalMs:[lo,hi],count:0,...detail};records.set(key,r);}r.count++;r.lastIntervalMs=[lo,hi];};
const min=(key,value,t)=>{if(!minima[key]||value<minima[key].lowerBoundWorld)minima[key]={lowerBoundWorld:value,intervalMs:t};};
let reachMax=0,armIntervalCount=0,armSingular=0,gripHandIntervals=0,exactHeadRefinements=0;
const oldArmAt=(t)=>{
  const n=sampleReturnRoots(t).npc,shift=sub(W([...n.rootImage,n.soleWorld]),W([977,599,240]));
  return terminal.components.filter(c=>c.id!=='body-full40').map(c=>({id:'unchanged-pillar-'+c.id,b:box(add(c.b.slice(0,3),shift),add(c.b.slice(3),shift))}));
};
for(const [lo,hi]of intervals){
  const mid=(lo+hi)/2,ba=bodies(lo),bb=bodies(hi),actors=ba.map((c,i)=>({...c,b:hull([c.b,bb[i].b])})),moving=movingBound(lo,hi);
  for(const c of actors){
    for(const o of [...staticParts,...extras,...moving.parts]){
      if(o.id==='deck-slab'&&c.b.min[2]>=240-EPS)continue;
      if(o.id===plate.id&&c.id==='player44'){
        if(overlap(c.b,o.b))record('known-support-unclosed',c.id,o.id,lo,hi);continue;
      }
      if(o.id===plate.id&&c.id==='npc40'&&c.b.min[2]>=248-EPS)continue;
      const g=gap(c.b,o.b);
      if(overlap(c.b,o.b)){
        // Conservative overlap remains visible; an exact midpoint capsule may
        // refine it only with full interval motion allowances for both bodies.
        record('root-envelope-unresolved',c.id,o.id,lo,hi,{midpointClearanceWorld:simpleClearance(moving.midpoint.find(x=>x.id===o.id)||o,bodies(mid).find(x=>x.id===c.id))});
      }else min(c.id+'/'+o.id,g,[lo,hi]);
    }
  }
  if(overlap(actors[0].b,actors[1].b))record('actors-overlap','npc40','player44',lo,hi);else min('npc40/player44',gap(actors[0].b,actors[1].b),[lo,hi]);
  // Preserve actual pillar terminal arm dimensions while following the root.
  // This route check ends at1200 and does not invent a24-rig conversion.
  if(hi<=1200){const a=oldArmAt(lo),b=oldArmAt(hi);for(let i=0;i<a.length;i++){const c={id:a[i].id,b:hull([a[i].b,b[i].b])};for(const o of [...staticParts,...extras,...moving.parts,actors[1]])if(overlap(c.b,o.b))record('old-arm-return-unresolved',c.id,o.id,lo,hi);}}
  let arms;
  try{arms=armIntervals(lo,hi);}catch(e){arms={uncertain:true,reason:e.message};}
  if(arms.uncertain){armSingular++;record('dual24-ik-unresolved','arms','IK',lo,hi,arms);continue;}
  armIntervalCount++;
  for(const p of arms.poses)reachMax=Math.max(reachMax,p.distanceWorld[1]);
  for(const c of arms.parts)for(const o of [...staticParts,...extras,...moving.parts,actors[1]]){
    if(!overlap(c.b,o.b)){min(c.id+'/'+o.id,gap(c.b,o.b),[lo,hi]);continue;}
    if(o.id==='head'){
      // Interval IK endpoint clouds bound the whole finite capsule. Refine a
      // broad AABB overlap against the actual sphere without pose sampling.
      const ends=c.endpointIntervals.map(v=>v.map(q=>(q[0]+q[1])/2));
      const displacement=Math.max(...c.endpointIntervals.map(v=>len(v.map(q=>(q[1]-q[0])/2))));
      const head=moving.midpoint.find(p=>p.id==='head');
      const lower=segmentBox(...ends,bbox([head.center]))-3-head.r-displacement-moving.r;
      if(lower>EPS){exactHeadRefinements++;min(c.id+'/head-refined',lower,[lo,hi]);continue;}
    }
    const own=o.id==='handle-'+c.side;
    if(own&&c.id==='hand-'+c.side&&amount(lo)===1&&amount(hi)===1){
      // Only3-radius hand sphere centered exactly on tangent26 is named.
      // On-rod handle contact is intended; no forearm/guide exclusion.
      gripHandIntervals++;continue;
    }
    record('finite-arm-unresolved',c.id,o.id,lo,hi,{ownHandle:own,amountRange:[amount(lo),amount(hi)],meaning:own?'Contact localization to6world zone or approach contact is NOT proved; do not exempt entire wrist/forearm.':'Conservative finite-volume overlap; not an exact penetration proof.'});
  }
}
const rows=[...records.values()],rootFails=rows.filter(r=>r.category==='root-envelope-unresolved'||r.category==='actors-overlap'),armFails=rows.filter(r=>r.category==='finite-arm-unresolved'||r.category==='dual24-ik-unresolved');
assert('independent-root-external-solids-clear',rootFails.length===0,{unresolvedPairs:rootFails,excludesKnownPlayerLowplateSupport:true,doesNotProveV4RuntimeIntegration:true});
assert('translated-original-right-arm-route-clear',!rows.some(r=>r.category==='old-arm-return-unresolved'),{unresolved:rows.filter(r=>r.category==='old-arm-return-unresolved'),preservedLengths:[17,15],timesMs:[0,1200],meaning:'Only source finite volumes translated along independent root; no new gesture or left-arm claim'});
assert('dual24-reach-bounds',armSingular===0&&reachMax<=48,{maxCertifiedDistanceUpperWorld:reachMax,armIntervalCount,uncertainIntervals:armSingular});
assert('dual24-finite-contact-closure',armFails.length===0,{unresolvedPairCount:armFails.length,namedFullGripHandIntervals:gripHandIntervals,notResolvedByLengthPass:true});

const postRootKeys=[2400,5000,5800,6400,7000,7600,8400,9200,9400,10000,10600,11200].map(sampleReturnRoots);
const northRoot=sampleReturnRoots(8400).npc;
const plateIntersection=intersection(body('npc',northRoot.rootImage,20,[248,336]).b,{b:plate.b}.b);
const footNorth=northRoot.rootImage[1]-20/S,unsupportedNorthWorld=Math.max(0,(583-footNorth)*S);
const supportObservation={atPostMs:8400,root:northRoot,fullFootNorthImage:footNorth,plateNorthImage:583,unsupportedProjectionNorthWorld:unsupportedNorthWorld,whole40ContainedOnPlate:false,remainingPlateOverlapWorldY:(northRoot.rootImage[1]+20/S-583)*S,soleModel248NotPenetratingPlate:true,physicalFootSupports:'unknown; no fully supported40 footprint claim; rigid body/prism model is only geometric'};
function closestSegments(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),A=dot(u,u),B=dot(u,v),C=dot(v,v),F=dot(u,w),G=dot(v,w),den=A*C-B*B;
  const candidates=[[0,clamp(G/C)],[1,clamp((G+B)/C)],[clamp(-F/A),0],[clamp((B-F)/A),1]];
  if(den>1e-12){const s=(B*G-C*F)/den,t=(A*G-B*F)/den;if(s>=0&&s<=1&&t>=0&&t<=1)candidates.push([s,t]);}
  return candidates.map(([s,t])=>({s,t,arm:blend(a,b,s),rod:blend(c,d,t),distance:len(sub(blend(a,b,s),blend(c,d,t)))})).sort((a,b)=>a.distance-b.distance)[0];
}
const exactGripDiagnostics=[];
for(const t of [5500,5600,5800,6400,8400,10600,10800]){
  const arms=armIntervals(t,t),s=state(t);
  for(const c of arms.parts.filter(p=>p.id.startsWith('forearm-proximal')||p.id.startsWith('wrist-distal'))){
    const ends=c.endpointIntervals.map(v=>v.map(x=>(x[0]+x[1])/2)),rod=s.moving.find(p=>p.id==='handle-'+c.side),near=closestSegments(...ends,...rod.points),witness=blend(near.arm,near.rod,3/5),grip=s.grips[c.side];
    exactGripDiagnostics.push({timeMs:t,component:c.id,ownHandle:rod.id,centerlineDistanceWorld:near.distance,signedCapsuleClearanceWorld:near.distance-5,interiorWitness:near.distance<5?{world:witness,armCenterlineDistanceWorld:len(sub(witness,near.arm)),rodCenterlineDistanceWorld:len(sub(witness,near.rod)),distanceFromGripWorld:len(sub(witness,grip)),outsideNamed6WorldZone:len(sub(witness,grip))>6}:null,meaning:'Exact instantaneous finite-capsule diagnostic, not full continuous contact-zone localization.'});
  }
}
const snapshotTimes=[0,200,320,620,1200,1800,2150,2400,5000,5800,7600,8400,9200,11200];
const snapshots=snapshotTimes.map(t=>({roots:sampleReturnRoots(t),dual24:armIntervals(t,t).poses,assemblyHeadImageWorldZ:[state(t).motion.head.x,state(t).motion.head.y,state(t).motion.head.z]}));
const timingObservation={v4PreparationCompleteKey:V.clips.post.keyframes.find(k=>k.id==='preparation-complete')?.timeMs,independentPlayerArrivalMs:2150,v4PlayerPreparationEndMs:V.clips.post.playerPreparation.toMs,assemblyHighTranslateBeforePlayerStops:true,meaning:'Key1800 is not a both-actors-ready signal. This audit checks the actual overlap interval with assembly still high; no timing field mutation or runtime certification.'};
const result={schemaVersion:1,status:'BOUNDED_AUDIT_COMPLETE_WITH_RETAINED_RED_AND_PENDING_CONTACT',recordedAt:new Date().toISOString(),proposalSha256:hash(prefix+'.json'),auditSha256:hash(prefix+'-audit.mjs'),v4Sha256:hash(D.v4Dependency.path),bindings,
  checks,passedChecks:checks.filter(c=>c.pass).length,failedChecks:checks.filter(c=>!c.pass).length,
  actualPillarTerminal:{timeMs:2000,...terminal},retainedRed:reds,
  candidateRuntimeInterface:{activeInV4:false,samplerExport:'sampleReturnRoots(t)',postTimeAttachesToPillarLocalMs:2000,preparation:D.rootTimeline,postRootKeys,impactLaw:V.clips.post.impactOverride,doNotReplaceWithOldSmoothstepSend:true},
  continuous:{intervalCount:intervals.length,maxIntervalMs:4,rootUnresolved:rootFails,armUnresolved:armFails,records:rows,minima,reachMaxUpperWorld:reachMax,exactHeadRefinements,method:'Complete monotone root endpoint hulls split at each route/pose/motion/impact boundary; moving parts bounded by max derivative displacement; fixed24/24 arms enclosed by outward-padded interval IK. Actual head sphere refines box overlaps using IK endpoint-cloud displacement bounds. Unresolved finite-arm overlap is never PASS. Original pillar arm translated with preserved dimensions is checked separately.'},
  supportObservation,timingObservation,exactGripDiagnostics,snapshots,
  limits:['Step-up pre-lift has no supporting leg/foot trajectory; player initial plate overlap is retained RED under solid-prism semantics.','Original17/15 bone rig cannot be silently replaced by24/24. No v5 pose or bone changes created.','Full grip hand sphere is the only permitted arm/handle contact; unproved wrist-zone localization stays unresolved.','V4 npcPreparation remains inactive. This independent sampler and audit are not a v4 runtime run.','Only root/arm-vs-assembly/props checked; mechanism-vs-bell/props, strike dynamics, load, audio, whole chapter and human/art remain with main/Hubble.'],
  approvals:{human:'pending',art:'pending',productionApproved:false,M01Approved:false}
};
if(process.argv.includes('--roots'))console.log(JSON.stringify(result.candidateRuntimeInterface,null,2));
else console.log(JSON.stringify(result,null,2));
// Intentional incomplete interface is visible to automation. 2 means retained
// RED/pending, not a crashed audit and not a green end-to-end animation.
process.exitCode=process.argv.includes('--roots')?0:2;
