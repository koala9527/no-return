import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { compileBellCharacterProfile } from '../../../../tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7 } from '../../../../tools/lib/bell-sequence-v7.mjs';
import { compileBellPlayerV8, sampleBellPlayerV8 } from '../../../../tools/lib/bell-player-v8.mjs';
import { compileBellRescueV8, sampleBellRescueV8 } from '../../../../tools/lib/bell-rescue-v8.mjs';
export const dir='tasks/campaign-refactor/evidence/2026-12-01/';
export const load=p=>JSON.parse(fs.readFileSync(p));
export function setup(plan=load(dir+'bell-player-v8.json')) {
  const v7=load(dir+'bell-sequence-v7.json'),profile=compileBellCharacterProfile(load(v7.profileSource.path)),base=load(v7.baseSource.path);
  return compileBellPlayerV8(plan,compileBellSequenceV7(v7,profile,base),load(dir+'exterior-route-v1.json').proposal);
}
const environments=new WeakMap();
export function frameAt(g,t){if(!g.plan.environment?.required)return sampleBellPlayerV8(g,t);let e=environments.get(g);if(!e){e=compileBellRescueV8(load(dir+'bell-rescue-v8.json'),g.sequence.profile,g.sequence.plan,g.sequence.base);environments.set(g,e)}return sampleBellPlayerV8(g,t,sampleBellRescueV8(e,Math.max(0,Math.min(9000,t))));}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),at=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),clamp=t=>Math.max(0,Math.min(1,t));
export const W=(a,S)=>(a=Array.isArray(a)?a:[a.x,a.y,a.z],[a[0]*S,a[1]*S,a[2]]);
export const dist=(a,b)=>Math.hypot(...sub(a,b));
export function segmentDistance(a,b,c,d){const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),F=dot(v,w);const pairs=[[0,C?clamp(F/C):0],[1,C?clamp((B+F)/C):0],[A?clamp(-D/A):0,0],[A?clamp((B-D)/A):0,1]];const det=A*C-B*B;if(det>1e-12){const s=(B*F-C*D)/det,t=(A*F-B*D)/det;if(s>=0&&s<=1&&t>=0&&t<=1)pairs.push([s,t]);}return Math.min(...pairs.map(([s,t])=>dist(at(a,b,s),at(c,d,t))));}
export const pointBox=(p,b)=>Math.hypot(...p.map((v,i)=>Math.max(0,b.min[i]-v,v-b.max[i])));
export function segmentBox(a,b,box){const v=sub(b,a),cuts=[0,1];for(let i=0;i<3;i++)if(v[i])for(const edge of[box.min[i],box.max[i]]){const t=(edge-a[i])/v[i];if(t>0&&t<1)cuts.push(t)}cuts.sort((a,b)=>a-b);let best=Infinity;for(let j=1;j<cuts.length;j++){const lo=cuts[j-1],hi=cuts[j],mid=at(a,b,(lo+hi)/2);let A=0,B=0;for(let i=0;i<3;i++){const edge=mid[i]<box.min[i]?box.min[i]:mid[i]>box.max[i]?box.max[i]:null;if(edge!==null){A+=v[i]**2;B+=v[i]*(a[i]-edge)}}for(const t of[lo,hi,...(A?[Math.max(lo,Math.min(hi,-B/A))]:[])])best=Math.min(best,pointBox(at(a,b,t),box));}return best;}
const wb=(c,S)=>({min:W(c.bounds.min,S),max:W(c.bounds.max,S)}),line=(c,S)=>c.from?[W(c.from,S),W(c.to,S)]:c.lines?.length?[W(c.lines[0][0],S),W(c.lines[0][1],S)]:c.center?[W(c.center,S),W(c.center,S)]:null;
export const overlap=(a,b)=>a.min.every((v,i)=>v<b.max[i]-1e-8&&a.max[i]>b.min[i]+1e-8);
export function gap(a,b,S){const la=line(a,S),lb=line(b,S);if(la&&lb&&Number.isFinite(a.radiusWorld)&&Number.isFinite(b.radiusWorld))return segmentDistance(...la,...lb)-a.radiusWorld-b.radiusWorld;
  if(la&&Number.isFinite(a.radiusWorld))return segmentBox(...la,wb(b,S))-a.radiusWorld;
  if(lb&&Number.isFinite(b.radiusWorld))return segmentBox(...lb,wb(a,S))-b.radiusWorld;
  if(!overlap(a.bounds,b.bounds))return 0;return -Math.min(...a.bounds.min.map((v,i)=>(Math.min(a.bounds.max[i],b.bounds.max[i])-Math.max(v,b.bounds.min[i]))*(i<2?S:1)));
}
const subtract=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),r=Math.min(a[0]+a[2],b[0]+b[2]),z=Math.min(a[1]+a[3],b[1]+b[3]);if(x>=r||y>=z)return[a];return[[a[0],a[1],a[2],y-a[1]],[a[0],z,a[2],a[1]+a[3]-z],[a[0],y,x-a[0],z-y],[r,y,a[0]+a[2]-r,z-y]].filter(a=>a[2]>1e-9&&a[3]>1e-9)};
export function inspect(g,f){const S=g.worldPerImage,failures=[],contact=[],floor=g.sequence.plan.motion.floor;
 const surface=y=>240*Math.max(0,Math.min(1,(652-y)/44));
 const solids=[...f.scene.components.filter(c=>c.id!==f.sheath.id),...f.scene.staticComponents,...f.scene.supportComponents];
 const terrain=c=>/slab|ground-plane/.test(c.id);
 const layer=g.unit.layers.find(l=>l.id===f.player.layerId),box=f.player.movementEnvelope,b=[box.min[0],box.min[1],box.max[0]-box.min[0],box.max[1]-box.min[1]];
 let remainder=[b];for(const q of layer.floors)remainder=remainder.flatMap(r=>subtract(r,q.bounds));if(remainder.length)failures.push({kind:'full44-unsupported',remaining:remainder.slice(0,2)});
 for(const o of layer.obstacles){const[x,y,w,h]=o.bounds;if(b[0]<x+w&&b[0]+b[2]>x&&b[1]<y+h&&b[1]+b[3]>y)failures.push({kind:'full44-static-foot',other:o.id})}
 if(overlap(box,f.scene.character.movementEnvelope))failures.push({kind:'player44-npc40-reservation'});
 for(const d of f.player.diagnostics)failures.push({kind:'IK',...d});
 for(const c of f.player.components){for(const s of solids){if(terrain(s))continue;if(!overlap(c.bounds,s.bounds))continue;const q=gap(c,s,S);if(q< -1e-6)failures.push({kind:'body-component',body:c.id,other:s.id,shape:s.shape,gap:q});}
  for(const s of f.scene.character.components){if(!overlap(c.bounds,s.bounds))continue;const q=gap(c,s,S);if(q< -1e-6)failures.push({kind:'body-NPC',body:c.id,other:s.id,gap:q});}
 }
 for(const c of f.player.components){if(!overlap(c.bounds,f.sheath.bounds))continue;const q=gap(c,f.sheath,S);if(q< -1e-6)failures.push({kind:'body-sheath',body:c.id,gap:q});}
 for(const s of solids){if(terrain(s)||!overlap(f.sheath.bounds,s.bounds))continue;
  if(s.shape==='box-with-bore'&&f.timeMs>=6400){const b=s.bore,q=b.radiusWorld-(Math.hypot((f.sheath.grip[1]-b.centerYZ[0])*S,f.sheath.grip[2]-b.centerYZ[1])+1);if(q< -1e-7||Math.max(f.sheath.bounds.min[0],s.bounds.min[0])<b.xRange[0]-1e-7||Math.min(f.sheath.bounds.max[0],s.bounds.max[0])>b.xRange[1]+1e-7)failures.push({kind:'bore-material',other:s.id,gap:q});continue;}
  const q=gap(f.sheath,s,S);if(q< -1e-6)failures.push({kind:'sheath-component',other:s.id,gap:q});
 }
 for(const c of f.scene.character.components){if(!overlap(f.sheath.bounds,c.bounds))continue;const q=gap(f.sheath,c,S);if(q< -1e-6)failures.push({kind:'sheath-NPC',body:c.id,gap:q});}
 const hand=f.player.hands.find(c=>c.id===f.grip.handId),gripGap=dist(W(hand.from,S),W(f.sheath.grip,S))-4;
 if(f.grip.held&&Math.abs(gripGap)>1e-6)failures.push({kind:'grip-gap',gap:gripGap});
 for(const foot of f.player.feet){const bottom=foot.vertices.filter((_,i)=>i%2===0),gaps=bottom.map(v=>v[2]-surface(v[1]));if(gaps.some(v=>v< -1e-6))failures.push({kind:'foot-floor',foot:foot.id,minGap:Math.min(...gaps)});}
 return{failures,gripGap};
}
export function audit(g,step=20){let frames=0,failedFrames=0,first={},minima={},counts={},boundaryJumps=[];for(let t=0;t<=9000;t+=step){let r;try {r=inspect(g,frameAt(g,t));} catch(e){r={failures:[{kind:'sample-exception',message:e.message}]};}frames++;if(r.failures.length)failedFrames++;for(const h of r.failures){const key=[h.kind,h.body??'',h.other??'',h.id??''].join('/');counts[key]=(counts[key]??0)+1;first[key]??={t,...h};if(h.gap!==undefined&&(!minima[key]||h.gap<minima[key].gap))minima[key]={t,...h};}}
 const boundaries=[...new Set([...g.plan.roots,...g.plan.poses].map(k=>k.timeMs).concat([5500,6100,6400,7300,8100,9000]))];
 for(const t of boundaries){try{const a=frameAt(g,t-1e-4),b=frameAt(g,t+1e-4);const jumps=a.player.components.map((c,i)=>({id:c.id,d:Math.max(dist(W(c.bounds.min,g.worldPerImage),W(b.player.components[i].bounds.min,g.worldPerImage)),dist(W(c.bounds.max,g.worldPerImage),W(b.player.components[i].bounds.max,g.worldPerImage)))})).filter(j=>j.d>.01);if(jumps.length)boundaryJumps.push({t,jumps});}catch(e){boundaryJumps.push({t,error:e.message})}}
 return{frames,failedFrames,first,minima,counts,boundaryJumps,sourceHash:createHash('sha256').update(fs.readFileSync('tools/lib/bell-player-v8.mjs')).digest('hex'),productionApproved:false};}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/bell-player-v8-audit.mjs')){const run=process.argv[2];if(!/^bell-player-v8-run-\d{3}$/.test(run??''))throw Error('fresh run prefix required');const p=load(dir+'bell-player-v8.json'),g=setup(p),r=audit(g);fs.writeFileSync(dir+run+'.json',JSON.stringify(r,null,2)+'\n',{flag:'wx'});for(const[suffix,file]of[['-plan.json',dir+'bell-player-v8.json'],['-module.mjs','tools/lib/bell-player-v8.mjs']])fs.copyFileSync(file,dir+run+suffix,fs.constants.COPYFILE_EXCL);console.log(JSON.stringify({frames:r.frames,failedFrames:r.failedFrames,first:r.first,boundaryJumps:r.boundaryJumps},null,2));process.exitCode=r.failedFrames||r.boundaryJumps.length?1:0;}
