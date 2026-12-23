import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { compileBellMotion, sampleBellMotion } from '../../../../../tools/lib/bell-mechanism-study.mjs';
import { compileBellAssembly, sampleBellAssembly } from '../../../../../tools/lib/bell-assembly-study.mjs';
const root=fileURLToPath(new URL('../../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const read=p=>JSON.parse(fs.readFileSync(root+p)),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(root+p)).digest('hex');
const D=read(base+'bell-held-strike-v3.json'),B=read(base+'bell-mechanism-v2.json'),S=D.coordinates.worldPerImage;
if(hash(base+'bell-mechanism-v2.json')!==D.baseline.sha256)throw Error('Frozen v2 changed');
const toW=p=>[p[0]*S,p[1]*S,p[2]],fromW=p=>[p[0]/S,p[1]/S,p[2]],pt=p=>[p.x*S,p.y*S,p.z];
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),norm=a=>Math.hypot(...a);
const smooth=u=>(u=Math.max(0,Math.min(1,u)),u*u*(3-2*u));
const box=(min,max)=>({min,max}),pad=(b,r)=>box(b.min.map(v=>v-r),b.max.map(v=>v+r));
const hull=bs=>box([0,1,2].map(i=>Math.min(...bs.map(b=>b.min[i]))),[0,1,2].map(i=>Math.max(...bs.map(b=>b.max[i]))));
const bbox=(ps,r=0)=>pad(box([0,1,2].map(i=>Math.min(...ps.map(p=>p[i]))),[0,1,2].map(i=>Math.max(...ps.map(p=>p[i])))),r);
const overlap=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-8&&a.max[i]>b.min[i]+1e-8);
const gap=(a,b)=>norm(a.min.map((v,i)=>Math.max(0,v-b.max[i],b.min[i]-a.max[i])));
const rectZ=(b,z)=>box([b[0]*S,b[1]*S,z[0]],[(b[0]+b[2])*S,(b[1]+b[3])*S,z[1]]);
const comp=c=>({...c,b:box(toW(c.bounds.min),toW(c.bounds.max)),points:c.shape==='capsule-bound'?c.lines?.[0].map(pt):null,centerW:c.center?pt(c.center):null});
const segment=(id,a,b,r,kind='capsule')=>({id,b:bbox([a,b],r),points:[a,b],radiusWorld:r,kind});
const sphere=(id,p,r)=>({id,b:bbox([p],r),centerW:p,radiusWorld:r,kind:'sphere'});
const pointBoxDistance=(p,b)=>norm(p.map((v,i)=>Math.max(b.min[i]-v,0,v-b.max[i])));
// Exact segment/AABB distance: split at face crossings; quadratic on each piece.
function segmentBoxDistance(a,b,box){
 const d=sub(b,a),cuts=[0,1];for(let i=0;i<3;i++)if(d[i])for(const q of [box.min[i],box.max[i]]){const u=(q-a[i])/d[i];if(u>0&&u<1)cuts.push(u);}
 cuts.sort((a,b)=>a-b);let best=Infinity;
 const at=u=>add(a,mul(d,u)),score=u=>{best=Math.min(best,pointBoxDistance(at(u),box));};
 for(let j=1;j<cuts.length;j++){const lo=cuts[j-1],hi=cuts[j],mid=at((lo+hi)/2);let A=0,C=0;
  for(let i=0;i<3;i++){const boundary=mid[i]<box.min[i]?box.min[i]:mid[i]>box.max[i]?box.max[i]:null;if(boundary!==null){A+=d[i]*d[i];C+=d[i]*(a[i]-boundary);}}
  score(lo);score(hi);if(A)score(Math.max(lo,Math.min(hi,-C/A)));
 }return best;
}
function clearance(c,o){
 if(c.centerW)return pointBoxDistance(c.centerW,o.b)-c.radiusWorld;
 if(c.points)return segmentBoxDistance(c.points[0],c.points[1],o.b)-c.radiusWorld;
 return gap(c.b,o.b);
}
function segmentSegmentDistance(a,b,c,d){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c),dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
 let s=den>1e-12?Math.max(0,Math.min(1,(B*E-C*D)/den)):0,t=C?Math.max(0,Math.min(1,(B*s+E)/C)):0;
 s=A?Math.max(0,Math.min(1,(B*t-D)/A)):0;t=C?Math.max(0,Math.min(1,(B*s+E)/C)):0;
 return norm(sub(add(a,mul(u,s)),add(c,mul(v,t))));
}
function pairClearance(a,b){
 if(a.centerW&&b.centerW)return norm(sub(a.centerW,b.centerW))-a.radiusWorld-b.radiusWorld;
 if(a.points&&b.centerW)return segmentBoxDistance(a.points[0],a.points[1],bbox([b.centerW]))-a.radiusWorld-b.radiusWorld;
 if(a.centerW&&b.points)return pairClearance(b,a);
 if(a.points&&b.points)return segmentSegmentDistance(a.points[0],a.points[1],b.points[0],b.points[1])-a.radiusWorld-b.radiusWorld;
 return clearance(a,b);
}
const rawMotion=compileBellMotion(B.motion),rawAssembly=compileBellAssembly(B,rawMotion);
const raw=sampleBellAssembly(rawAssembly,0);
const stationary=[...raw.staticComponents,...raw.supportComponents.filter(c=>c.id!=='foot-beam-neutral-reference')].map(comp);
const extra=[];
const pushRect=(id,b,z)=>extra.push({id,b:rectZ(b,z),kind:'box'});
const shell=D.bell,bc=[shell.centerImage[0]*S,shell.centerImage[1]*S],R=shell.lowerBand.outerRadiusWorld;
// A closed set of conservative2-degree azimuth cells; actual shell has an open bottom.
const trig=(fn,a,b)=>{const v=[fn(a),fn(b)];for(let k=Math.ceil(a/(Math.PI/2));k*Math.PI/2<=b;k++)v.push(fn(k*Math.PI/2));return[Math.min(...v),Math.max(...v)];};
const annular=(id,r0,r1,z0,z1)=>{for(let deg=0;deg<360;deg+=2){const lo=deg*Math.PI/180,hi=(deg+2)*Math.PI/180,c=trig(Math.cos,lo,hi),s=trig(Math.sin,lo,hi),xs=[r0*c[0],r0*c[1],r1*c[0],r1*c[1]],ys=[r0*s[0],r0*s[1],r1*s[0],r1*s[1]];
 extra.push({id:id+'@'+deg,b:box([bc[0]+Math.min(...xs),bc[1]+Math.min(...ys),z0],[bc[0]+Math.max(...xs),bc[1]+Math.max(...ys),z1]),kind:'bell-shell-cell'});}};
annular('bell-lower-band',28,32,280,316);
for(let z=316;z<334;z+=2){const rAt=z=>32-(z-316)*12/18;annular('bell-shoulder@'+z,rAt(z+2)-4,rAt(z),z,z+2);}
extra.push({id:'bell-crown',b:box([bc[0]-20,bc[1]-20,334],[bc[0]+20,bc[1]+20,338]),kind:'bell-crown-bound'});
for(const p of shell.yoke.posts){const part=segment(p.id,toW([...p.positionImage,p.zWorld[0]]),toW([...p.positionImage,p.zWorld[1]]),p.radiusWorld);if(p.shape==='flat-ended-cylinder'){part.b.min[2]=p.zWorld[0];part.b.max[2]=p.zWorld[1];part.points=null;}extra.push(part);}
for(const p of [shell.yoke.crossbar,shell.yoke.hanger])extra.push(segment(p.id,toW(p.from),toW(p.to),p.radiusWorld));
pushRect('cradle-plate',D.cradle.plate.bounds,D.cradle.plate.zWorld);
for(const p of D.cradle.legs){const part=segment(p.id,toW([...p.positionImage,p.zWorld[0]]),toW([...p.positionImage,p.zWorld[1]]),p.radiusWorld);if(p.shape==='flat-ended-cylinder'){part.b.min[2]=p.zWorld[0];part.b.max[2]=p.zWorld[1];part.points=null;}extra.push(part);}
pushRect('new-fixed-cheek',D.externalSlot.cheek.bounds,D.externalSlot.cheek.zWorld);
const shaft=segment('retained-shaft',toW(D.externalSlot.retainedShaft.from),toW(D.externalSlot.retainedShaft.to),1);
const plate={id:'low-beam-neutral',b:rectZ(D.supportOverride.bounds,[244,248]),kind:'box'};
const smoothPath=(path,u)=>{const ls=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));let d=ls.reduce((a,b)=>a+b,0)*smooth(u);
 for(let i=0;i<ls.length;i++){if(d<=ls[i]||i===ls.length-1){const f=ls[i]?d/ls[i]:0;return path[i].map((v,j)=>v+(path[i+1][j]-v)*f);}d-=ls[i];}return path[0];};
const layerH=(y,layer)=>layer==='half'?240:layer==='ground'?0:240*Math.max(0,Math.min(1,(652-y)/44));
function body(id,pos,half,layer){const h=half/S,b=rectZ([pos[0]-h,pos[1]-h,2*h,2*h],[layerH(pos[1]+h,layer),layerH(pos[1]-h,layer)+88]);
 if(layer==='half'&&overlap(b,rectZ(D.supportOverride.bounds,[0,1000])))b.max[2]=Math.max(b.max[2],336);return{id,b,kind:'body'};}
function roots(clip,t){
 if(clip==='pre')return{npc:[975,588],player:[949,646],layer:'stair'};
 if(clip==='post')return{npc:smoothPath(D.clips.post.npcPreparation.path,t/D.clips.post.npcPreparation.toMs),player:smoothPath(D.clips.post.playerPreparation.path,t/D.clips.post.playerPreparation.toMs),layer:'half'};
 let player=[949,646];for(const seg of B.routes.player.segments){if(t<seg.startMs)break;player=smoothPath(seg.path,(t-seg.startMs)/(seg.endMs-seg.startMs));if(t<=seg.endMs)break;}
 return{npc:[975,588],player,layer:player[1]<602?'half':'stair'};
}
function armState(clip,t,motionState,root){
 const theta=motionState.angleDegrees*Math.PI/180,T=[Math.cos(theta),0,Math.sin(theta)],H=pt(motionState.head),npc=D.actors.npc;
 let amount=0;
 for(const p of (D.clips[clip]?.handPhases??[]))if(t>=p.fromMs&&t<=p.toMs){amount=p.mode==='grip'?1:p.mode==='rest'?0:p.mode==='rest-to-grip'?smooth((t-p.fromMs)/(p.toMs-p.fromMs)):1-smooth((t-p.fromMs)/(p.toMs-p.fromMs));break;}
 const arms=[],reaches=[];
 for(let i=0;i<2;i++){
  const shoulder=toW([root[0],root[1]+npc.shoulderOffsetsWorld[i][1]/S,npc.shoulderZWorld]);
  const rest=[root[0]*S+npc.restHandOffsetsWorld[i][0],root[1]*S+npc.restHandOffsetsWorld[i][1],npc.restHandZWorld];
  const grip=add(add(H,mul(T,26)),[0,D.handles.sideOffsetsWorld[i],0]),hand=add(rest,mul(sub(grip,rest),amount));
  const delta=sub(hand,shoulder),d=norm(delta),perp=[-delta[2],0,delta[0]],n=norm(perp),height=Math.sqrt(Math.max(0,24*24-d*d/4));
  const elbow=add(mul(add(shoulder,hand),.5),mul(perp,n?height/n:0));
  reaches.push({hand:i,distanceWorld:d,within48:d<=48,finitePerpendicular:n>0,blend:amount});
  arms.push(segment('upper-arm-'+i,shoulder,elbow,3),segment('forearm-'+i,elbow,hand,3),sphere('hand-'+i,hand,3));
 }return{arms,reaches,amount};
}
function handles(s){const theta=s.angleDegrees*Math.PI/180,T=[Math.cos(theta),0,Math.sin(theta)],H=pt(s.head);return D.handles.sideOffsetsWorld.map((y,i)=>segment('permanent-handle-'+i,add(add(H,mul(T,17)),[0,y,0]),add(add(H,mul(T,29)),[0,y,0]),2));}
const all={};for(const name of ['pre','core','post']){const q=structuredClone(B);q.motion.keyframes=name==='core'?B.motion.keyframes:D.clips[name].keyframes;const m=compileBellMotion(q.motion);all[name]={m,a:compileBellAssembly(q,m)};}
const sample=(name,t)=>{const {m,a}=all[name],s=sampleBellAssembly(a,t),r=roots(name,t),arms=armState(name,t,s.motion,r.npc);
 return{moving:[...s.components.map(comp),...handles(s.motion)],bodies:[body('npc-full40',r.npc,20,'half'),body('player-full44',r.player,22,r.layer)],...arms,roots:r,motion:s.motion};};
const records=[],record=(kind,name,t,c,o,detail={})=>{const key=[kind,name,c,o].join('/');let r=records.find(r=>r.key===key);if(r){r.count++;return;}records.push({key,kind,clip:name,firstTimeMs:t,component:c,obstacle:o,count:1,...detail});};
const intended=(c,o)=>c==='carriage-crossbar'&&o.startsWith('top-track-');
let intervals=0,refinements=0,checks=0,reachMax=0;
const exactWitnesses=[],contacts=[],minima={};
const staticsFor=name=>[...stationary,...extra,plate,...(name==='post'?[shaft]:[])];
const lowerTouch=(head,o)=>{
 if(!o.id.startsWith('bell-lower-band@'))return false;
 const p=head.centerW,radial=Math.hypot(p[0]-bc[0],p[1]-bc[1]);
 return p[2]>=280&&p[2]<=316&&radial>=R+20-1e-8;
};
// Retain real structural overlaps between new props and old frame separately.
for(const c of extra)for(const o of stationary){if(overlap(c.b,o.b)&&clearance(c,o)<-1e-8)record('new-prop-static-overlap','all',0,c.id,o.id);}
for(const name of ['pre','core','post']){
 const {m}=all[name],keys=m.keyframes,statics=staticsFor(name);let clipIntervals=0;
 for(let ki=1;ki<keys.length;ki++){
  const a=keys[ki-1],b=keys[ki],n=Math.ceil((b.timeMs-a.timeMs)/4),peak=1.5/(b.timeMs-a.timeMs);
  const speed=Math.abs(b.slideWorld-a.slideWorld)*peak+Math.abs(b.pivotHeightWorld-a.pivotHeightWorld)*peak+173*Math.abs(b.angleDegrees-a.angleDegrees)*Math.PI/180*peak;
  for(let j=0;j<n;j++){
   const lo=a.timeMs+(b.timeMs-a.timeMs)*j/n,hi=a.timeMs+(b.timeMs-a.timeMs)*(j+1)/n,mid=(lo+hi)/2,dt=(hi-lo)/2;
   const state=sample(name,mid),inflate=speed*dt;intervals++;clipIntervals++;
   for(const c of state.moving){const cb=pad(c.b,inflate);
    for(const o of statics){if(intended(c.id,o.id)||!overlap(cb,o.b))continue;checks++;
     const exact=clearance(c,o),lower=exact-inflate;
     if(lower>1e-8){refinements++;continue;}
     if(c.id==='head'&&o.id==='cradle-plate'&&c.centerW[2]-20>=D.cradle.plate.zWorld[1]-1e-8){
      // Exact head lower-Z on these constant-angle vertical segments never drops below the plate; extrema at keys.
      const sa=sampleBellMotion(m,lo),sb=sampleBellMotion(m,hi);
      if(Math.min(sa.head.z,sb.head.z)-20>=D.cradle.plate.zWorld[1]-1e-8){contacts.push({name,lo,hi,id:'head-cradle-support'});continue;}
     }
     if(c.id==='head'&&lowerTouch(c,o)&&name==='post'&&mid>=8200&&mid<=10000){
      const sa=sampleBellMotion(m,lo),sb=sampleBellMotion(m,hi),distance=Math.min(sa.head.x,sb.head.x)*S-bc[0];
      if(distance>=52-1e-8){contacts.push({name,lo,hi,id:'head-bell-external-touch'});continue;}
     }
     record('conservative-static-overlap',name,lo,c.id,o.id,{midpointClearanceWorld:exact,padWorld:inflate,
      status:exact< -1e-8?'exact-sphere-or-capsule-penetration':'conservative-box-unresolved'});
     if(exact< -1e-8&&exactWitnesses.length<32)exactWitnesses.push({name,timeMs:mid,c:c.id,o:o.id,penetrationWorld:-exact});
    }
    for(const body of state.bodies){if(!overlap(cb,body.b))continue;const exact=clearance(c,body);if(exact>inflate+1.6){refinements++;continue;}
     record('assembly-vs-body',name,lo,c.id,body.id,{midpointClearanceWorld:exact,padWorld:inflate,status:exact< -1e-8?'exact-sphere-or-capsule-penetration':'conservative-box-unresolved'});}
   }
   for(const r of state.reaches){reachMax=Math.max(reachMax,r.distanceWorld);if(!r.within48||!r.finitePerpendicular)record('arm-reach-fail',name,mid,'hand-'+r.hand,'shoulder',{distanceWorld:r.distanceWorld});}
   // Arms use endpoint/midpoint hulls plus a finite velocity bound per4ms,
   // except singular reach cases, which are retained above as failures.
   const ends=[sample(name,lo),sample(name,hi)];
   for(const [i,arm] of state.arms.entries()){
    const ab=pad(hull([arm.b,ends[0].arms[i].b,ends[1].arms[i].b]),2);
    for(const o of [...statics,...state.moving]){
     if(arm.id.startsWith('hand-')&&o.id==='permanent-handle-'+arm.id.slice(5)&&state.amount>0)continue;
     if(!overlap(ab,o.b))continue;let checkedArm=arm;
     if(arm.id.startsWith('forearm-')&&o.id==='permanent-handle-'+arm.id.slice(8)&&state.amount>0&&D.handles.distalGripContactZoneRadiusWorld){
      const [elbow,hand]=arm.points,delta=sub(elbow,hand),length=norm(delta),trim=D.handles.distalGripContactZoneRadiusWorld;
      checkedArm=segment(arm.id,elbow,add(hand,mul(delta,Math.min(1,trim/length))),arm.radiusWorld);
     }
     const exact=pairClearance(checkedArm,o);
     if(exact>2+inflate){refinements++;continue;}
     record('arm-envelope-overlap',name,lo,arm.id,o.id,{midpointClearanceWorld:exact,status:'finite-arm-envelope-unresolved'});
    }
   }
   if(overlap(state.bodies[0].b,state.bodies[1].b))record('actor-body-overlap',name,mid,'npc-full40','player-full44');
  }
 }
 console.log(`CLIP ${name} intervals=${clipIntervals} recordsSoFar=${records.length}`);
}
// Exact rectangle subtraction checks full route hulls, not just four corners.
const subtract=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2]),v=Math.min(a[1]+a[3],b[1]+b[3]);if(r<=x||v<=y)return[a];return[[a[0],a[1],x-a[0],a[3]],[r,a[1],a[0]+a[2]-r,a[3]],[x,a[1],r-x,y-a[1]],[x,v,r-x,a[1]+a[3]-v]].filter(b=>b[2]>1e-9&&b[3]>1e-9);};
const half=B.baseline.unit.layers.find(l=>l.id==='half'),routeResults=[];
for(const [who,route,h]of [['player',D.clips.post.playerPreparation.path,22/S],['npc',D.clips.post.npcPreparation.path,20/S]])for(let i=1;i<route.length;i++){
 const a=route[i-1],b=route[i],rect=[Math.min(a[0],b[0])-h,Math.min(a[1],b[1])-h,Math.abs(a[0]-b[0])+2*h,Math.abs(a[1]-b[1])+2*h];let rest=[rect];for(const f of half.floors)rest=rest.flatMap(r=>subtract(r,f.bounds));
 const bodyBox=rectZ(rect,[240,336]),hits=[...half.obstacles.map(o=>({id:o.id,b:rectZ(o.bounds,[240,680])})),...extra,shaft].filter(o=>overlap(bodyBox,o.b));
 routeResults.push({who,from:a,to:b,uncovered:rest,obstacles:hits.map(o=>o.id),ok:!rest.length&&!hits.length});
}
const stationarySlot=body('slot-player-stays',[963,596],22,'half'),s=sample('post',5600),slotFailures=s.moving.filter(c=>overlap(c.b,stationarySlot.b)).map(c=>c.id);
const assemblyJunctions={preEnd:sampleBellMotion(all.pre.m,5700),oldStart:sampleBellMotion(all.core.m,0),postStart:sampleBellMotion(all.post.m,0),oldEnd:sampleBellMotion(all.core.m,13300)};
const contactCounts={};for(const c of contacts)contactCounts[c.id]=(contactCounts[c.id]??0)+1;
const summary={schemaVersion:1,recordedAt:new Date().toISOString(),proposalSha256:hash(base+'bell-held-strike-v3.json'),baselineSha256:hash(base+'bell-mechanism-v2.json'),
 method:{intervalMaxMs:4,moving:'midpoint bound + maximum smoothstep derivative displacement per key interval; exact capsule/sphere-to-box refinement',
  arms:'finite IK sampled endpoints/midpoints and conservative2world pad; universal derivative bound not yet established => no continuous-arm PASS',
  shell:'conservative2degree angular cells and2world frustum slices; tangency separately proved on constantX,Z normal approach',
  actorMovement:'static full boxes at midpoint; unresolved moving-body cases retained, route hulls checked separately'},
 intervals,checks,refinements,recordCount:records.length,records,exactWitnesses,reachMaxWorld:reachMax,routeResults,
 headClearNotSafeCounterexample:{timePostMs:5000,player:[963,596],componentIds:slotFailures},contactCounts,assemblyJunctions,
 physicsVerified:false,skeletonVerified:false,productionApproved:false,userReview:'pending',artReview:'pending'};
const target=process.argv[2];if(target)fs.writeFileSync(root+target,JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({intervals,recordCount:records.length,records,exactWitnesses,reachMaxWorld:reachMax,routeResults,slotFailures,contactCounts},null,2));
