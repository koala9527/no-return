import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compileBellCharacterProfile } from '../../tools/lib/bell-character-profile.mjs';
import { compileBellSequenceV7, sampleBellSequenceV7 } from '../../tools/lib/bell-sequence-v7.mjs';
import { compileBellRescueV8, sampleBellRescueV8 } from '../../tools/lib/bell-rescue-v8.mjs';

// Independent targeted finite geometry and interface checks. No dynamics,
// browser, original movement-resolver acceptance or continuous sweep claim.
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIR = 'tasks/campaign-refactor/evidence/2026-12-01/';
const read = name => JSON.parse(fs.readFileSync(ROOT + DIR + name + '.json'));
const plan = read('bell-rescue-v8'), rawProfile = read('bell-character-profile-v6');
const v7 = read('bell-sequence-v7'), base = read('direct-release-v6');
const profile = compileBellCharacterProfile(rawProfile), model = compileBellRescueV8(plan, profile, v7, base);
const old = compileBellSequenceV7(v7, profile, base), S = plan.worldPerImage, E = 1e-6;
const xyz = p => Array.isArray(p) ? p : [p.x, p.y, p.z];
const W = p => (p = xyz(p), [p[0] * S, p[1] * S, p[2]]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = a => Math.hypot(...a), dist = (a, b) => norm(sub(W(a), W(b)));
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const near = (a, b, why, eps = E) => assert.ok(Number.isFinite(a) && Math.abs(a-b) <= eps, `${why}: ${a} != ${b}`);
const clamp = x => Math.min(1, Math.max(0, x));
const sample = t => sampleBellRescueV8(model, t);
const list = f => [...f.components, ...f.staticComponents, ...f.supportComponents];
const steps = [...model.walks.flatMap(w => w.steps), ...model.carry.steps];
const cuts = [...new Set([9000, 47000, ...plan.phases.flatMap(p => [p.fromMs, p.toMs]),
  ...plan.motion.keyframes.filter(k => k.timeMs >= 9000).map(k => k.timeMs), ...steps.flatMap(s => [s.fromMs,s.toMs])])].sort((a,b)=>a-b);
const times = [...new Set([...cuts, ...steps.flatMap(s => [.06,.12,.5,.88,.94].map(q => s.fromMs+(s.toMs-s.fromMs)*q)),
  ...plan.phases.map(p => (p.fromMs+p.toMs)/2), 25980,26000,16037,22873,33327])].sort((a,b)=>a-b);
const frames = times.map(sample);
const noErrors = (errors, why) => assert.equal(errors.length, 0, `${why}: ${JSON.stringify(errors.slice(0,5))}; count=${errors.length}`);
function pointSegment(p,a,b) {
  const v=sub(b,a), q=dot(v,v) ? clamp(dot(sub(p,a),v)/dot(v,v)) : 0;
  return norm(sub(p,add(a,mul(v,q))));
}
// Minimum of squared distance to a box: piecewise quadratics between slab cuts.
function segmentBox(a,b,lo,hi) {
  const v=sub(b,a), ts=[0,1];
  for(let i=0;i<3;i++) if(v[i]) for(const edge of [lo[i],hi[i]]) {const t=(edge-a[i])/v[i];if(t>0&&t<1)ts.push(t);}
  ts.sort((a,b)=>a-b);let best=Infinity;
  for(let j=1;j<ts.length;j++) {
    const l=ts[j-1],h=ts[j],m=(l+h)/2;let A=0,B=0;
    for(let i=0;i<3;i++){const x=a[i]+m*v[i],edge=x<lo[i]?lo[i]:x>hi[i]?hi[i]:null;if(edge!==null){A+=v[i]**2;B+=v[i]*(a[i]-edge);}}
    for(const t of [l,h,...(A?[Math.max(l,Math.min(h,-B/A))]:[])]) best=Math.min(best,Math.hypot(...a.map((x,i)=>Math.max(lo[i]-x-t*v[i],0,x+t*v[i]-hi[i]))));
  }return best;
}
function boxVertices(b){return [b.min[0],b.max[0]].flatMap(x=>[b.min[1],b.max[1]].flatMap(y=>[b.min[2],b.max[2]].map(z=>W([x,y,z]))));}
function footBasis(foot){const v=foot.vertices.map(W), edges=[sub(v[4],v[0]),sub(v[2],v[0]),sub(v[1],v[0])];return {v,origin:v[0],lengths:edges.map(norm),axes:edges.map(e=>mul(e,1/norm(e)))};}
// SAT for the actual finite foot parallelepiped and an axis-aligned box.
function separatedFootBox(foot,b){const a=footBasis(foot),v=boxVertices(b),unit=[[1,0,0],[0,1,0],[0,0,1]];
  return [...a.axes,...unit,...a.axes.flatMap(x=>unit.map(y=>cross(x,y)))].some(axis=>{
    if(norm(axis)<1e-12)return false;axis=mul(axis,1/norm(axis));const x=a.v.map(p=>dot(p,axis)),y=v.map(p=>dot(p,axis));
    return Math.max(...x)<=Math.min(...y)+E||Math.max(...y)<=Math.min(...x)+E;
  });
}
function footCapsuleGap(foot,c){const b=footBasis(foot),local=p=>b.axes.map(a=>dot(sub(W(p),b.origin),a));
  return segmentBox(local(c.from),local(c.to),[0,0,0],b.lengths)-c.radiusWorld;
}
// Use output finite support solids, not the sampler's support diagnostics.
function surfaceAt(frame,x,y){const hits=[];
  for(const c of frame.supportComponents){if(c.id==='v6-seat-pan'||x<c.bounds.min[0]-E||x>c.bounds.max[0]+E||y<c.bounds.min[1]-E||y>c.bounds.max[1]+E)continue;
    if(c.shape==='ramp-prism'){const a=c.vertices[1],b=c.vertices[3];hits.push(a[2]+(b[2]-a[2])*(y-a[1])/(b[1]-a[1]));}
    else hits.push(c.bounds.max[2]);
  }return hits.length?Math.max(...hits):null;
}
function soleGrid(foot){const o=foot.vertices[0];
  const x=sub(foot.vertices[4],o),y=sub(foot.vertices[2],o);
  return [0,.25,.5,.75,1].flatMap(u=>[0,.25,.5,.75,1].map(v=>add(o,add(mul(x,u),mul(y,v)))));
}
// Axisymmetric finite material -> exact 2D meridian polygon distance for a point.
function shellDistance(point,c){const p=W(point),rho=Math.hypot(p[0]-c.centerImage[0]*S,p[1]-c.centerImage[1]*S),q=[rho,p[2]];
  const out=Array.isArray(c.outerRadiusWorld)?c.outerRadiusWorld:[c.outerRadiusWorld,c.outerRadiusWorld];
  const inn=Array.isArray(c.innerRadiusWorld)?c.innerRadiusWorld:[c.innerRadiusWorld,c.innerRadiusWorld];
  const poly=[[inn[0],c.zWorld[0]],[out[0],c.zWorld[0]],[out[1],c.zWorld[1]],[inn[1],c.zWorld[1]]];
  let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
  return inside?0:Math.min(...poly.map((a,i)=>pointSegment(q,a,poly[(i+1)%poly.length])));
}

test('v8 preserves the v7 motion/body prefix but installs the changed environment and key from time zero',()=>{
  const zero=sample(0),expected=sampleBellSequenceV7(old,9000),ids=list(expected).map(c=>c.id).sort();
  for(const t of [0,800,1600,4006.9462403704556,5500,7300,9000]){
    const f=sample(t),o=sampleBellSequenceV7(old,t);assert.deepEqual(f.motion,o.motion);assert.deepEqual(f.character,o.character);
    assert.deepEqual(f.components.filter(c=>c.id!==plan.key.id),o.components);assert.deepEqual(f.staticComponents,zero.staticComponents);
    assert.ok(f.components.some(c=>c.id===plan.key.id));
  }
  for(const f of frames){const all=list(f);assert.equal(all.length,336);assert.equal(new Set(all.map(c=>c.id)).size,336);
    assert.deepEqual(all.filter(c=>c.id!==plan.key.id).map(c=>c.id).sort(),ids);
    assert.equal(f.productionApproved,false);assert.equal(f.player.mustReplaceWithParfitFinitePose,true);assert.equal(f.rescue.key.catchApproved,false);
  }
  assert.equal(zero.staticComponents.find(c=>c.id==='bell-lower-band').centerImage[0],949);
  assert.equal(zero.staticComponents.find(c=>c.id==='bell-yoke-crossbar').from[2],554);
});

test('all step/phase/9000ms boundaries preserve actual joints, all foot vertices and mechanism endpoints',()=>{
  const errors=[];
  for(const t of cuts){const a=sample(t-.001),b=sample(t+.001),pairs=[...Object.keys(a.character.joints).map(k=>[k,a.character.joints[k],b.character.joints[k]]),
    ...a.character.feet.flatMap((f,i)=>f.vertices.map((p,j)=>[`${f.id}/v${j}`,p,b.character.feet[i].vertices[j]])),['head',a.motion.head,b.motion.head],['pivot',a.motion.pivot,b.motion.pivot]];
    for(const [id,x,y] of pairs)if(dist(x,y)>.02)errors.push({t,id,jumpWorld:dist(x,y)});
  }noErrors(errors,'boundary position jump');
});

test('fixed limb/foot dimensions and actual IK endpoints survive the new gait',()=>{
  for(const f of frames){assert.equal(f.character.targetsReachable,true,`${f.timeMs} unreachable`);
    for(const l of f.character.limbs){const lengths=l.id.startsWith('arm')?[20,18]:[24,32];near(dist(l.start,l.middle),lengths[0],l.id);near(dist(l.middle,l.end),lengths[1],l.id);near(dist(l.end,l.requested),0,'actual/requested endpoint');}
    for(const foot of f.character.feet){const b=footBasis(foot);b.lengths.forEach((v,i)=>near(v,[14,7,4][i],'finite foot dimension'));
      for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)near(dot(b.axes[i],b.axes[j]),0,'foot orthogonality');}
    near((f.character.movementEnvelope.max[0]-f.character.movementEnvelope.min[0])*S,40,'unchanged movement width');
  }
});

test('finite soles have support from actual deck/plate/ramp solids; no center-only support shortcut',()=>{
  const errors=[];
  for(const f of frames){let supported=0;for(const foot of f.character.feet){const gaps=soleGrid(foot).map(p=>{const z=surfaceAt(f,p[0],p[1]);return z===null?null:p[2]-z;});
    if(gaps.some(x=>x!==null&&x<-E))errors.push({t:f.timeMs,foot:foot.id,minGap:Math.min(...gaps.filter(x=>x!==null))});
    if(gaps.every(x=>x!==null&&Math.abs(x)<E))supported++;
  }if(!supported)errors.push({t:f.timeMs,noSupportedFoot:true});}noErrors(errors,'sole material support');
  const prisms=sample(0).supportComponents.filter(c=>c.shape==='ramp-prism');assert.equal(prisms.length,70);
  for(const c of prisms)for(const v of c.vertices)for(let i=0;i<3;i++)assert.ok(v[i]>=c.bounds.min[i]-E&&v[i]<=c.bounds.max[i]+E,'prism bounds contain material');
});

test('full finite feet clear the retained sheath, rest and receiver, including the old 25980/26000ms witnesses',()=>{
  const errors=[];
  for(const f of frames){for(const foot of f.character.feet){for(const c of [f.slot.receiver,f.slot.rest])if(!separatedFootBox(foot,c.bounds))errors.push({t:f.timeMs,foot:foot.id,part:c.id,kind:'outer-box-not-separated'});
    const gap=footCapsuleGap(foot,f.slot.sheath);if(gap<-E)errors.push({t:f.timeMs,foot:foot.id,part:f.slot.sheath.id,gap});}}
  noErrors(errors,'foot versus slot material');
});

test('pillar/palm/handle contact uses actual finite hands, without a whole-forearm exemption',()=>{
  const errors=[];
  for(const f of frames){const t=f.timeMs;
    if(t>=16000&&t<=18000){const hand=f.character.hands[0],column=f.staticComponents.find(c=>c.id===plan.character.pillarId),p=W(hand.center),lo=W(column.bounds.min),hi=W(column.bounds.max);
      near(Math.hypot(...p.map((v,i)=>Math.max(lo[i]-v,0,v-hi[i]))),hand.radiusWorld,'actual palm/column tangent');}
    if(t<22900||t>33300)continue;
    near(dist(f.character.hands[0].center,f.motion.head),23,'actual cradle palm/head');
    const h=f.handles[0];near(pointSegment(W(f.character.hands[1].center),W(h.from),W(h.to)),5,'actual handle palm');
    for(const l of f.character.components.filter(c=>c.id.startsWith('upper-arm')||c.id.startsWith('forearm'))){
      for(const p of [l.from,l.to]){const gap=pointSegment(W(p),W(h.from),W(h.to))-l.radiusWorld-h.radiusWorld;if(gap<-E)errors.push({t,limb:l.id,gap});}
    }
  }noErrors(errors,'actual finite arm endpoint intersects handle');
});

test('same head does not enter any bell shell section; contact is finite tangency, not a sound/impact event',()=>{
  const errors=[];
  for(const f of frames){for(const c of f.staticComponents.filter(c=>['bell-lower-band','bell-shoulder','bell-crown'].includes(c.id))){const gap=shellDistance(f.motion.head,c)-20;
    if(gap<-E)errors.push({t:f.timeMs,part:c.id,gap});if(c.id==='bell-lower-band'&&f.timeMs>=27900&&f.timeMs<=28300)near(gap,0,'actual finite bell contact');}
    assert.equal(f.rescue.contact.soundOrDamageEmitted,false);near(dist(f.motion.head,f.motion.pivot),140,'same rope center length');
  }noErrors(errors,'head/finite bell material');
  for(const t of [27900,28300]){const a=sample(t-.01),b=sample(t+.01);assert.ok(dist(a.motion.head,b.motion.head)/.00002<.01,'smooth endpoint is not finite incoming strike');}
});

test('outbound/reverse carry moves the same assembly and keeps slot material fixed',()=>{
  const a=sample(23900),ids=a.components.filter(c=>![plan.key.id,a.slot.sheath.id].includes(c.id)).map(c=>c.id);
  for(const t of [24471,25123,26000,27491,27900,29077,31033,32300]){const b=sample(t),delta=sub(W(b.motion.pivot),W(a.motion.pivot));
    for(const id of ids){const x=a.components.find(c=>c.id===id),y=b.components.find(c=>c.id===id);
      for(const edge of ['min','max'])near(norm(sub(sub(W(y.bounds[edge]),W(x.bounds[edge])),delta)),0,`${id} translates with carriage`);}
    assert.deepEqual(b.slot.sheath,a.slot.sheath);assert.deepEqual(b.slot.receiver,a.slot.receiver);assert.deepEqual(b.slot.rest,a.slot.rest);
  }
});

test('key follows a continuous visible candidate and never becomes a fabricated catch/reward',()=>{
  for(const t of [0,9000,44000,44800,45300,45700,46100,47000]){const f=sample(t);assert.equal(f.components.filter(c=>c.id===plan.key.id).length,1);assert.equal(f.rescue.key.catchApproved,false);
    const key=f.components.find(c=>c.id===plan.key.id);near(dist(key.from,key.to),7,'key length');}
  for(const t of [44000,44800,45300,46100])near(dist(sample(t-.001).rescue.key.center,sample(t+.001).rescue.key.center),0,'key boundary',.01);
  assert.equal(sample(47000).rescue.key.state,'target-not-catch');assert.deepEqual(sample(47000).rescue.key.center,plan.key.target);
});

test('time clamping, nonfinite/malformed rejection and input/snapshot isolation preserve the frozen candidate',()=>{
  assert.deepEqual(sample(-1),sample(0));assert.deepEqual(sample(1e6),sample(47000));
  for(const x of [NaN,Infinity,-Infinity,null,'9000'])assert.throws(()=>sample(x));
  const inputs=structuredClone([plan,v7,base]),before=JSON.stringify(inputs),g=compileBellRescueV8(inputs[0],profile,inputs[1],inputs[2]);
  const f=sampleBellRescueV8(g,26000);f.character.joints.pelvis[0]=-999;f.components[0].bounds.min[0]=-999;f.rescue.occupancy.playerContract.initialAnchor[0]=-999;
  assert.deepEqual(sampleBellRescueV8(g,26000),sample(26000));assert.equal(JSON.stringify(inputs),before);
  for(const mutate of [p=>p.character.initialRoot[0]++,p=>p.motion.keyframes[0].angleDegrees++,p=>p.key.releaseMs=NaN,p=>p.key.handIndex=9,p=>p.character.footLiftWorld=-1,p=>p.phases[1].fromMs++]){
    const p=structuredClone(plan);mutate(p);assert.throws(()=>compileBellRescueV8(p,profile,v7,base));}
  const p=structuredClone(plan);Object.defineProperty(p,'unsafe',{get(){throw Error('getter must not execute');},enumerable:true});assert.throws(()=>compileBellRescueV8(p,profile,v7,base),/accessors/);
});
