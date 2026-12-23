import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { sampleStretcherRoute, validateStretcherRoute } from '../../../../tools/lib/stretcher-route-study.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../../..');
const hash=b=>createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p));
const v1Path='tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1.json';
const v2Path='tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v2-proposal.json';
const frozen=[{path:v1Path,sha256:'c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc'},
  {path:v2Path,sha256:'adca0febccf86c712f295af4b7c3c428edd6f36d6f3af4cf7dff1c457577e196'}];
for(const b of frozen)assert.equal(hash(read(b.path)),b.sha256);
const v1=JSON.parse(read(v1Path)),v2=JSON.parse(read(v2Path)),a=v2.options[0],S=6144/1254;
const run=process.argv[2];if(!/^exterior-rescue-v3-run-\d{3}$/.test(run??''))throw Error('unique run prefix required');
if(fs.existsSync(path.join(dir,run+'.json')))throw Error('Run already exists');
const points=[[270,634],[270,589],[380,589],[380,615],[420,615],[420,704],[414,704],[414,748],[438,748],
  [438,762],[580,762],[580,786],[624,786],[624,940],[750,940],[780,940]];
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const timeline=[];let time=0,angle=0;
const phase=(id,fromCenter,toCenter,fromAngle,toAngle,durationMs)=>{timeline.push({id,startMs:time,durationMs,fromCenter,toCenter,fromAngle,toAngle,interpolation:'smoothstep',layerId:'rescue-ground'});time+=durationMs;};
for(let i=0;i<points.length-1;i++){
  const p=points[i],q=points[i+1],target=angle+delta(angle,Math.atan2(q[1]-p[1],q[0]-p[0]));
  if(Math.abs(target-angle)>1e-10)phase(`turn-${i}`,p,p,angle,target,Math.abs(target-angle)*180/Math.PI/30*1000);
  angle=target;phase(`carry-${i}`,p,q,angle,angle,Math.hypot(q[0]-p[0],q[1]-p[1])*S/80*1000);
}
const floors=[],obstacles=[];
const addFloor=(id,bounds,note)=>floors.push({id,bounds,basis:'new-design-not-drawn',note});
// Explicit turn supports, not polygon inflation masquerading as existing floor.
for(let i=2;i<=12;i++)addFloor(`rescue-turn-platform-${i}`,[points[i][0]-22,points[i][1]-22,44,44],
  i===7?'414748转弯台，西缘392保留岩块东缘388，未删除岩。':'独立地面/盖沟转弯台，需补画边缘与支撑，原图没有44px方平台。');
for(let i=2;i<12;i++){
  const p=points[i],q=points[i+1];addFloor(`rescue-covered-lane-${i}`,[Math.min(p[0],q[0])-12,Math.min(p[1],q[1])-12,
    Math.abs(q[0]-p[0])+24,Math.abs(q[1]-p[1])+24],'新增24px净宽盖沟通道，保持独立水道与人员支持面；不是把山路改名沟。');
}
// Proposed branch water is cut by explicit covers. Remaining water stays solid
// to walkers/transport; old short drain is still inherited as a blocker.
const subtract=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),right=Math.min(a[0]+a[2],b[0]+b[2]),bottom=Math.min(a[1]+a[3],b[1]+b[3]);
  if(x>=right||y>=bottom)return[a];return[[a[0],a[1],a[2],y-a[1]],[a[0],bottom,a[2],a[1]+a[3]-bottom],
    [a[0],y,x-a[0],bottom-y],[right,y,a[0]+a[2]-right,bottom-y]].filter(r=>r[2]>0&&r[3]>0);};
const branch=a.drainDesign.newBranchWaterCenterline;
let uncovered=branch.slice(1).map((p,i)=>[Math.min(p[0],branch[i][0])-6,Math.min(p[1],branch[i][1])-6,Math.abs(p[0]-branch[i][0])+12,Math.abs(p[1]-branch[i][1])+12]);
for(const cover of a.drainDesign.pedestrianBridgeCandidates)uncovered=uncovered.flatMap(r=>subtract(r,cover.bounds));
uncovered.forEach((bounds,i)=>obstacles.push({id:`rescue-uncovered-water-branch-${i}`,bounds,basis:'new-open-water-blocker',note:'未盖水支沟，禁止脚框/运输占位跨入。'}));
const oldGround=structuredClone(v1.proposal.units[0].layers[0]);
const proposal={schemaVersion:1,id:'exterior-rescue-v3',status:'proposal-not-approved',userReview:'pending',artReview:'pending',productionApproved:false,
  source:v1.source,worldWidthHypothesis:6144,actorHalfSizeWorld:22,coordinateUnits:'original-v14-image-pixels',
  premise:'A is main-agent exploration hypothesis, not human approval; source imagery unchanged.',
  frozenInputs:frozen,sourceBindings:[...frozen,{...v1.source},
    ...['design/narrative/01-blood-night.md','tools/lib/interior-study.mjs','tools/lib/stretcher-route-study.mjs']
      .map(p=>({path:p,sha256:hash(read(p))}))],
  geometry:{transportEnvelopeWorld:[180,44],litterBodyWorld:[100,36],carrierFootWorld:40,carrierOffsetWorld:70,carryHeightWorld:40,
    definition:'180x44 retains v2 total transport reservation, NOT a claimed 180-long bed. Body remains100x36; two axis-aligned40 feet are tested independently and may protrude while rotating.',
    assumptions:'All limb/grip, height and dimensions are unapproved design assumptions; no load physics, skeleton or hand-contact certification.',
    changedFromV2:{oldCarrierFeet:[[250,634],[290,634]],oldOffsetWorld:20*S,newInitialCarrierFeet:[[270-70/S,634],[270+70/S,634]],
      reason:'旧静态两脚间距40图像px已超过180总包络；本轮明确改提握持根间距140world，脚框仍40，不悄悄声称v2姿态已接上。'}},
  durationMs:time,timeline,routeWaypoints:points,start:{center:points[0],angleRadians:0},end:{center:points.at(-1),angleRadians:angle},
  speedHypotheses:{translationAverageWorldPerSecond:80,rotationAverageDegreesPerSecond:30,interpolation:'smoothstep, zero endpoint velocity; peaks are1.5x averages'},
  ground:{floors:[...oldGround.floors,...floors],obstacles:[...oldGround.obstacles,...a.groundDelta.addObstacles,...obstacles]},
  additions:{floors,obstacles,removeObstacleIds:[],v2Planters:a.groundDelta.addObstacles,branchCovers:a.drainDesign.pedestrianBridgeCandidates},
  drain:{waterBranch:{widthImage:12,depthWorldHypothesis:48,centerline:branch,remainingOpenObstacleIds:obstacles.map(o=>o.id),humanPassage:false},
    humanPassage:{role:'people-walk-on-slab-or-dry-channel-floor; not inside12px-water-branch',route:points.slice(2),
      topSurface:'independent planar candidate ground, z0',crossSection:'24px covered strips and44px turning platforms; low sill/ramp over existing stairs still requires authored elevation',
      activeWallBrickMouth:[750,940],exitCleared:[780,940],state:'geometrically-open-study-only; LuoHui event not implemented'},
    heightLimit:'No global terrain elevation is known. Floor support means planar full-foot support on specified surfaces, not proof of real mountain slope/steps.'},
  visualChangeReview:{sourceInspected:'v14 actually viewed again with view_image during this v3 transport implementation',
    keep:['all original rocks','all archive shelves/desk/columns','all north-gate columns/walls','courtyard clutter','v1/v2 files'],
    changes:['44px turning platforms along reviewed western road;44px≈215.58world, not an image-width criterion.',
      '24px covered watercourse strips join physical turn platforms; do not imply source art already depicts them.',
      'Replace short doglegs near530774 with direct438762→580762 then580786, north of lower bamboo; new pavement needs art review.',
      'Court turns at624940 before approaching east opening horizontally; do not rotate through NE clutter at690940.'],
    pending:['terrain grade/retaining edges','small vegetation roots outside existing collision inventory','transport readable art','cover support construction']},
  api:{module:'tools/lib/stretcher-route-study.mjs',sample:'sampleStretcherRoute(plan,tMs)',
    validate:'validateStretcherRoute(plan)',session:'createStretcherRouteSession(plan): snapshot/play/pause/retry/advance(dtMs0..250)/seek(review-only)',
    values:'center/angleRadians/vehicle.polygon/transportEnvelope.polygon/carriers[].polygon/support/legal/failures',
    integration:'independent slice only; do not merge into current chapter runtime or award rescue outcome'},
  retainedFailures:[{id:'v2-414748-rotation',center:[414,748],angleRadians:Math.PI/4,source:v2Path,note:'Saved v2 actual unsupported polygon remains RED; new platform is a new design.'}],
  limits:['A exploration only; user/art pending.','The whole route is authored deterministic transport, not manual steering, human play or physics.',
    'Litter-body/hand contact/legs/loads not implemented; the two full40 moving roots and transport180x44 envelope are explicit geometry.',
    'A planar support certificate does not close terrain-height, narrative timing, art or production gates.']};
const baseline=structuredClone(proposal);baseline.id+='-old-support-red';baseline.ground.floors=oldGround.floors;
const red=validateStretcherRoute(baseline),green=validateStretcherRoute(proposal);
const record={createdAt:new Date().toISOString(),sourceBindings:proposal.sourceBindings,redOldSupport:red,result:green,
  start:sampleStretcherRoute(proposal,0),end:sampleStretcherRoute(proposal,time),durationMs:time,productionApproved:false};
fs.writeFileSync(path.join(dir,run+'.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
fs.writeFileSync(path.join(dir,run+'-plan.json'),JSON.stringify(proposal,null,2)+'\n',{flag:'wx'});
for(const [suffix,file]of [['-module.mjs','tools/lib/stretcher-route-study.mjs'],['-build.mjs',path.relative(root,fileURLToPath(import.meta.url))]])
  fs.writeFileSync(path.join(dir,run+suffix),read(file),{flag:'wx'});
if(green.clear){const target=path.join(dir,'exterior-rescue-v3.json'),revise=process.argv.includes('--revise-preserved');
  if(revise&&fs.existsSync(target))assert.ok(fs.readdirSync(dir).filter(n=>/^exterior-rescue-v3-run-\d{3}-plan\.json$/.test(n))
    .some(n=>hash(fs.readFileSync(path.join(dir,n)))===hash(fs.readFileSync(target))),'Preserve prior plan before revision');
  fs.writeFileSync(target,JSON.stringify(proposal,null,2)+'\n',{flag:revise?'w':'wx'});}
for(const b of frozen)assert.equal(hash(read(b.path)),b.sha256);
console.log(JSON.stringify({run,oldSupport:red.status,oldFailures:red.failures.length,status:green.status,
  phases:timeline.length,intervals:green.intervals,failures:green.failures,durationSeconds:time/1000,finalWritten:green.clear},null,2));
process.exitCode=green.clear?0:1;
