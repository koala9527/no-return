import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { applyBellStairStudy } from '../../../../tools/lib/bell-stair-study.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, '../../../..');
const read = p => fs.readFileSync(path.join(root, p));
const json = p => JSON.parse(read(p));
const sha = b => createHash('sha256').update(b).digest('hex');
const basePath = 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json';
const stairPath = 'tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json';
const doorPath = 'tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json';
const oldLayoutPath = 'tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review-r2.json';

// These are manually authored rectilinear strips around visually reviewed roads.
// No pixels, mask, roof silhouette, old graybox coordinate or brightness is read
// to create floors/collision. A floor strip is a proposal, not a measured road.
export function buildPlan() {
  const base = json(basePath), stair = json(stairPath), door = json(doorPath), old = json(oldLayoutPath);
  if (sha(read(basePath)) !== stair.baseProposal.sha256 || sha(read(base.source.path)) !== base.source.sha256
    || door.source.sha256 !== base.source.sha256) throw new Error('Changed source binding');
  const proposal = applyBellStairStudy(base, stair);
  const south = proposal.units.find(u => u.id === 'gate-south');
  south.layers[0] = structuredClone(door.geometryVariants.find(v => v.id === 'v2-33px-landing').layer);
  south.layers[0].obstacles.push(...structuredClone(door.fixedDoorFrame), {
    id: 'south-door-parked-open', bounds: [601,999,2,35], basis: 'inherited-new-design',
    note: 'v2门扇90度开启的精确轴向包络。只测开门后交通，不写罗回战果、不模拟门扇运动。',
  });
  const floors = [], obstacles = [];
  const floor = (id,bounds,basis,note) => floors.push({id,bounds,basis,note});
  const obstacle = (id,bounds,note,basis='manual-visible-feature-envelope') => obstacles.push({id,bounds,basis,note});
  const strip = (id, points, width, note) => {
    for(let i=1;i<points.length;i++) {
      const [ax,ay]=points[i-1], [bx,by]=points[i];
      if(ax!==bx && ay!==by) throw new Error('Axis-aligned strips required: '+id);
      if(ax===bx && ay===by) continue;
      floor(`${id}-${i}`, [Math.min(ax,bx)-width/2,Math.min(ay,by)-width/2,Math.abs(bx-ax)+width,Math.abs(by-ay)+width],
        'manually-authored-visible-road-candidate',note);
    }
  };
  const start=[623,1224], southLanding=[623,1152], court=[623,950], northLanding=[624,808], junction=[624,786];
  const arrival=[start,southLanding,[623,1105],[623,1024],[623,982],court,[623,914],[624,914],[624,860],[624,832],northLanding,junction];
  const archiveRoad=[junction,[580,786],[580,774],[530,774],[530,762],[438,762],[438,748],[414,748],[414,704],[420,704],[420,644],[400,644],[400,615],[380,615],[380,589],[348,589]];
  const archiveInside=[[348,589],[281,589],[240,589],[240,580],[204,580]];
  const bellRoad=[junction,[650,786],[650,768],[708,768],[708,780],[740,780],[740,800],[780,800],[780,830],[815,830],[815,852],[850,852],[850,866],[894,866],[894,850],[920,850],[920,824],[936,824],[936,780],[949,780],[949,699]];
  const bellExit=[[949,699],[949,673],[886,673],[886,560],[949,560],[949,488],[949,468],[824,468]];
  const sideToTemple=[[824,468],[780,468],[690,468],[690,420],[625,420],[625,358],[625,292],[625,236]];
  const templeReturn=[[625,236],[625,358],[625,420],[625,541],[625,582],[614,582],[614,624],[612,624],[612,682],[637,682],[637,728],[650,728],[650,768],[650,786],junction];
  const herb=[court,[690,950],[690,940],[750,940],[790,940],[790,930],[906,930],[906,947],[930,947],[930,965],[947,965],[947,1030],[935,1030],[935,1072],[905,1072],[905,1100],[880,1100],[880,1118],[830,1118],[830,1136],[770,1136],[770,1152],southLanding];
  floor('ex-south-lower-stairs',[598,1186,50,48],'visible-stairs-manual-ground-proposal','沿既有下梯；高度和坡速尚未映射。');
  floor('ex-south-middle-landing',[600,1108,44,86],'visible-landing-manual-ground-proposal','接既有南阶并保留东向T连接；不是高度测量。');
  floor('ex-gate-court',[513,901,224,87],'visible-courtyard-manual-ground-proposal','连接两门下层；两组杂物、墙体独立保留。');
  strip('ex-north-approach',[[624,832],junction],24,'既有北阶外可见山路，矩形带是候选净地。');
  strip('ex-archive-road',archiveRoad,22,'沿西侧山路绕开藏经楼南岩块，不穿墙或屋顶。');
  strip('ex-bell-road',bellRoad,24,'沿岩竹群南侧绕行至钟楼南口。');
  strip('ex-bell-north-connector',[[949,524],[949,488],[949,468]],22,'补接v14北墙开口。开口可见，脚下地面/高差仍是候选。');
  strip('ex-bell-to-side',[[949,468],[824,468],[780,468],[690,468],[690,420],[625,420],[625,358]],22,'绕北口、东门楼南侧露明开口入殿前，完全避开小门楼屋顶。');
  strip('ex-temple-return',[[625,358],[625,541],[625,582],[614,582],[614,624],[612,624],[612,682],[637,682],[637,728],[650,728],[650,768],[650,786],junction],24,'正殿前院中央阶口接南侧主路；不借倒木/岩竹作地面。');
  strip('ex-herb-loop',herb,20,'走可见药圃外围弯路，不进入棚屋/种植畦。不是已证实的排水沟或担架通道。');

  obstacle('ex-court-west-wall',[491,856,22,183],'院墙/西檐足迹保守包络，门楼原墙仍保留。');
  obstacle('ex-court-east-wall-north',[737,855,23,59],'东出口北肩。');
  obstacle('ex-court-east-wall-south',[737,951,23,90],'东出口南肩；候选开口y914..951。');
  obstacle('ex-court-south-west-wall',[491,1024,82,18],'院南墙西段。');
  obstacle('ex-court-south-east-wall',[676,1024,84,18],'院南墙东段。');
  obstacle('ex-court-north-west-clutter',[518,890,45,53],'保留西北杂物，不把空院矩形覆盖它。');
  obstacle('ex-court-north-east-clutter',[703,888,33,47],'保留东北杂物；东缺口接近线从其南侧过。');
  obstacle('ex-archive-south-rocks',[254,712,134,65],'藏经楼南岩群的保守矩形；路线在x414外侧。');
  obstacle('ex-central-bamboo-rock-north',[688,592,136,95],'中央竹/石保守隔离，不从叶影生成碰撞。');
  obstacle('ex-central-bamboo-rock-south',[728,677,108,87],'中央大石及竹根保守包络。');
  obstacle('ex-central-rock-tail',[833,746,38,38],'中央岩群东南散石。');
  obstacle('ex-bell-west-boulder',[798,524,55,47],'旧x851缝的保守石包络；需美术复核边界，不能称精密测量。');
  obstacle('ex-temple-south-small-rock',[753,481,34,27],'殿前南墙内侧小石，北侧走线y468。');
  obstacle('ex-temple-south-wall-west',[444,518,147,14],'正殿外院南墙，中央阶口x591..657留空。');
  obstacle('ex-temple-south-wall-east',[657,518,153,14],'正殿外院南墙东段。');
  obstacle('ex-temple-fallen-timber',[462,461,107,54],'保留倒木，不沿旧arena越过。');
  obstacle('ex-temple-west-pavilion',[415,347,68,105],'未开顶小门楼：整体隔离，屋顶不作floor。');
  obstacle('ex-temple-east-pavilion',[770,326,67,107],'东侧小门楼：从南面开口绕过，屋顶不作floor。');
  obstacle('ex-herb-shelter-no-entry',[778,950,116,59],'棚屋仍有屋顶，没有内地面授权，不可穿越。');
  obstacle('ex-herb-jars',[763,962,18,35],'棚屋西侧坛罐。');
  obstacle('ex-herb-west-clutter',[764,1024,39,37],'棚南西侧小物件。');
  obstacle('ex-herb-west-bed',[761,1063,65,49],'西侧种植畦/石圈。');
  obstacle('ex-herb-east-bed',[837,1044,63,48],'东侧种植畦/石圈。');
  obstacle('ex-herb-north-shrubs',[897,904,40,21],'北侧弯路草木；走线在其南侧。');
  obstacle('ex-side-key-north-jamb',[800,430,10,16],'新门北接小门楼南端；原图未画。','new-design');
  obstacle('ex-side-key-south-jamb',[800,490,10,30],'新门南接外院南墙端；原图未画。','new-design');

  const dynamicGate={id:'ex-study-side-key-gate',bounds:[800,446,10,44],unlockPoint:[824,468],interactionRadius:12,
    basis:'new-design-not-drawn',layerId:'ground',initialState:'closed',control:'F-space-only-toggle',
    note:'仅实验开关。不是钥匙发放/钟楼战果；中央南阶仍可绕入，不能宣称剧情门控成立。'};
  const portals=[
    {id:'south-gate-entry',unitId:'gate-south',at:[623,1061],axis:'y',span:[598,648]},
    {id:'south-gate-court',unitId:'gate-south',at:[623,994],axis:'y',span:[607,641]},
    {id:'north-gate-court',unitId:'gate-north',at:[624,916],axis:'y',span:[598,650]},
    {id:'north-gate-stairs',unitId:'gate-north',at:[624,840],axis:'y',span:[598,654]},
    {id:'archive-east',unitId:'archive',at:[340,589],axis:'x',span:[564,613]},
    {id:'bell-south',unitId:'bell',at:[949,689],axis:'y',span:[923,977]},
    {id:'bell-north',unitId:'bell',at:[949,509],axis:'y',span:[938,960]},
    {id:'temple-stair',unitId:'temple',at:[625,350],axis:'y',span:[600,651]},
    {id:'gate-east',unitId:'chapter',at:[750,940],axis:'x',span:[930,950]},
    {id:'south-T-landing',unitId:'chapter',at:[640,1152],axis:'x',span:[1142,1162]},
    {id:'side-key-opening',unitId:'chapter',at:[805,468],axis:'x',span:[457,479]},
  ].map(p=>({...p,layerId:'ground',transition:'none-same-coordinate-continuous-ground',heightStatus:'candidate-unmeasured'}));
  const routeWaypoints=[];
  const route=(id,points,extra={})=>routeWaypoints.push({id,layerId:'ground',points,gateState:'open',...extra});
  route('01-south-entry-to-court',arrival.slice(0,6),{gateState:'closed'});
  route('02-court-to-archive',[...arrival.slice(5),...archiveRoad.slice(1),...archiveInside.slice(1)],{gateState:'closed'});
  route('03-archive-to-bell',[...archiveInside.slice().reverse(),...archiveRoad.slice().reverse().slice(1),...bellRoad.slice(1)],{gateState:'closed'});
  route('04-bell-stair-out-and-back',stair.routeWitness.map(p=>[p.x,p.y]),{layersAtWaypoints:stair.routeWitness.map(p=>p.layerId),gateState:'closed'});
  route('05-bell-to-side-key',bellExit,{gateState:'closed'});
  route('06-side-key-to-temple',sideToTemple,{actionBefore:'F-at-unlockPoint-experiment-only'});
  route('07-temple-to-court',[...templeReturn,...arrival.slice(5).reverse().slice(1)]);
  route('08-herb-loop-to-south-landing',herb);
  route('09-evacuation-exit',[southLanding,start]);
  route('10-herb-return-to-court',herb.slice().reverse());
  route('11-court-back-to-south-start',arrival.slice(0,6).reverse());
  const landmarks=[
    ['south-start','南阶图内起点/救伤出口',start],['south-landing','T平台/药圃回流',southLanding],
    ['gate-south','南门洞（开启候选）',[623,1024]],['court','山门院',court],
    ['gate-north','北门洞',[624,860]],['archive','藏经楼室内',[204,580]],
    ['bell-ground','钟楼南口',[949,699]],['bell-half','钟楼半层（非机关通过）',[926,555],'half'],
    ['side-key','侧钥门实验开关',[824,468]],['temple','正殿室内',[625,236]],
    ['herb-road','药圃外路/救伤交接口',[947,1000]],
  ].map(([id,label,position,layerId='ground'])=>({id,label,position,radius:12,layerId}));
  const groundLayers=proposal.units.map(u=>u.layers.find(l=>l.id==='ground'));
  const bell=proposal.units.find(u=>u.id==='bell');
  const chapter={id:'chapter',label:'血夜全章连续道路候选',viewBounds:[0,0,1254,1254],
    layers:[{id:'ground',label:'五处底层与外部候选走廊',
      floors:[...groundLayers.flatMap(l=>l.floors),...floors],
      obstacles:[...groundLayers.flatMap(l=>l.obstacles),...obstacles],
      thresholds:groundLayers.flatMap(l=>l.thresholds),start,route:arrival.map(([x,y])=>({x,y})),
      notes:['同一ground连续行走，无selectUnit/传送；floor并集减独立障碍。','仅合并五unit的ground；half/stair绝不提升到ground。']},
      ...bell.layers.filter(l=>l.id!=='ground')],transitions:[],walkConnections:bell.walkConnections};
  const runtimeItinerary=[];
  for(const r of routeWaypoints.slice(0,9)) {
    if(r.id==='04-bell-stair-out-and-back') {
      let current=null;
      r.points.forEach((p,i)=>{
        const layer=r.layersAtWaypoints[i];
        if(!current || current.expectedLayer!==layer){current={id:`04-bell-${runtimeItinerary.length}-${layer}`,waypoints:[],expectedLayer:layer};runtimeItinerary.push(current);}
        current.waypoints.push(p);
      });
    } else {
      if(r.actionBefore) {
        runtimeItinerary.push({id:'06-open-side-gate',waypoints:[[824,468]],expectedLayer:'ground',
          probeClosedGate:true,closedGateProbe:{direction:[-1,0],durationMs:800,minimumX:810+22*1254/6144,returnTo:[824,468]},action:'toggle-gate'});
        runtimeItinerary.push({id:'06-side-gate-out-and-back',waypoints:[[780,468],[824,468]],expectedLayer:'ground'});
        runtimeItinerary.push({id:'06-close-side-gate-from-east',waypoints:[[824,468]],expectedLayer:'ground',action:'toggle-gate'});
        runtimeItinerary.push({id:'06-reopen-side-gate',waypoints:[[824,468]],expectedLayer:'ground',action:'toggle-gate'});
      }
      runtimeItinerary.push({id:r.id,waypoints:r.points,expectedLayer:'ground'});
    }
  }
  runtimeItinerary.push({id:'10-return-up-to-T-landing',waypoints:[start,southLanding],expectedLayer:'ground'});
  for(const r of routeWaypoints.slice(9))runtimeItinerary.push({id:r.id,waypoints:r.points,expectedLayer:'ground'});
  const merged={schemaVersion:1,status:'proposal-not-approved',source:base.source,worldWidthHypothesis:6144,
    actorHalfSizeWorld:22,bodyHalfWorld:22,userReview:'pending',artReview:'pending',productionApproved:false,units:[chapter],
    limits:['Independent manually authored candidate; full44/world6144 hypothesis; no production approval, combat or story facts.']};
  const refs=[basePath,stairPath,doorPath,oldLayoutPath,'design/narrative/01-blood-night.md','design/gdd/campaign-ten-chapters.md',
    'src/config/chapter-one-graybox.ts','src/gameplay/collision/move-resolver.ts','src/gameplay/collision/overlap.ts',
    'src/config/player-config.ts','tools/lib/interior-study.mjs','tools/lib/bell-stair-study.mjs','tools/lib/bell-surface-walk.mjs',
    'tools/lib/chapter-route-study.mjs','tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json','tasks/campaign-refactor/evidence/2026-11-20/restart/graybox-data/red-return-route.txt',
    'tasks/campaign-refactor/evidence/2026-11-20/restart/graybox-data/red-route-handoff.txt'];
  return {schemaVersion:1,id:'exterior-route-v1',chapterId:'01',chapterKey:'blood-night',status:'proposal-not-approved',
    source:base.source,worldWidthHypothesis:6144,actorHalfSizeWorld:22,userReview:'pending',artReview:'pending',productionApproved:false,
    coordinateUnits:'v14-original-image-pixels',worldPerImagePixel:6144/1254,actorHalfSizeImage:22*1254/6144,
    actualImageReview:{tool:'view_image',date:'2026-12-01',sourceSha256:base.source.sha256,role:'open-roof-study-not-approved-master'},
    sourceBindings:refs.map(p=>({path:p,sha256:sha(read(p))})),
    groundAdditions:{floors,obstacles},units:[chapter],proposal:merged,southStart:start,portals,routeWaypoints,landmarks,dynamicGate,runtimeItinerary,
    runtimeItinerarySemantics:'Process waypoints in order with continuous ordinary input; expectedLayer checked at end of step. If probeClosedGate: after reaching824468 hold left800ms, assert X>=814.490234375, walk back824468. Execute action AFTER waypoints AND probe/return. Only initial reset at southStart. No selectUnit/position mutation/teleport. F is experimental geometry only.',
    orderedTestRouteIds:routeWaypoints.slice(0,9).map(r=>r.id),
    integration:{mode:'already-merged-proposal',unitId:'chapter',groundFirst:true,stairAndHalfPreserved:true,walkConnections:4,
      model:'buildInteriorModel(plan.proposal, {resolveMove,baseMoveSpeed})',session:'createChapterRouteStudy(model,{floor,playerConfig,plan})',
      doNotMergeTwice:true,groundObstacleRemovalIds:[],
      bellHighReferenceHandling:'Base ground contains only wall feet, support columns and stair rail feet; all retained. No half prop/rail/NPC/mechanism references imported into ground.',
      southDoor:'Replace gate-south layer by explicit v2 variant, add three fixed frame solids and exact open leaf. All other units unchanged.',
      staticGatePolicy:'dynamicGate must be added by session while closed, not duplicated in ground.obstacles.'},
    designChanges:[
      {id:'D01',kind:'inherited-unapproved-v2-south-gate',source:doorPath,note:'南肩南移26px、新25x26基底/墙延长、新门框/开启门扇；图未画，四柱不动。'},
      {id:'D02',kind:'new-side-key-assembly',obstacleIds:['ex-side-key-north-jamb','ex-side-key-south-jamb',dynamicGate.id],note:'现露明开口新增可控门与两肩；不是原图已有锁门。'},
      {id:'D03',kind:'new-ground-registration',note:'外路宽20/22/24图像px是人工候选净地带，非测量；所有阶/门槛当可走低阈值，实际高差未批准。'},
      {id:'D04',kind:'inherited-interior-design',note:'v14合成开顶与既有新增内墙/窗沟、钟楼平台下地面仍未批准，不声称恢复了未知原始地面。'},
    ],
    retainedFailures:{oldRouteGaps:structuredClone(old.routeGaps),
      oldGapsStatus:'original-v11-ambiguous-unchanged; numerical-v14-candidate-links-do-not-approve-v11',
      oldBellWestPolyline:old.mainRoutes.find(r=>r.id==='main-bell-to-temple').polyline,
      oldGrayboxCoordinatesUsed:false,grayboxHistory:'Only topology/return-route and node-handoff failure obligations reused; no 8192-coordinate conversion.'},
    unresolved:[
      {id:'U01',status:'pending',topic:'正文药圃隔墙邻接',detail:'v14药圃在东南，藏经楼在西侧；外路连通不满足隔一堵墙听咳。窗沟保留，但不能把胡婶移到此处并称已忠实；需另审藏经楼邻接避难区或正式空间修订。'},
      {id:'U02',status:'pending',topic:'排水沟/担架',detail:'外围可见山路不等于正文墙下排水沟。仅提供[947,1000]交接口至[623,1224]救伤候选线；担架宽度/转弯/沟剖面未给，44单人通过不替代。'},
      {id:'U03',status:'pending',topic:'侧钥剧情门控',detail:'侧门F只空间测试；殿前中央南阶可绕行，不阻故事顺序，也不自动发钥匙。南门开门后交通没有验证首战封锁。'},
      {id:'U04',status:'pending',topic:'图像/高差/遮挡',detail:'v14是1254开顶研究，平台下地面仍需独立美术；南长阶/院阶除钟楼短梯外没有高度模型；不能将2D连通称真实全地形或HD通过。'},
      {id:'U05',status:'pending',topic:'场内动态',detail:'仅继承静态室内/南门开启实体；炭盆、双人、灯、钟槌/横木/槽/扶柱/救险时间线均未纳入本外路通行验收。四场仍留原室内，未搬到院里。'},
    ],
    limits:['候选静态连通与真实移动解算可复现检查，不是人类批准、Boss战果、生产碰撞/出生或M01完成。',
      '所有未注册floor区域不可走；未将屋顶、遮罩或图像亮度当碰撞。有限通道非整图自由探索证明。',
      'landmarks为试走观察点，非剧情触发/安全检查点；起点非生产出生；图内出口不实现跨章。']};
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const target=path.join(here,'exterior-route-v1.json');
  const revise=process.argv.includes('--revise-preserved');
  if(revise && fs.existsSync(target)) {
    const oldHash=sha(fs.readFileSync(target));
    if(!fs.readdirSync(here).filter(p=>/^exterior-route-v1-run-\d{3}-plan\.json$/.test(p))
      .some(p=>sha(fs.readFileSync(path.join(here,p)))===oldHash)) throw new Error('Save exact previous plan in a run before revising');
  }
  fs.writeFileSync(target,JSON.stringify(buildPlan(),null,2)+'\n',{flag:revise?'w':'wx'});
  console.log(JSON.stringify({path:target,sha256:sha(fs.readFileSync(target)),status:'proposal-not-approved'}));
}
