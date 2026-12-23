import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { buildInteriorModel, legalPosition } from '../../../../tools/lib/interior-study.mjs';
import { createChapterRouteStudy } from '../../../../tools/lib/chapter-route-study.mjs';
import { buildPlan, root } from './exterior-route-v1-build.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const prefix=process.argv[2];
if(!/^exterior-route-v1-run-\d{3}$/.test(prefix??'')) throw new Error('Provide unique exterior-route-v1-run-NNN prefix');
const output=path.join(here,prefix+'.json');
if(fs.existsSync(output)) throw new Error('Run exists');
const read=p=>fs.readFileSync(path.join(root,p));
const sha=b=>createHash('sha256').update(b).digest('hex');
const planPath='tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1.json';
const plan=JSON.parse(read(planPath));
const bindings=[planPath,'tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-build.mjs',
  'tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1-check.mjs',...plan.sourceBindings.map(b=>b.path),plan.source.path]
  .map(p=>({path:p,sha256:sha(read(p))}));
const report={kind:'CLI-continuous-full44-exterior-candidate-check',recordedAt:new Date().toISOString(),
  bindings,checks:[],routeWitnesses:[],retainedRed:[],productionApproved:false,userReview:'pending',artReview:'pending',
  runtimeMeaning:'Headless JS session with actual TS resolveMove, not browser, human, Phaser or production runtime.',
  limits:plan.unresolved};
const check=(name,fn)=>{try{const data=fn();report.checks.push({name,status:'PASS',...data});console.log('PASS '+name)}
  catch(e){report.checks.push({name,status:'FAIL',message:e.message});console.log('FAIL '+name+': '+e.message)}};
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(read(p).toString(),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,id=>{
    if(!(id in deps))throw new Error('Unexpected dependency '+id);return deps[id];});return exports;};
const overlap=load('src/gameplay/collision/overlap.ts');
const {resolveMove}=load('src/gameplay/collision/move-resolver.ts',{'./overlap':overlap});
const {PLAYER_CONFIG}=load('src/config/player-config.ts');
const model=buildInteriorModel(plan.proposal??plan,{resolveMove,baseMoveSpeed:PLAYER_CONFIG.baseMoveSpeed});
const unit=model.units[0],ground=unit.layers[0],h=model.half;
const floor={groundHeightWorld:0,halfHeightWorld:240,stairBottomY:652,stairTopY:602,rampTopY:608};
const rect=b=>({x:b[0],y:b[1],width:b[2],height:b[3]});
const box=p=>({x:p[0]-h,y:p[1]-h,width:2*h,height:2*h});
const blocker=(layer,b,closed=false)=>{
  const o=layer.obstacles.find(o=>overlap.aabbOverlap(b,rect(o.bounds)));
  if(o)return o.id;
  if(closed && layer.id==='ground'&&overlap.aabbOverlap(b,rect(plan.dynamicGate.bounds)))return plan.dynamicGate.id;
  const v=layer.voids.find(o=>overlap.aabbOverlap(b,o));return v?{void:v}:null;
};

check('source hashes, pending approval, deterministic generator and source PNG',()=>{
  for(const b of [...plan.sourceBindings,plan.source])assert.equal(sha(read(b.path)),b.sha256,b.path);
  assert.deepEqual(plan,buildPlan());
  assert.equal(plan.productionApproved,false);assert.equal(plan.userReview,'pending');assert.equal(plan.artReview,'pending');
  const png=read(plan.source.path);assert.equal(png.readUInt32BE(16),1254);assert.equal(png.readUInt32BE(20),1254);
});
check('one chapter unit, exact full44, no F layer mapping, four continuous seams',()=>{
  assert.equal(model.units.length,1);assert.equal(unit.id,'chapter');assert.equal(ground.id,'ground');
  assert.equal(h*model.scale*2,44);assert.equal(unit.transitions.length,0);assert.equal(unit.walkConnections.length,4);
  for(const l of unit.layers)assert.equal(new Set(l.obstacles.map(o=>o.id)).size,l.obstacles.length);
  assert.deepEqual(plan.proposal.units,plan.units);
});
check('south start and every landmark full box legal on its own layer',()=>{
  assert.equal(legalPosition(model,ground,{x:plan.southStart[0],y:plan.southStart[1]}),true);
  for(const p of plan.landmarks)assert.equal(legalPosition(model,unit.layers.find(l=>l.id===p.layerId),{x:p.position[0],y:p.position[1]}),true,p.id);
});
check('each explicit ground portal full opening envelope supported, closed gate excluded',()=>{
  for(const p of plan.portals){const b=p.axis==='y'?{x:p.span[0],y:p.at[1]-h,width:p.span[1]-p.span[0],height:2*h}:
    {x:p.at[0]-h,y:p.span[0],width:2*h,height:p.span[1]-p.span[0]};
    assert.equal(blocker(ground,b),null,p.id+' '+JSON.stringify(blocker(ground,b)));}
});

// For axis-aligned segments the swept AABB IS the exact union of all full
// actor boxes along that segment. Floor complement preserves internal holes.
// Split at named stair seams, never infer layer by XY or merge both floors.
let layerId='ground';const provenSweeps=[];
for(const route of plan.routeWaypoints){
  if(route.id!=='04-bell-stair-out-and-back')layerId='ground';
  check('exact swept full-box '+route.id,()=>{
    let segments=0,minimumDistance=Infinity;
    assert.equal(blocker(unit.layers.find(l=>l.id===layerId),box(route.points[0]),route.gateState==='closed'),null,'start');
    for(let i=1;i<route.points.length;i++){
      const a=route.points[i-1],b=route.points[i];assert.ok(a[0]===b[0]||a[1]===b[1],'axis-aligned witness required');
      const cuts=[{t:0,p:a},{t:1,p:b}];
      if(a[1]!==b[1])for(const seam of unit.walkConnections){
        const t=(seam.at-a[1])/(b[1]-a[1]);
        if(t>0&&t<1&&a[0]-h>=seam.span[0]&&a[0]+h<=seam.span[1])cuts.push({t,p:[a[0],seam.at]});
      }
      const sorted=[...new Map(cuts.map(c=>[c.t,c])).values()].sort((a,b)=>a.t-b.t);
      for(let c=1;c<sorted.length;c++){
        const p=sorted[c-1].p,q=sorted[c].p,layer=unit.layers.find(l=>l.id===layerId);
        const swept={x:Math.min(p[0],q[0])-h,y:Math.min(p[1],q[1])-h,width:Math.abs(q[0]-p[0])+2*h,height:Math.abs(q[1]-p[1])+2*h};
        assert.equal(blocker(layer,swept,route.gateState==='closed'),null,JSON.stringify({i,from:p,to:q,layerId,blocker:blocker(layer,swept,route.gateState==='closed')}));segments++;
        provenSweeps.push({routeId:route.id,i,layerId,swept,closed:route.gateState==='closed'});
        for(const o of [...layer.colliders,...(route.gateState==='closed'&&layerId==='ground'?[rect(plan.dynamicGate.bounds)]:[])]){
          const dx=Math.max(o.x-swept.x-swept.width,swept.x-o.x-o.width,0),dy=Math.max(o.y-swept.y-swept.height,swept.y-o.y-o.height,0);
          minimumDistance=Math.min(minimumDistance,Math.hypot(dx,dy));
        }
        if(c<sorted.length-1){const seam=unit.walkConnections.find(s=>s.fromLayer===layerId&&s.at===q[1]&&s.direction===Math.sign(b[1]-a[1])&&q[0]-h>=s.span[0]&&q[0]+h<=s.span[1]);if(seam)layerId=seam.toLayer;}
      }
      if(route.layersAtWaypoints)assert.equal(layerId,route.layersAtWaypoints[i]);
    }
    return{segments,minimumAabbClearanceImage:minimumDistance,minimumAabbClearanceWorld:minimumDistance*model.scale};
  });
}
check('all exact sweeps admit independent +/-0.3px XY endpoint error and x-first L correction',()=>{
  for(const s of provenSweeps){
    const b={x:s.swept.x-.3,y:s.swept.y-.3,width:s.swept.width+.6,height:s.swept.height+.6};
    assert.equal(blocker(unit.layers.find(l=>l.id===s.layerId),b,s.closed),null,JSON.stringify(s));
  }
  const minimum=Math.min(...report.checks.filter(c=>Number.isFinite(c.minimumAabbClearanceImage)).map(c=>c.minimumAabbClearanceImage));
  return{segments:provenSweeps.length,endpointToleranceImage:.3,minimumNominalClearanceImage:minimum,
    conservativeRemainingClearanceImage:minimum-.3,meaning:'Entire swept tube expanded on all four sides; includes x-first/y-second corrective L inside tolerance square. No actor shrink.'};
});

const session=createChapterRouteStudy(model,{floor,playerConfig:PLAYER_CONFIG,plan});
function walkPoints(points){
  const trace=[];
  for(const p of points){
    let frames=0,stalls=0;
    while(true){
      const before=session.snapshot(),dx=p[0]-before.position.x,dy=p[1]-before.position.y,d=Math.hypot(dx,dy);
      if(d<0.005){trace.push({target:p,actual:before.position,layerId:before.layerId,frames,totalFrames:before.surfaceWalk.steps});break;}
      if(++frames>5000)throw new Error('frame bound '+JSON.stringify({p,before:before.position}));
      // Analog magnitude for final sub-frame distance, still one real 60Hz frame.
      const nextSpeed=Math.min(200,before.surfaceWalk.speedScalarWorldPerSecond+200/3);
      const magnitude=Math.min(1,d*model.scale*60/nextSpeed);
      const after=session.move({x:dx/d*magnitude,y:dy/d*magnitude});assert.equal(after.legal,true);
      if(Math.hypot(after.position.x-before.position.x,after.position.y-before.position.y)<1e-9)stalls++;else stalls=0;
      if(stalls>5)throw new Error('blocked '+JSON.stringify({p,at:after.position,layer:after.layerId}));
    }
  }
  return trace;
}
function probeClosedGate(step){
  if(!step.probeClosedGate)return null;
  assert.equal(session.snapshot().gateOpen,false);
  for(let i=0;i<48;i++)session.move({x:-1,y:0});
  const at=session.snapshot().position;
  assert.ok(at.x>=810+h);assert.equal(session.snapshot().gateOpen,false);
  walkPoints([[824,468]]);
  return{heldMs:800,blockedAt:at,minimumX:810+h,returned:session.snapshot().position};
}
check('single session south→archive→bell→half→side gate→temple→herb→south, no reset/teleport',()=>{
  for(const id of plan.orderedTestRouteIds){
    const r=plan.routeWaypoints.find(r=>r.id===id);const s=session.snapshot();
    assert.ok(Math.hypot(s.position.x-r.points[0][0],s.position.y-r.points[0][1])<0.01,'route handoff '+id);
    if(r.actionBefore){assert.equal(session.interactGate().changed,true);assert.equal(session.snapshot().gateOpen,true);}
    const trace=walkPoints(r.points);report.routeWitnesses.push({id,trace});
  }
  const s=session.snapshot();assert.equal(s.unitId,'chapter');assert.equal(s.layerId,'ground');
  assert.deepEqual(s.transitionsTaken,['ground-enter-stair','stair-enter-half','half-return-stair','stair-return-ground']);
  assert.equal(s.campaignFactsWritten,false);assert.equal(s.firstTimePlayers,0);
  return{frames:s.surfaceWalk.steps,seconds:s.timeMs/1000,visits:s.visits,transitions:s.transitionsTaken,final:s.position};
});
check('same session herb reverse return and south exit, no reset',()=>{
  walkPoints([plan.southStart,[623,1152]]);
  for(const id of ['10-herb-return-to-court','11-court-back-to-south-start']){
    const trace=walkPoints(plan.routeWaypoints.find(r=>r.id===id).points);report.routeWitnesses.push({id,trace});
  }
  return{final:session.snapshot().position,frames:session.snapshot().surfaceWalk.steps};
});
check('consumer runtimeItinerary including half stairs, gate return/close/reopen and herb reverse',()=>{
  session.reset();const trace=[];
  for(const step of plan.runtimeItinerary){
    const points=walkPoints(step.waypoints);assert.equal(session.snapshot().layerId,step.expectedLayer);
    const probe=probeClosedGate(step);
    const action=step.action?session.interactGate():null;
    if(step.action)assert.equal(action.changed,true,step.id);
    trace.push({id:step.id,final:session.snapshot().position,layer:session.snapshot().layerId,probe,action,frames:points.reduce((sum,p)=>sum+p.frames,0)});
  }
  const s=session.snapshot();assert.equal(s.campaignFactsWritten,false);assert.equal(s.visits.length,plan.landmarks.length);
  return{trace,frames:s.surfaceWalk.steps,seconds:s.timeMs/1000,visited:s.visits.length};
});
check('consumer itinerary with discrete 60Hz unit-axis input x-first/y-second and 0.3px tolerance',()=>{
  session.reset();let count=0;
  for(const step of plan.runtimeItinerary){
    for(const p of step.waypoints)for(const [axis,target] of [['x',p[0]],['y',p[1]]]){
      let n=0;
      while(Math.abs(session.snapshot().position[axis]-target)>.3){
        if(++n>5000)throw new Error('Axis step stuck '+step.id+' '+axis);
        const delta=target-session.snapshot().position[axis];
        // Key release near target lets ordinary 3-frame acceleration resolve
        // a .3px tolerance smaller than one steady-state .6803px frame.
        if(Math.abs(delta)<1)for(let j=0;j<3;j++)session.move({x:0,y:0});
        session.move({x:axis==='x'?Math.sign(delta):0,y:axis==='y'?Math.sign(delta):0});count++;
      }
    }
    assert.equal(session.snapshot().layerId,step.expectedLayer);
    probeClosedGate(step);
    if(step.action)assert.equal(session.interactGate().changed,true,step.id);
  }
  const s=session.snapshot();assert.equal(s.visits.length,11);assert.equal(s.campaignFactsWritten,false);
  return{movingFrames:count,totalFrames:s.surfaceWalk.steps,seconds:s.timeMs/1000,final:s.position,
    note:'CLI digital direction input, no browser; release/acceleration near endpoint. Main real keyboard verification remains separate.'};
});
check('closed side gate blocks actual movement, remote F rejects, local F opens without story key',()=>{
  const p=structuredClone(plan);p.units[0].layers[0].start=[824,468];
  const s=createChapterRouteStudy(buildInteriorModel(p,{resolveMove,baseMoveSpeed:200}),{floor,playerConfig:PLAYER_CONFIG,plan});
  for(let i=0;i<100;i++)s.move({x:-1,y:0});
  assert.equal(s.snapshot().gateOpen,false);assert.ok(s.snapshot().position.x>=810+h);
  // Return to actual unlock point before opening; no runtime position injection.
  while(s.snapshot().position.x<823.8)s.move({x:1,y:0});
  const result=s.interactGate();assert.equal(result.changed,true);assert.equal(result.storyKeyAwarded,false);
  for(let i=0;i<100;i++)s.move({x:-1,y:0});assert.ok(s.snapshot().position.x<790);
  const far=createChapterRouteStudy(model,{floor,playerConfig:PLAYER_CONFIG,plan});assert.equal(far.interactGate().reason,'too-far');
});
check('sameXY bell ground remains ground; half floor cannot cover outside deck',()=>{
  assert.equal(legalPosition(model,ground,{x:949,y:560}),true);
  assert.equal(legalPosition(model,unit.layers.find(l=>l.id==='half'),{x:886,y:560}),false);
  const p=structuredClone(plan);p.units[0].layers[0].start=[949,560];
  const s=createChapterRouteStudy(buildInteriorModel(p,{resolveMove,baseMoveSpeed:200}),{floor,playerConfig:PLAYER_CONFIG,plan});
  for(let i=0;i<20;i++)s.move({x:0,y:1});assert.equal(s.snapshot().layerId,'ground');
});
check('retained RED: unmerged old model has no legal court/full-chapter start',()=>{
  const old=JSON.parse(read('tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json'));
  const m=buildInteriorModel(old,{resolveMove,baseMoveSpeed:200});
  for(const position of [[623,1224],[623,950],[949,488]]){
    assert.equal(m.units.some(u=>legalPosition(m,u.layers[0],{x:position[0],y:position[1]})),false);
    report.retainedRed.push({kind:'old-interior-disconnection',position,legalInAnyOldGround:false});
  }
  assert.equal(plan.retainedFailures.oldRouteGaps.length,2);
  for(const g of plan.retainedFailures.oldRouteGaps)assert.equal(g.polyline,null);
});
check('retained RED: old x851 bell-west squeeze hits boulder with full44',()=>{
  const witness=[851,551],o=ground.obstacles.find(o=>o.id==='ex-bell-west-boulder');
  assert.ok(overlap.aabbOverlap(box(witness),rect(o.bounds)));
  report.retainedRed.push({kind:'old-layout-centerline-full-box-blocked',position:witness,obstacle:o,
    note:'Against current conservative manually authored envelope, not a measured raster collision.'});
});
check('roof, herb beds, timber and internal floor holes remain blocked',()=>{
  for(const p of [[800,380],[830,980],[780,1080],[500,485],[500,620]])assert.equal(legalPosition(model,ground,{x:p[0],y:p[1]}),false,JSON.stringify(p));
});

report.summary={pass:report.checks.filter(c=>c.status==='PASS').length,fail:report.checks.filter(c=>c.status==='FAIL').length,
  retainedRed:report.retainedRed.length,technicalStatus:report.checks.some(c=>c.status==='FAIL')?'FAIL':'PASS-CANDIDATE-ONLY',
  productionStatus:'waiting',userReview:'pending',artReview:'pending'};
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
fs.writeFileSync(path.join(here,prefix+'-plan.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx'});
for(const suffix of ['build.mjs','check.mjs'])fs.writeFileSync(path.join(here,prefix+'-'+suffix),fs.readFileSync(path.join(here,'exterior-route-v1-'+suffix)),{flag:'wx'});
console.log(JSON.stringify(report.summary));process.exitCode=report.summary.fail?1:0;
