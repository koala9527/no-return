import fs from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from './lib/bell-held-geometry.mjs';

// Main-agent conservative audit, separate from the module's independent tests.
// It deliberately cannot certify the unconnected pillar, limbs or support gait.
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),base='tasks/campaign-refactor/evidence/2026-12-01/';
const target=process.argv[2];
if(!target||!target.startsWith(base)||!target.endsWith('.json'))throw Error('Provide a fresh evidence JSON path');
const dest=resolve(root,target);if(!relative(resolve(root,base),dest)||relative(resolve(root,base),dest).startsWith('..'))throw Error('Output escape');
if(fs.existsSync(dest))throw Error('Refusing to overwrite evidence');
const bindings=[],read=p=>{const b=fs.readFileSync(resolve(root,p));bindings.push({path:p,sha256:createHash('sha256').update(b).digest('hex')});return b;};
const P=JSON.parse(read(base+'bell-held-strike-v4.json')),B=JSON.parse(read(base+'bell-mechanism-v2.json'));
for(const p of ['tools/lib/bell-held-geometry.mjs','tools/lib/bell-impact-law.mjs','tools/lib/bell-assembly-study.mjs','tools/lib/bell-mechanism-study.mjs','tools/verify-bell-held-geometry.mjs'])read(p);
const G=compileBellHeldGeometry(P,B),S=G.worldPerImage,w=p=>[p[0]*S,p[1]*S,p[2]],v=p=>[p.x*S,p.y*S,p.z];
const pad=(b,r)=>({min:b.min.map(x=>x-r),max:b.max.map(x=>x+r)}),overlap=(a,b)=>a.min.every((x,i)=>x<b.max[i]-1e-8&&a.max[i]>b.min[i]+1e-8);
const pointGap=(p,b)=>Math.hypot(...p.map((x,i)=>Math.max(b.min[i]-x,0,x-b.max[i])));
function segmentBoxDistance(a,b,box){
 const d=b.map((x,i)=>x-a[i]),cuts=[0,1];
 for(let i=0;i<3;i++)if(d[i])for(const q of [box.min[i],box.max[i]]){const t=(q-a[i])/d[i];if(t>0&&t<1)cuts.push(t);}
 cuts.sort((a,b)=>a-b);let best=Infinity;
 const at=t=>a.map((x,i)=>x+t*d[i]),score=t=>{best=Math.min(best,pointGap(at(t),box));};
 for(let j=1;j<cuts.length;j++){const lo=cuts[j-1],hi=cuts[j],m=at((lo+hi)/2);let A=0,C=0;
  for(let i=0;i<3;i++){const q=m[i]<box.min[i]?box.min[i]:m[i]>box.max[i]?box.max[i]:null;if(q!==null){A+=d[i]*d[i];C+=d[i]*(a[i]-q);}}
  score(lo);score(hi);if(A)score(Math.max(lo,Math.min(hi,-C/A)));
 }return best;
}
function descriptor(c){return{...c,b:{min:w(c.bounds.min),max:w(c.bounds.max)},
 centerW:c.center?v(c.center):null,points:['capsule','capsule-bound'].includes(c.shape)?c.lines[0].map(v):null};}
function lowerClearance(c,o){
 if(c.centerW)return pointGap(c.centerW,o.b)-c.radiusWorld;
 if(c.points)return segmentBoxDistance(c.points[0],c.points[1],o.b)-c.radiusWorld;
 return Math.hypot(...c.b.min.map((x,i)=>Math.max(0,x-o.b.max[i],o.b.min[i]-c.b.max[i])));
}
const rbox=(id,b,z)=>descriptor({id,shape:'box',bounds:{min:[b[0],b[1],z[0]],max:[b[0]+b[2],b[1]+b[3],z[1]]}});
const cheek=rbox('retained-slot-cheek',P.externalSlot.cheek.bounds,P.externalSlot.cheek.zWorld),shaft=P.externalSlot.retainedShaft;
const sb={min:shaft.from.map((x,i)=>Math.min(x,shaft.to[i])-(i<2?shaft.radiusWorld/S:shaft.radiusWorld)),max:shaft.from.map((x,i)=>Math.max(x,shaft.to[i])+(i<2?shaft.radiusWorld/S:shaft.radiusWorld))};
const retained=descriptor({id:'retained-slot-shaft',shape:'capsule',bounds:sb,lines:[[Object.fromEntries(['x','y','z'].map((k,i)=>[k,shaft.from[i]])),Object.fromEntries(['x','y','z'].map((k,i)=>[k,shaft.to[i]]))]],radiusWorld:shaft.radiusWorld});
const records=new Map();let intervals=0,refinements=0,possiblePairs=0;
function record(clip,lo,hi,c,o,clearance,inflation,kind){const key=[clip,c.id,o.id,kind].join('/');let rec=records.get(key);
 if(!rec){rec={clip,component:c.id,obstacle:o.id,kind,firstIntervalMs:[lo,hi],count:0,minimumSampleClearanceWorld:clearance,maximumInflationWorld:inflation};records.set(key,rec);}
 rec.count++;rec.minimumSampleClearanceWorld=Math.min(rec.minimumSampleClearanceWorld,clearance);rec.maximumInflationWorld=Math.max(rec.maximumInflationWorld,inflation);
}
const smooth=u=>(u=Math.max(0,Math.min(1,u)),u*u*(3-2*u));
const firstRoute=B.routes.player.segments[0];
// The sole route with explicit constant-surface-speed semantics is straight
// and lies entirely on one planar ramp. Linear XY then means linear 3D length.
if(firstRoute.id!=='ascend-after-carriage-recedes'||!firstRoute.speedMeaning.startsWith('constant surface arc-length')
 ||JSON.stringify(firstRoute.path)!=='[[949,646],[949,616]]'||B.motion.floor.rampTopY!==608||B.motion.floor.stairBottomY!==652)throw Error('Re-audit constant surface route mapping');
const constantRoute=q=>q===firstRoute;
function pathAt(path,u,constant=false){const lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));let d=lengths.reduce((a,b)=>a+b,0)*(constant?Math.max(0,Math.min(1,u)):smooth(u));for(let i=0;i<lengths.length;i++){if(d<=lengths[i]||i===lengths.length-1)return path[i].map((x,j)=>x+(path[i+1][j]-x)*d/lengths[i]);d-=lengths[i];}return path[0];}
function coreRoot(t){let p=[949,646];for(const q of B.routes.player.segments){if(t<q.startMs)break;p=pathAt(q.path,(t-q.startMs)/(q.endMs-q.startMs),constantRoute(q));if(t<=q.endMs)break;}return p;}
const sample=(clip,t)=>{const p=clip==='core'?coreRoot(t):null;return sampleBellHeldGeometry(G,clip,t,p?{playerRoot:p,playerLayerId:p[1]<602?'half':'stair'}:{});};
const pathRate=r=>r.path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-r.path[i][0],p[1]-r.path[i][1]),0)*S*1.5/(r.toMs-r.fromMs);
function assemblyRate(clip,t){
 if(clip==='post'&&t>=G.impact.startMs&&t<=G.impact.holdUntilMs)return t<=G.impact.endMs?G.impact.law.bounds.maxSpeedWorldPerSecond/1000:0;
 const ks=G.clips[clip].motion.keyframes;const i=ks.findIndex((a,i)=>i+1<ks.length&&t>=a.timeMs&&t<=ks[i+1].timeMs);if(i<0)return 0;
 const a=ks[i],b=ks[i+1],f=1.5/(b.timeMs-a.timeMs);
 return f*(Math.abs(b.slideWorld-a.slideWorld)+Math.abs(b.pivotHeightWorld-a.pivotHeightWorld)+173*Math.PI/180*Math.abs(b.angleDegrees-a.angleDegrees));
}
function bodyRate(clip,t,id){
 if(id.startsWith('npc'))return clip==='post'&&t>=7600&&t<=9200?G.impact.law.bounds.maxSpeedWorldPerSecond/1000:0;
 if(clip==='post')return t<=2400?pathRate(P.clips.post.playerPreparation):0;
 if(clip==='core'){const r=B.routes.player.segments.find(s=>t>=s.startMs&&t<=s.endMs);return r?pathRate({...r,fromMs:r.startMs,toMs:r.endMs})/(constantRoute(r)?1.5:1):0;}return 0;
}
const touching={headCradle:0,carriageTrack:0};
for(const clip of ['pre','core','post']){
 const points=new Set([0,G.clips[clip].durationMs,...G.clips[clip].motion.keyframes.map(k=>k.timeMs)]);
 if(clip==='post')for(const t of [1200,2400,7600,8400,9200,9400])points.add(t);
 if(clip==='core')for(const r of B.routes.player.segments){points.add(r.startMs);points.add(r.endMs);}
 const cuts=[...points].sort((a,b)=>a-b);
 for(let k=1;k<cuts.length;k++){const count=Math.ceil((cuts[k]-cuts[k-1])/4);
  for(let j=0;j<count;j++){
   const lo=cuts[k-1]+(cuts[k]-cuts[k-1])*j/count,hi=cuts[k-1]+(cuts[k]-cuts[k-1])*(j+1)/count,t=(lo+hi)/2,half=(hi-lo)/2;
   const s=sample(clip,t),inflation=assemblyRate(clip,t)*half;intervals++;
   const obs=[...s.staticComponents,...s.supportComponents,...s.fixedComponents].map(descriptor);obs.push(cheek);if(clip==='post')obs.push(retained);
   for(const c of [...s.components,...s.handles].map(descriptor)){
    const cb=pad(c.b,inflation);
    for(const o of obs){if(!overlap(cb,o.b))continue;
     if(c.id==='carriage-crossbar'&&o.id.startsWith('top-track-')){touching.carriageTrack++;continue;}
     const gap=lowerClearance(c,o);if(gap>inflation+1e-8){refinements++;continue;}
     if(c.id==='head'&&o.id==='cradle-plate'){
      // For any angle in these clips, headZ>=301.273...; constant-angle
      // lowering reaches the authored cradle tangent but never passes it.
      const endpoints=[sample(clip,lo).motion.head.z,sample(clip,hi).motion.head.z];
      if(Math.min(...endpoints,c.centerW[2])-20>=o.b.max[2]-1e-8&&assemblyRate(clip,t)===0){touching.headCradle++;continue;}
     }
     possiblePairs++;
     const exact=o.shape==='box'&&(c.centerW||c.points)&&gap< -1e-8;
     record(clip,lo,hi,c,o,gap,inflation,exact?'sampled-exact-shape-box-penetration':'conservative-possible-contact');
    }
    for(const body of s.bodies.map(descriptor)){
     // Full half-layer envelope conservatively retains both deck and raised
     // plate heights. It is not a solved support or foot penetration model.
     if(body.layerId==='half'){body.b.min[2]=240;body.b.max[2]=336;}
     const speed=bodyRate(clip,t,body.id),bodyInflation=speed*half*(1+240/(44*S)),bb=pad(body.b,bodyInflation);
     if(!overlap(cb,bb))continue;const gap=lowerClearance(c,body);if(gap>inflation+bodyInflation+1e-8){refinements++;continue;}
     record(clip,lo,hi,c,body,gap,inflation+bodyInflation,(c.centerW||c.points)&&gap< -1e-8?'sampled-shape-body-envelope-overlap':'continuous-body-envelope-unresolved');
    }
   }
  }
 }
 console.log(JSON.stringify({clip,intervals,groups:records.size}));
}
const report={schemaVersion:1,at:new Date().toISOString(),status:'CANDIDATE_WITH_UNRESOLVED_GEOMETRY_AND_INTERFACES',sourceBindings:bindings,
 method:{intervalMaxMs:4,assembly:'split at all keys/impact boundaries; midpoint inflated by smoothstep scalar derivative bounds + 173world angular bound, or analytic impact max speed',
 body:'full40/44, moving body derivative bounds; stair floor Lipschitz inflation; conservative half floor240..336',
 shape:'sphere/capsule distance to containing AABB is separation proof only; penetration is exact solely when obstacle is an actual box',
 arms:'NOT scanned/certified continuously; independent finite-arm review remains required',corePlayer:'first straight ramp leg follows explicit source constant-surface-speed; other XY paths are auditor-assumed smoothstep because source gives no interpolation; none is input replay',postNpc:'inactive preparation remains unconnected; default operating root and following root explicitly hypothetical',
 tangency:'strict overlaps exceed1e-8world; static tangencies may be excluded before recording. namedContactCounts counts broad-phase exemptions, not exact contacts'},
 routeTimeMapping:{correctedFirstLeg:firstRoute.id,constantSurfaceSpeedWorldPerSecond:Math.hypot(30*S,30*240/44)/1.4,quarterTimePosition:coreRoot(4200),halfTimePosition:coreRoot(4550),threeQuarterTimePosition:coreRoot(4900),otherLegInterpolation:'auditor-assumed smoothstep; source does not specify'},
 intervals,refinements,possiblePairs,groups:[...records.values()],namedContactCounts:touching,
 limitations:['No component-component self-collision or new fixed-prop-vs-fixed-prop global certificate.',
 'No actor-vs-fixed-environment or actor-vs-actor scan. Route and body-support checks belong to independent return audit, which retains failures.',
 'Curved shell, guide cells, flat cylinders and shaft retain bounding candidates; independent exact witnesses are separate.',
 'Pillar17/15 rig and held24/24 rig do not stitch. Plate stepping, direct lap release and grounded support remain unsolved.',
 'No human approval, production physics, audio, full gameplay or M01-M04 acceptance.'],
 integrationBlocked:true,productionApproved:false,userReview:'pending',artReview:'pending'};
fs.writeFileSync(dest,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({path:target,intervals,groups:report.groups.length,exactShapeBoxGroups:report.groups.filter(g=>g.kind==='sampled-exact-shape-box-penetration').length}));
