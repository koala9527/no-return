import { floorComplement } from './interior-study.mjs';

// Unapproved, deterministic transport preview. Coordinates are source-image
// pixels; world sizes are converted once. This does not move game actors.
const cache = new WeakMap();
const EPS = 1e-9;
const rect = ([x,y,width,height]) => ({x,y,width,height});
const corners = r => [[r.x,r.y],[r.x+r.width,r.y],[r.x+r.width,r.y+r.height],[r.x,r.y+r.height]];
const finite = a => Array.isArray(a) && a.every(Number.isFinite);
const ease = u => u*u*(3-2*u);
const clamp = (x,a,b) => Math.max(a,Math.min(b,x));

function hull(points) {
  const p=points.map(v=>[...v]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=list=>{const r=[];for(const v of list){while(r.length>1&&cross(r.at(-2),r.at(-1),v)<=0)r.pop();r.push(v)}return r};
  const a=half(p),b=half(p.slice().reverse());return [...a.slice(0,-1),...b.slice(0,-1)];
}

// SAT tests the real convex polygon, never its bounding box as collision.
// inflation is an outward disk bound used ONLY for a conservative certificate.
export function polygonIntersectsRectangle(poly, bounds, inflation=0) {
  if(!Array.isArray(poly)||poly.length<3||!poly.every(p=>finite(p)&&p.length===2)
    ||!finite(bounds)||bounds.length!==4||bounds[2]<=0||bounds[3]<=0||!Number.isFinite(inflation)||inflation<0)throw Error('Invalid convex geometry');
  const r=rect(bounds),q=corners(r);
  const axes=[[1,0],[0,1],...poly.map((p,i)=>{const n=poly[(i+1)%poly.length];return [p[1]-n[1],n[0]-p[0]]})];
  for(const [x,y] of axes){const n=Math.hypot(x,y);if(n<EPS)continue;
    const a=poly.map(p=>p[0]*x+p[1]*y),b=q.map(p=>p[0]*x+p[1]*y),pad=inflation*n;
    if(Math.max(...a)+pad<=Math.min(...b)+EPS||Math.max(...b)<=Math.min(...a)-pad+EPS)return false;
  }return true;
}
function compile(plan) {
  // A reviewer may edit a candidate in memory. Object identity alone would
  // reuse old obstacles after such an edit and falsely pass new geometry.
  const signature=JSON.stringify(plan);
  if(cache.get(plan)?.signature===signature)return cache.get(plan);
  if(!plan||plan.status!=='proposal-not-approved'||plan.productionApproved!==false||plan.userReview!=='pending'||plan.artReview!=='pending')throw Error('Unapproved candidate required');
  if(!plan.source||![plan.source.width,plan.source.height,plan.worldWidthHypothesis].every(v=>Number.isFinite(v)&&v>0))throw Error('Finite source dimensions required');
  const scale=plan.worldWidthHypothesis/plan.source.width,g=plan.geometry;
  if(!Number.isFinite(scale)||scale<=0||!g||!finite(g.transportEnvelopeWorld)||g.transportEnvelopeWorld[0]!==180||g.transportEnvelopeWorld[1]!==44
    ||!finite(g.litterBodyWorld)||g.litterBodyWorld.length!==2||g.litterBodyWorld.some(v=>v<=0)
    ||g.carrierFootWorld!==40||!Number.isFinite(g.carrierOffsetWorld)||g.carrierOffsetWorld<=0)throw Error('Required full180x44 / full40 geometry');
  if(!plan.ground?.floors?.length||!Array.isArray(plan.ground.obstacles)||!plan.timeline?.length)throw Error('Ground and timeline required');
  for(const o of [...plan.ground.floors,...plan.ground.obstacles]){
    const b=o.bounds;if(!finite(b)||b.length!==4||b[0]<0||b[1]<0||b[2]<=0||b[3]<=0||b[0]+b[2]>plan.source.width||b[1]+b[3]>plan.source.height)throw Error('Invalid ground bounds');
  }
  let end=0,previous=null;
  for(const s of plan.timeline){
    if(typeof s.id!=='string'||!finite(s.fromCenter)||s.fromCenter.length!==2||!finite(s.toCenter)||s.toCenter.length!==2
      ||![s.startMs,s.durationMs,s.fromAngle,s.toAngle].every(Number.isFinite)||s.durationMs<=0||s.startMs!==end)throw Error('Non-contiguous finite timeline');
    if(previous && (s.fromCenter.some((v,i)=>v!==previous.toCenter[i])||s.fromAngle!==previous.toAngle))throw Error('Pose discontinuity');
    end+=s.durationMs;previous=s;
  }
  if(plan.durationMs!==end)throw Error('Duration mismatch');
  const voids=floorComplement(plan.ground.floors.map(o=>rect(o.bounds)),plan.source.width,plan.source.height)
    .map((v,i)=>({id:`floor-void-${i}`,bounds:[v.x,v.y,v.width,v.height],kind:'unsupported-ground'}));
  const c={signature,scale,g,durationMs:end,blockers:[...plan.ground.obstacles.map(o=>({...o,kind:'obstacle'})),...voids]};
  cache.set(plan,c);return c;
}
function pose(plan,tMs) {
  const c=compile(plan);if(!Number.isFinite(tMs))throw Error('Finite time in milliseconds required');
  const t=clamp(tMs,0,c.durationMs),phase=plan.timeline.find(s=>t<s.startMs+s.durationMs)??plan.timeline.at(-1);
  const u=ease(clamp((t-phase.startMs)/phase.durationMs,0,1));
  const center=phase.fromCenter.map((v,i)=>v+(phase.toCenter[i]-v)*u),angle=phase.fromAngle+(phase.toAngle-phase.fromAngle)*u;
  const rotated=(size)=>{const [hx,hy]=size.map(v=>v/c.scale/2),co=Math.cos(angle),si=Math.sin(angle);
    return [[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]].map(([x,y])=>[center[0]+x*co-y*si,center[1]+x*si+y*co]);};
  const carriers=[-1,1].map((sign,i)=>{const distance=sign*c.g.carrierOffsetWorld/c.scale;
    const p=[center[0]+distance*Math.cos(angle),center[1]+distance*Math.sin(angle)],h=20/c.scale;
    return{id:i?'front-carrier':'rear-carrier',center:p,footWorld:40,polygon:corners({x:p[0]-h,y:p[1]-h,width:2*h,height:2*h}),
      note:'World-axis full40 foot AABB retained during rotation; not rotated/shrunk into nominal transport rectangle.'};});
  return{timeMs:t,durationMs:c.durationMs,phaseId:phase.id,phaseProgress:u,center,angleRadians:angle,angleDegrees:angle*180/Math.PI,
    transportEnvelope:{sizeWorld:[180,44],polygon:rotated(c.g.transportEnvelopeWorld)},
    vehicle:{sizeWorld:[...c.g.litterBodyWorld],polygon:rotated(c.g.litterBodyWorld),heightWorld:plan.geometry.carryHeightWorld},
    carriers,layerId:'rescue-ground',floorHeightWorld:0,productionApproved:false};
}
function shapes(s) {return[{id:'transport-envelope',polygon:s.transportEnvelope.polygon},{id:'litter-body',polygon:s.vehicle.polygon},...s.carriers.map(c=>({id:c.id,polygon:c.polygon}))];}
function failuresFor(plan,ss,inflation=0,limit=12) {
  const c=compile(plan),failures=[];
  for(const shape of ss){
    const xs=shape.polygon.map(p=>p[0]),ys=shape.polygon.map(p=>p[1]);
    const minX=Math.min(...xs)-inflation,maxX=Math.max(...xs)+inflation,minY=Math.min(...ys)-inflation,maxY=Math.max(...ys)+inflation;
    if(minX<0||minY<0||maxX>plan.source.width||maxY>plan.source.height)failures.push({shapeId:shape.id,kind:'source-boundary'});
    for(const o of c.blockers){const [x,y,w,h]=o.bounds;if(maxX<=x||minX>=x+w||maxY<=y||minY>=y+h)continue;
      if(polygonIntersectsRectangle(shape.polygon,o.bounds,inflation))failures.push({shapeId:shape.id,kind:o.kind,blockerId:o.id,bounds:o.bounds});
      if(failures.length>=limit)return failures;
    }
  }return failures;
}

export function sampleStretcherRoute(plan,tMs) {
  const s=pose(plan,tMs),failures=failuresFor(plan,shapes(s));
  return{...s,legal:failures.length===0,failures,support:{
    carrierFeetFullySupported:!failures.some(f=>f.shapeId.endsWith('carrier')&&f.kind!=='obstacle'),
    entireProjectionOnRegisteredGround:!failures.some(f=>f.kind!=='obstacle'),
    meaning:'Full polygons against floor-union complement; planar support only, no load or limb physics.'}};
}

// Whole-interval proof: translation = exact convex swept polygon. Rotation is
// subdivided with a rigorous midpoint displacement disk (radius*angle bound).
// An unresolved interval FAILS; clear endpoints or many samples cannot PASS it.
export function validateStretcherRoute(plan,{maxDepth=20,minIntervalMs=.001}={}) {
  const c=compile(plan);if(!Number.isInteger(maxDepth)||maxDepth<0||maxDepth>30||!Number.isFinite(minIntervalMs)||minIntervalMs<=0)throw Error('Invalid proof bounds');
  const certificates=[],failures=[];let intervals=0;
  for(const phase of plan.timeline){let phaseIntervals=0;const start=phase.startMs,end=start+phase.durationMs;
    const check=(a,b,depth)=>{
      intervals++;phaseIntervals++;
      const pa=pose(plan,a),pb=pose(plan,b),mid=(a+b)/2,pm=pose(plan,mid);
      const exact=failuresFor(plan,shapes(pm));
      if(exact.length){failures.push({phaseId:phase.id,timeMs:mid,center:pm.center,angle:pm.angleRadians,kind:'actual-intersection',witnesses:exact});return false;}
      if(Math.abs(pb.angleRadians-pa.angleRadians)<1e-14){
        const sb=shapes(pb),swept=shapes(pa).map((s,i)=>({id:s.id,polygon:hull([...s.polygon,...sb[i].polygon])}));
        const f=failuresFor(plan,swept);
        if(!f.length)return true;
        // Exact swept translation hit is a true continuous-path failure.
        failures.push({phaseId:phase.id,intervalMs:[a,b],kind:'translation-sweep-intersection',witnesses:f});return false;
      }
      const radius=Math.max(Math.hypot(...c.g.transportEnvelopeWorld.map(v=>v/2)),Math.hypot(...c.g.litterBodyWorld.map(v=>v/2)),c.g.carrierOffsetWorld)/c.scale;
      const angle=Math.max(Math.abs(pm.angleRadians-pa.angleRadians),Math.abs(pb.angleRadians-pm.angleRadians));
      const shift=Math.max(Math.hypot(...pm.center.map((v,i)=>v-pa.center[i])),Math.hypot(...pb.center.map((v,i)=>v-pm.center[i])));
      if(!failuresFor(plan,shapes(pm),shift+radius*angle).length)return true;
      if(depth>=maxDepth||b-a<=minIntervalMs){failures.push({phaseId:phase.id,intervalMs:[a,b],kind:'unresolved-conservative-bound'});return false;}
      const left=check(a,mid,depth+1),right=check(mid,b,depth+1);return left&&right;
    };
    const endpoints=[sampleStretcherRoute(plan,start),sampleStretcherRoute(plan,end)];
    for(const s of endpoints)if(!s.legal)failures.push({phaseId:phase.id,timeMs:s.timeMs,kind:'endpoint-intersection',witnesses:s.failures});
    const clear=check(start,end,0)&&endpoints.every(s=>s.legal);
    certificates.push({phaseId:phase.id,clear,intervals:phaseIntervals,method:phase.fromAngle===phase.toAngle?'exact-translation-sweep':'bounded-continuous-rotation'});
  }
  return{status:failures.length?'FAIL':'PASS-CANDIDATE-GEOMETRY',clear:failures.length===0,intervals,certificates,failures,
    productionApproved:false,physicsVerified:false};
}

export function createStretcherRouteSession(inputPlan) {
  const plan=structuredClone(inputPlan),certificate=validateStretcherRoute(plan);
  let timeMs=0,playing=false;
  const snapshot=()=>({...sampleStretcherRoute(plan,timeMs),playing,finished:timeMs===plan.durationMs,certificateStatus:certificate.status,
    canPlay:certificate.clear,storyFactsWritten:false});
  return{
    snapshot,
    play(){if(!certificate.clear)return snapshot();playing=true;return snapshot();},
    pause(){playing=false;return snapshot();},
    retry(){timeMs=0;playing=false;return snapshot();},
    advance(dtMs){if(!Number.isFinite(dtMs)||dtMs<0||dtMs>250)throw Error('Finite delta 0..250ms; subdivide longer frames');
      if(playing){timeMs=Math.min(plan.durationMs,timeMs+dtMs);if(timeMs===plan.durationMs)playing=false;}return snapshot();},
    // Review slider only: does not pretend the skipped path was walked.
    seek(tMs){if(!Number.isFinite(tMs)||tMs<0||tMs>plan.durationMs)throw Error('Seek inside timeline');playing=false;timeMs=tMs;return{...snapshot(),manualReviewSeek:true};},
  };
}
