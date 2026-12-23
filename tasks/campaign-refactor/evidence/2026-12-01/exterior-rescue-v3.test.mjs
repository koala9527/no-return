import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sampleStretcherRoute,validateStretcherRoute,createStretcherRouteSession,polygonIntersectsRectangle } from '../../../../tools/lib/stretcher-route-study.mjs';

function fixture(){return{status:'proposal-not-approved',productionApproved:false,userReview:'pending',artReview:'pending',source:{width:1000,height:1000},worldWidthHypothesis:1000,
  geometry:{transportEnvelopeWorld:[180,44],litterBodyWorld:[100,36],carrierFootWorld:40,carrierOffsetWorld:70,carryHeightWorld:40},
  ground:{floors:[{id:'floor',bounds:[0,0,1000,1000]}],obstacles:[]},durationMs:3000,
  timeline:[{id:'rotate',startMs:0,durationMs:3000,fromCenter:[500,500],toCenter:[500,500],fromAngle:0,toAngle:Math.PI/2}]};}
test('rotation endpoints clear cannot hide interior load/carrier collision',()=>{
  const p=fixture();p.ground.obstacles.push({id:'thin-midturn-solid',bounds:[560,560,1,1]});
  assert.equal(sampleStretcherRoute(p,0).legal,true);assert.equal(sampleStretcherRoute(p,3000).legal,true);
  assert.equal(validateStretcherRoute(p).clear,false);assert.equal(sampleStretcherRoute(p,1500).legal,false);
});
test('whole polygon support rejects interior hole, not just corners/center',()=>{
  const p=fixture();p.ground.floors=[{id:'top',bounds:[0,0,1000,490]},{id:'bottom',bounds:[0,491,1000,509]},
    {id:'left',bounds:[0,490,530,1]},{id:'right',bounds:[531,490,469,1]}];
  assert.equal(sampleStretcherRoute(p,0).legal,false);
});
test('floor union supports seamless crossing between two distinct rectangles',()=>{
  const p=fixture();p.ground.floors=[{id:'left',bounds:[0,0,500,1000]},{id:'right',bounds:[500,0,500,1000]}];
  assert.equal(validateStretcherRoute(p).clear,true);
});
test('axis-aligned40 feet are independently rejected outside rotating nominal180x44 envelope',()=>{
  const p=fixture(),s=sampleStretcherRoute(p,1500),foot=s.carriers[1].polygon;
  const point=[foot[1][0]-.1,foot[1][1]+.1];
  assert.equal(polygonIntersectsRectangle(s.transportEnvelope.polygon,[...point,.05,.05]),false);
  p.ground.obstacles.push({id:'carrier-only',bounds:[...point,.05,.05]});
  assert.equal(sampleStretcherRoute(p,1500).legal,false);
});
test('plan edits after a sample cannot reuse stale obstacle certificate',()=>{
  const p=fixture();assert.equal(sampleStretcherRoute(p,1500).legal,true);
  p.ground.obstacles.push({id:'inserted',bounds:[560,560,1,1]});
  assert.equal(sampleStretcherRoute(p,1500).legal,false);assert.equal(validateStretcherRoute(p).clear,false);
});
test('actual polygon collision differs from AABB approximation and preserves exact touching',()=>{
  const poly=[[0,0],[10,10],[9,11],[-1,1]];
  assert.equal(polygonIntersectsRectangle(poly,[8,0,1,1]),false);
  assert.equal(polygonIntersectsRectangle([[0,0],[2,0],[2,2],[0,2]],[2,0,1,1]),false);
  assert.equal(polygonIntersectsRectangle([[0,0],[2,0],[2,2],[0,2]],[1.999,0,1,1]),true);
});
test('thin obstacle anywhere in translation sweep rejects clear endpoints',()=>{
  const p=fixture();p.timeline[0].fromCenter=[300,500];p.timeline[0].toCenter=[700,500];p.timeline[0].toAngle=0;
  p.ground.obstacles.push({id:'thin-crossing',bounds:[430,480,.01,40]});
  assert.equal(sampleStretcherRoute(p,0).legal,true);assert.equal(sampleStretcherRoute(p,3000).legal,true);
  assert.equal(validateStretcherRoute(p).clear,false);
});
test('unresolved conservative interval cannot become PASS',()=>{
  const p=fixture();p.ground.obstacles.push({id:'near-but-clear',bounds:[592,592,1,1]});
  assert.equal(sampleStretcherRoute(p,1500).legal,true);
  const proof=validateStretcherRoute(p,{maxDepth:0});assert.equal(proof.clear,false);
  assert.ok(proof.failures.some(f=>f.kind==='unresolved-conservative-bound'));
});
test('pause retains exact pose, retry restores initial pose, invalid delta cannot advance',()=>{
  const s=createStretcherRouteSession(fixture());s.play();s.advance(250);s.pause();const before=s.snapshot();
  assert.deepEqual(s.advance(250),before);assert.throws(()=>s.advance(Infinity));assert.throws(()=>s.advance(-1));assert.throws(()=>s.advance(251));
  const retry=s.retry();assert.equal(retry.timeMs,0);assert.equal(retry.playing,false);assert.deepEqual(retry.center,[500,500]);
});
test('invalid route refuses play; external mutation cannot alter owned session',()=>{
  const p=fixture();p.ground.obstacles.push({id:'blocked',bounds:[560,560,1,1]});
  const s=createStretcherRouteSession(p);assert.equal(s.play().playing,false);assert.equal(s.advance(250).timeMs,0);
  const original=fixture(),good=createStretcherRouteSession(original);original.ground.obstacles.push({id:'later',bounds:[500,500,1,1]});
  assert.equal(good.play().canPlay,true);
});
test('nonfinite time, shrunk actor, pose jumps and discontinuous time rejected',()=>{
  assert.throws(()=>sampleStretcherRoute(fixture(),NaN));
  const p=fixture();p.geometry.carrierFootWorld=39;assert.throws(()=>validateStretcherRoute(p));
  const q=fixture();q.timeline.push({...q.timeline[0],id:'second',startMs:3000,fromCenter:[501,500]});q.durationMs=6000;
  assert.throws(()=>validateStretcherRoute(q));
  const r=fixture();r.timeline[0].startMs=1;assert.throws(()=>validateStretcherRoute(r));
});
test('v3 entire route certificate, full-size feet, all phase boundaries, pause/retry and final arrival',()=>{
  const p=JSON.parse(fs.readFileSync(new URL('./exterior-rescue-v3.json',import.meta.url)));
  const proof=validateStretcherRoute(p);assert.equal(proof.clear,true);assert.equal(proof.certificates.length,29);
  for(const phase of p.timeline){const start=sampleStretcherRoute(p,phase.startMs),end=sampleStretcherRoute(p,phase.startMs+phase.durationMs);
    assert.equal(start.legal,true);assert.equal(end.legal,true);assert.deepEqual(start.center,phase.fromCenter);
    assert.deepEqual(end.center,phase.toCenter);for(const c of start.carriers)assert.equal(c.footWorld,40);}
  const s=createStretcherRouteSession(p);s.play();while(!s.snapshot().finished)s.advance(Math.min(250,p.durationMs-s.snapshot().timeMs));
  assert.deepEqual(s.snapshot().center,[780,940]);assert.equal(s.snapshot().storyFactsWritten,false);
  s.retry();assert.deepEqual(s.snapshot().center,[270,634]);
});
