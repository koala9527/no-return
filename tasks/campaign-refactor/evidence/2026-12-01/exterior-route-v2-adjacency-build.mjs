import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import assert from 'node:assert/strict';
import { buildInteriorModel, legalPosition } from '../../../../tools/lib/interior-study.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../../..');
const read=p=>fs.readFileSync(path.join(root,p));
const hash=b=>createHash('sha256').update(b).digest('hex');
const v1Path='tasks/campaign-refactor/evidence/2026-12-01/exterior-route-v1.json';
const frozen='c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc';
assert.equal(hash(read(v1Path)),frozen);
const v1=JSON.parse(read(v1Path)),S=6144/1254,H=22/S;
const module=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(read(p).toString(),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,id=>{
    if(!(id in deps))throw new Error('Unexpected dependency');return deps[id];});return exports;};
const overlap=module('src/gameplay/collision/overlap.ts');
const {resolveMove}=module('src/gameplay/collision/move-resolver.ts',{'./overlap':overlap});
const model=buildInteriorModel(v1.proposal,{resolveMove,baseMoveSpeed:200}),ground=model.units[0].layers[0];
const r=b=>({x:b[0],y:b[1],width:b[2],height:b[3]});
const box=(p,half=H)=>({x:p[0]-half,y:p[1]-half,width:2*half,height:2*half});
const sweep=(a,b,half=H)=>({x:Math.min(a[0],b[0])-half,y:Math.min(a[1],b[1])-half,
  width:Math.abs(a[0]-b[0])+2*half,height:Math.abs(a[1]-b[1])+2*half});
const listenerA=[214,634],patientA=[270,634],listenerB=[316,634],patientB=[370,634];
const southeast=[830,1068],southeastRoad=[947,1000],window=[227.5,634];
const metric=(id,a,b)=>({id,from:a,to:b,euclideanImage:Math.hypot(a[0]-b[0],a[1]-b[1]),
  euclideanWorldHypothesis:Math.hypot(a[0]-b[0],a[1]-b[1])*S,
  meaning:'人工锚点直线距离；不是声学/视线/步行/米制距离。'});
const aBeds=[{id:'v2A-herb-planters',bounds:[306,618,18,36],basis:'new-design-not-drawn',note:'东廊南段盆栽药苗，不把既有地板改称药圃而不画。'}];
const accessA=[[281,589],[292,589],[292,610],[300,610],[300,637]];
const litterExitA=[[270,634],[270,610],[304,610],[304,589],[348,589]];
const archiveRoad=v1.routeWaypoints.find(r=>r.id==='03-archive-to-bell').points;
const afterDoor=archiveRoad.slice(archiveRoad.findIndex(p=>p[0]===348&&p[1]===589),archiveRoad.findIndex(p=>p[0]===624&&p[1]===786)+1);
const northToCourt=[[624,786],[624,808],[624,832],[624,860],[624,914],[623,914],[623,950]];
const herb=v1.routeWaypoints.find(r=>r.id==='08-herb-loop-to-south-landing').points;
const egressA=[...litterExitA,...afterDoor.slice(1),...northToCourt.slice(1),...herb.slice(1),[623,1224]];
const branchWater=[[238,638],[238,618],[304,618],[304,589],[348,589]];
const branchCovers=[
  {id:'A-crossing-cover',bounds:[246,610,66,16],meaning:'新增齐平盖板同时覆盖患者x270与接近线x300跨沟处，不只顾玩家。'},
  {id:'A-east-under-walk-cover',bounds:[292,577,24,53],meaning:'通向东门的排水支管在盖板下，地面通行保留；不是担架钻管。'},
  {id:'A-east-mouth-cover',bounds:[292,577,68,24],meaning:'东门下排水支管封盖，不能把y589通行线挖成未列碰撞的沟。'},
];
const length=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
const bindings=[v1Path,v1.source.path,'design/narrative/01-blood-night.md','design/gdd/campaign-ten-chapters.md',
  'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json',
  'tasks/campaign-refactor/evidence/2026-11-29/interior-grounding-review.md',
  'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-independent.md',
  'src/gameplay/collision/move-resolver.ts','src/gameplay/collision/overlap.ts','tools/lib/interior-study.mjs'];
const data={schemaVersion:1,id:'exterior-route-v2-adjacency-options',status:'proposal-not-approved',
  userReview:'pending',artReview:'pending',productionApproved:false,integrationStatus:'not-integrated-not-a-runtime-plan',
  source:v1.source,sourceBindings:bindings.map(p=>({path:p,sha256:hash(read(p))})),
  frozenV1:{path:v1Path,sha256:frozen,modified:false,superseded:false},
  actualImageReview:{tool:'view_image',date:'2026-12-01',image:'v14',finding:'藏经楼东半为露明地板，南段没有药盆/伤者/沟口；东南棚屋/菜畦保留；不存在已证实的相邻药圃。'},
  coordinates:{units:'original-v14-image-pixels',worldWidthHypothesis:6144,actorHalfSizeWorld:22,npcFullFootWorld:40,
    worldPerImagePixel:S,metricWarning:'world单位不是米；距离不产生声学阈值或人工批准。'},
  narrativeRequirements:[
    {lines:[25,27],requirement:'胡婶从开场已经躲在药圃且不能自行走，不能靠未叙述的跨图转移补漏洞。'},
    {lines:[51,53],requirement:'靠墙活动砖下沟道与担架下撤有关；需要真正沟口/宽度/转角，不能把全山路改名沟。'},
    {lines:[63,79,85],requirement:'藏经楼内可听到仅隔一墙的咳声；段素指窗外沟并关窗。战斗仍在书案/灰盆/书架所在室内。'},
    {lines:[97,105,109],requirement:'钟楼望见药圃附近灯、沟口救援与担架出沟；灯/伤者可以有时间变化，必须连续、不能同一时刻两处胡婶。'},
  ],
  measurements:[metric('old-window-to-southeast-herb-reference',window,southeast),
    metric('old-listener-to-southeast-herb-reference',listenerA,southeast),
    metric('old-window-to-current-herb-road-interface',window,southeastRoad),
    metric('A-one-wall-listener-to-patient',listenerA,patientA),metric('A-window-to-patient',window,patientA),
    metric('B-outer-wall-listener-to-patient',listenerB,patientB)],
  options:[{
    id:'A-east-court-satellite-herb-rescue',recommendation:'recommended-by-agent-pending-human',
    summary:'不移主要建筑/东南药圃；把藏经楼东廊南段明确新绘为同一药圃体系的分圃与临时救护点。',
    narrativeChoice:'胡婶从开场即在此分圃，不先在东南棚再瞬移。东南仍是主药圃/下撤接应点；两处药圃关系是新增解释，须人类裁定。',
    area:[248,615,76,44],clearRescueBay:[248,615,56,44],patientReference:patientA,listenerReference:listenerA,
    listenerScope:'新增室内听咳/看窗参考位，不替换段素原战斗路径/出生或移动书案。',
    existingWindowProposal:{wallObstacleId:'archive-new-east-wall-south-window',wallBounds:[224,612,7,88],
      openingOnWall:{xRange:[224,231],yRange:[626,642]},wallFootRetained:true,
      note:'窗和这道分室墙本来就是未批准新设计，v14未画。只开视听窗，不开脚框穿墙口。窗台/遮雨高度待画。'},
    patientBayProps:{litterBounds:[270-50/S,634-18/S,100/S,36/S],basis:'new-design-100x36world-litter-not-measured',
      carrierFootReferences:[{id:'west-carrier',position:[250,634],fullFootWorld:40},{id:'east-carrier',position:[290,634],fullFootWorld:40}],
      note:'临时担架/两脚位只验证平面不重叠，未验证扶手、抬持、负重、动画或救伤过程。'},
    groundDelta:{addFloors:[],addObstacles:aBeds,removeObstacleIds:[],
      note:'当前东廊已有ground；新盆栽/遮雨架需真实绘制。只表达候选，不应用到v1。遮雨架立柱尚待设计，不可凭空批准通行。'},
    full44AccessWaypoints:accessA,patientEvacuationCenterline:egressA,
    evacuationCenterlineLength:{image:length(egressA),worldHypothesis:length(egressA)*S},
    drainDesign:{
      existingShortDrain:{id:'archive-new-window-drain',bounds:[232,622,12,32],role:'window-side-water-branch-not-stretcher-passage',keptBlockingInV1:true},
      newBranchWaterCenterline:branchWater,newBranchWidthImage:12,waterDepthWorldHypothesis:48,
      pedestrianBridgeCandidates:branchCovers,
      supportMeaning:'只有列明盖板才能支持跨沟脚框；既有窗下短沟仍open/blocking。主干担架通道与12px水支管是不同剖面，不把人送进支管。盖板/支承/坡向未批准。',
      humanExit:'伤者先由分圃沿东廊实体路出东门，不能落入旧不可站立短沟。',
      proposedHumanDrainTrunk:{start:[348,589],joins:[623,950],centerline:[...afterDoor,...northToCourt.slice(1)],
        desiredClearWidthWorld:120,desiredClearWidthImage:120/S,desiredHeadroomWorld:140,
        meaning:'靠墙明/盖沟的人行检修下撤段，新增剖面假设。多段要拓宽/补画并解释坡高；当前道路不是现成沟。不得直接激活碰撞。'},
      gateExitAndMerge:{candidateMouth:[750,940],unlocksBy:'future-luo-hui-drain-event-not-implemented',
        reliefPoint:southeastRoad,southLanding:[623,1152],note:'到院东缺口后经既有药圃外路回T平台；沟口/活动砖必须另画。担架局部转弯仍RED。'},
    },
    requiredArt:['东廊南段小药盆/种植台、遮雨救护位；不画人物到母图。','分室南窗及窗外独立沟沿/盖板；分清可站地面与沟。',
      '东出口至山门的分段救伤沟剖面、转角平台、活动砖/沟口、回东南接应点；所有新建设施另层。'],
    limitations:['“同一药圃有分圃”是合理但新增叙事解释，不是原文明说或已批准。',
      '咳声仅做一堵墙相邻拓扑，未模拟雨夜音量/墙体衰减。',
      '救护点到东南接应仍长，需要持续搬运时序；钟楼观察不能凭这份2D平面声称可视。',
      '单人44与静态摆放可验，担架180x44搬运/转角尚未可达，完整救伤沟未闭合。'],
  },{
    id:'B-relocate-primary-herb-to-archive-east',recommendation:'alternative-larger-art-and-interior-revision',
    summary:'把叙事主药圃移到藏经楼东外墙近旁，东南保留棚屋与下撤接应。主要建筑不搬，但重定药圃并修改未批准内墙方案。',
    area:[350,618,62,80],patientReference:patientB,listenerReference:listenerB,
    groundCandidate:{id:'v2B-east-rescue-apron',bounds:[340,614,76,90],basis:'new-ground-design-requires-terrain-and-art-review'},
    outerWindow:{wallObstacleId:'archive-outer-east-south',wallBounds:[329,613,10,96],openingY:[626,642],wallFootRetained:true},
    requiredInteriorRevision:{removeProposedOnlyIds:['archive-new-east-wall-north','archive-new-east-wall-south-window','archive-new-window-drain'],
      rationale:'若保留原新增分室墙，再在外墙开窗就隔两墙；需要另审东半成为室内/廊的一部分及屋顶显隐，而不是悄悄算成一墙。',
      retainAllImageFeatures:'保留实际书架/桌/五柱/南北附属结构和外墙脚；只提议替换未绘制分室墙/窗沟。'},
    accessWaypoints:[[348,589],[348,606],[380,606],[380,634],[370,634]],
    newOuterDrain:{centerline:[[344,638],[344,612],[380,612],[400,612],[400,644],[420,644],[420,704]],
      note:'外墙沿沟与旧道路接合另设计；不能把山路两道线当已存在排水沟。与地面坡向/现路转弯需复核。'},
    narrativeBenefit:'胡婶位于一个明确主药圃，少一个分圃解释。',
    cost:['新增院外地面与种植区占用现有山路内弯，必须重绘地面/排水、重验全章路线。',
      '需重做藏经楼内外分界与窗，不能继承v1室内审批或旧局部路线通过。',
      '东南原药圃身份改变以及钟楼所见灯位需重新统一时序/叙事；不是仅局部加盆栽。'],
  }],
  recommendation:{optionId:'A-east-court-satellite-herb-rescue',authority:'agent-recommendation-not-human-decision',
    reason:'利用已注册东廊地面及已提议分室窗墙，只加分圃/救护与真实沟设计，保留全部主要建筑、室内战斗、原东南药圃与v1主路。',
    nextConcreteStep:'供人类/美术审阅A的局部补画与分圃解释；若接受，再另做一个担架转角/沟口完整几何样板，不能直接用本案覆盖运行v1。',
    noClaim:'未批准新图、未实现NPC搬运、未闭合担架沟、未证明钟楼视线、未将A接入生产。'},
};

const checks=[];const check=(name,fn)=>{try{checks.push({name,status:'PASS',...fn()})}catch(e){checks.push({name,status:'FAIL',error:e.message})}};
check('frozen v1 and source hash unchanged',()=>{assert.equal(hash(read(v1Path)),frozen);assert.equal(hash(read(v1.source.path)),v1.source.sha256)});
check('A full44 approach and full evacuation centerline fit v1 ground plus proposed planters',()=>{
  const blockers=[...ground.colliders,...aBeds.map(o=>r(o.bounds))];let count=0;
  for(const points of [accessA,egressA,[[204,580],[204,610],[214,610],listenerA]])for(let i=1;i<points.length;i++){
    assert.ok(points[i][0]===points[i-1][0]||points[i][1]===points[i-1][1]);
    assert.ok(!blockers.some(o=>overlap.aabbOverlap(sweep(points[i-1],points[i]),o)),JSON.stringify({from:points[i-1],to:points[i]}));count++;
  }return{segments:count,actorFullWorld:44,meaning:'single person only; no stretcher pass inferred'};
});
check('A listener/patient and complete40 carrier references avoid existing solids and each other',()=>{
  const props=data.options[0].patientBayProps,litter=r(props.litterBounds);
  for(const p of [listenerA,patientA])assert.ok(legalPosition(model,ground,{x:p[0],y:p[1]}));
  const carriers=props.carrierFootReferences.map(c=>box(c.position,20/S));
  for(const b of carriers){assert.ok(!ground.colliders.some(o=>overlap.aabbOverlap(b,o)));assert.ok(!overlap.aabbOverlap(b,litter));}
  assert.ok(!overlap.aabbOverlap(carriers[0],carriers[1]));
  assert.ok(!ground.colliders.some(o=>overlap.aabbOverlap(litter,o)));
});
check('A proposed hearing segment meets exactly one retained wall-foot envelope',()=>{
  const y=634;const walls=ground.obstacles.filter(o=>o.kind?.includes('wall')&&o.bounds[1]<y&&o.bounds[1]+o.bounds[3]>y
    &&o.bounds[0]<patientA[0]&&o.bounds[0]+o.bounds[2]>listenerA[0]);
  assert.deepEqual(walls.map(o=>o.id),['archive-new-east-wall-south-window']);
  return{wallIds:walls.map(o=>o.id),note:'Window high opening is proposed; ground wall stays blocking. Not acoustic attenuation proof.'};
});
check('B is not falsely accepted as current floor: outside reference requires new ground',()=>{
  const currentLegal=legalPosition(model,ground,{x:patientB[0],y:patientB[1]});assert.equal(currentLegal,false);
  return{patientB,currentV1Legal:false,reason:'v1 floor complement, requires explicit new ground and art'};
});
const corner=[414,748],angle=Math.PI/4,L=180/S,W=44/S;
const polygon=[[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]].map(([x,y])=>[
  corner[0]+x*Math.cos(angle)-y*Math.sin(angle),corner[1]+x*Math.sin(angle)+y*Math.cos(angle)]);
const outside=polygon.filter(([x,y])=>ground.voids.some(o=>x>o.x&&x<o.x+o.width&&y>o.y&&y<o.y+o.height));
check('retained RED: explicit candidate 180x44 stretcher/carriers cannot rotate at old archive-road elbow',()=>{
  assert.ok(outside.length>0);return{corner,angleDegrees:45,envelopeWorld:[180,44],polygon,outsideVertices:outside,
    statusMeaning:'PASS detects expected RED; dimensions are new design assumptions, not measured humans or imposed production rule'};
});
check('window branch is not silently made walkable or renamed full rescue trunk',()=>{
  assert.ok(ground.obstacles.some(o=>o.id==='archive-new-window-drain'));assert.equal(data.options[0].groundDelta.removeObstacleIds.length,0);
  assert.equal(data.options[0].drainDesign.existingShortDrain.role,'window-side-water-branch-not-stretcher-passage');
});
check('both approach and patient-exit full44 crossings have an explicit complete cover over the new water branch',()=>{
  const channels=branchWater.slice(1).map((p,i)=>sweep(branchWater[i],p,6));
  // Subtract every explicitly named cover from each new water channel. This
  // tests the complete open-channel remainder, not only sampled bridge points.
  const subtract=(a,b)=>{const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),right=Math.min(a.x+a.width,b.x+b.width),bottom=Math.min(a.y+a.height,b.y+b.height);
    if(x>=right||y>=bottom)return[a];return[
      {x:a.x,y:a.y,width:a.width,height:y-a.y},{x:a.x,y:bottom,width:a.width,height:a.y+a.height-bottom},
      {x:a.x,y,width:x-a.x,height:bottom-y},{x:right,y,width:a.x+a.width-right,height:bottom-y},
    ].filter(v=>v.width>0&&v.height>0);};
  let open=channels;
  for(const c of branchCovers)open=open.flatMap(p=>subtract(p,r(c.bounds)));
  for(const points of [accessA,litterExitA])for(let i=1;i<points.length;i++){
    assert.ok(!open.some(o=>overlap.aabbOverlap(sweep(points[i-1],points[i]),o)),'Uncovered channel '+JSON.stringify([points[i-1],points[i]]));
  }
  const oldCover=r([284,610,28,16]),patientCrossing=box([270,618]);
  assert.equal(overlap.aabbOverlap(patientCrossing,oldCover),false);
  return{covers:branchCovers.map(c=>c.id),oldDraftRed:{position:[270,618],oldCover:[284,610,28,16],covered:false},
    note:'Explicit designed slab footprints only; load, depth, grade and full carried-litter animation remain pending.'};
});
data.validation={checks,summary:{pass:checks.filter(c=>c.status==='PASS').length,fail:checks.filter(c=>c.status==='FAIL').length,
  retainedDesignRed:1,correctedDraftRed:1,status:'bounded-proposal-only',fullRescueRouteApproved:false}};
data.retainedRed=[{id:'RED-stretcher-turn',corner,envelopeWorld:[180,44],angleDegrees:45,polygon,outsideVertices:outside,
  conclusion:'新承担总包络是明确候选；在v1直角转弯不成立，须另画转弯bay/调整局部路形，不能拿44行人PASS冒充。'}];
const out=path.join(dir,'exterior-route-v2-proposal.json');
const revise=process.argv.includes('--revise-preserved');
if(revise&&fs.existsSync(out))assert.equal(hash(fs.readFileSync(out)),hash(fs.readFileSync(path.join(dir,'exterior-route-v2-draft-001-proposal.json'))));
fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:revise?'w':'wx'});
assert.equal(hash(read(v1Path)),frozen);
console.log(JSON.stringify({path:out,sha256:hash(fs.readFileSync(out)),validation:data.validation,
  measurements:data.measurements,v1HashUnchanged:frozen},null,2));
process.exitCode=checks.some(c=>c.status==='FAIL')?1:0;
