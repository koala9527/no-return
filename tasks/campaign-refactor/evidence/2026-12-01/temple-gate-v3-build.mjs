import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { floorComplement } from '../../../../tools/lib/interior-study.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url)),base='tasks/campaign-refactor/evidence/2026-12-01/';
const sha=b=>createHash('sha256').update(b).digest('hex'),sources=[];
function read(path){const b=fs.readFileSync(root+path);sources.push({path,sha256:sha(b)});return b;}
const original=JSON.parse(read(base+'exterior-route-v1.json'));
assert.equal(sources[0].sha256,'c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc');
read('tools/lib/interior-study.mjs');read('design/narrative/01-blood-night.md');read(original.proposal.source.path);
const plan=structuredClone(original),ground=plan.proposal.units[0].layers.find(l=>l.id==='ground');
const central={id:'v3-temple-main-entrance-barrier',bounds:[591,518,66,14],basis:'new-design-not-drawn',
 note:'新封闭横栅接既有南墙两端，封中央绕行；不是原画已有物。侧钥门成为候选唯一入口，中央门暂不开放。'};
ground.obstacles.push(central);
plan.id='chapter-temple-side-gate-v3';plan.revision='v3-central-bypass-closed-candidate';
plan.dynamicGate.note='侧门仍为F实验开关，不授予铜钥或钟楼战果。新增中央封栅只验证候选拓扑，需美术/用户审阅。';
plan.landmarks.find(l=>l.id==='side-key').label='侧门唯一入口实验开关';
plan.newDesign={centralBarrier:central,closedReason:'天岳门封闭正殿前院中央口的候选横栅；正文未明说此栅，需裁定。',
 sideGateAndJambsInherited:true,worldWidthHypothesis:6144,actualStoryKeyAwarded:false,productionApproved:false};
// Replace only the old post-temple return leg: the new central closure also
// blocks leaving through it. Walk back through the same side gate and bell road.
const side=original.runtimeItinerary.find(l=>l.id==='06-side-key-to-temple');
const bell=original.runtimeItinerary.find(l=>l.id==='05-bell-to-side-key');
const toBell=original.runtimeItinerary.find(l=>l.id==='03-archive-to-bell');
assert.ok(toBell);
const bellToCourt=[[949,699],[949,780],[936,780],[936,824],[920,824],[920,850],[894,850],[894,866],[850,866],[850,852],[815,852],[815,830],[780,830],[780,800],[740,800],[740,780],[708,780],[708,768],[650,768],[650,786],[624,786],[624,808],[624,832],[624,860],[624,914],[623,914],[623,950]];
plan.runtimeItinerary=plan.runtimeItinerary.map(l=>l.id==='07-temple-to-court'?{...l,waypoints:[...side.waypoints.toReversed(),...bell.waypoints.toReversed().slice(1),...bellToCourt.slice(1)],note:'经唯一侧门与钟楼外路回山门；不穿新增中央封栅。'}:l);
// The original plan also carries a convenience units mirror. Keep it consistent
// with the sole runtime source proposal, and do not leave old U03 prose active.
plan.units=structuredClone(plan.proposal.units);
plan.groundAdditions.obstacles.push(central);
plan.unresolved.find(u=>u.id==='U03').detail='新中央封栅候选在登记地面内阻止绕行，侧门成为唯一候选入口；F仍只为实验，不发铜钥/钟楼战果。新封栅需正文/美术审阅，首战封锁未验。';
plan.designChanges.push({id:'v3-central-closure',kind:'new-design-not-drawn',obstacleIds:[central.id],note:central.note});
plan.sourceBindings=[...original.sourceBindings,...sources];
const S=6144/1254,smallHalf=20/S;
const rect=b=>({x:b[0],y:b[1],width:b[2],height:b[3]});
// The 40-world free-center set contains every legal full44 center with a
// 2-world open margin. Thus disconnection of this larger free set rules out
// any full44 path, including boundary-only/diagonal paths. No pixel sampling.
function connectivity(obstacles){
 const voids=floorComplement(ground.floors.map(f=>rect(f.bounds)),1254,1254);
 const blocked=[...voids,...obstacles.map(o=>rect(o.bounds))].map(r=>({x0:r.x-smallHalf,x1:r.x+r.width+smallHalf,y0:r.y-smallHalf,y1:r.y+r.height+smallHalf}));
 const low=smallHalf,high=1254-smallHalf,ys=[...new Set([low,high,...blocked.flatMap(r=>[r.y0,r.y1]).filter(y=>y>low&&y<high)])].sort((a,b)=>a-b),nodes=[],rows=[];
 for(let j=1;j<ys.length;j++){const y0=ys[j-1],y1=ys[j],ym=(y0+y1)/2;
  const spans=blocked.filter(r=>ym>r.y0&&ym<r.y1).map(r=>[Math.max(low,r.x0),Math.min(high,r.x1)]).filter(s=>s[1]>s[0]).sort((a,b)=>a[0]-b[0]);
  const merged=[];for(const s of spans){if(merged.length&&s[0]<=merged.at(-1)[1])merged.at(-1)[1]=Math.max(merged.at(-1)[1],s[1]);else merged.push([...s]);}
  const free=[];let x=low;for(const [a,b]of merged){if(a>x)free.push([x,a]);x=Math.max(x,b);}if(x<high)free.push([x,high]);
  const row=free.map(([x0,x1])=>{const id=nodes.length;nodes.push({id,x0,x1,y0,y1,links:[]});return id;});
  if(rows.length)for(const a of rows.at(-1))for(const b of row)if(Math.min(nodes[a].x1,nodes[b].x1)-Math.max(nodes[a].x0,nodes[b].x0)>1e-10){nodes[a].links.push(b);nodes[b].links.push(a);}
  rows.push(row);
 }
 const at=p=>nodes.filter(n=>p[0]>n.x0&&p[0]<n.x1&&p[1]>=n.y0&&p[1]<=n.y1).map(n=>n.id);
 const visited=new Set(at([623,1224])),queue=[...visited];assert.ok(queue.length);
 for(let i=0;i<queue.length;i++)for(const k of nodes[queue[i]].links)if(!visited.has(k)){visited.add(k);queue.push(k);}
 const targets=Object.fromEntries(plan.landmarks.filter(l=>l.layerId==='ground').map(l=>[l.id,at(l.position).some(k=>visited.has(k))]));
 return{method:'exact-rectilinear-open-slab-connectivity-of-larger-full40-center-space',marginToFull44World:2,nodes:nodes.length,reachedNodes:visited.size,targets};
}
const oldClosed=connectivity(original.proposal.units[0].layers.find(l=>l.id==='ground').obstacles.concat(original.dynamicGate));
const newClosed=connectivity(ground.obstacles.concat(plan.dynamicGate)),newOpen=connectivity(ground.obstacles);
assert.equal(oldClosed.targets.temple,true,'Retain original bypass RED');assert.equal(newClosed.targets.temple,false,'Closed side gate must separate temple');assert.equal(newOpen.targets.temple,true);
for(const id of ['south-start','south-landing','court','archive','bell-ground','side-key','herb-road'])assert.equal(newClosed.targets[id],true,id);
const result={status:'PASS-CANDIDATE-TOPOLOGY',productionApproved:false,userReview:'pending',artReview:'pending',firstTimePlayers:0,sourceBindings:sources,
 oldClosedBypass:oldClosed,newClosed,newOpen,additions:[central],removedOriginalFloors:0,removedOriginalObstacles:0,
 limits:['Larger40 free-center disconnection proves full44 cannot bypass on registered planar ground only.','Open connectivity is not full44 traversal: independent actual movement/runtime still required.','Central barrier and existing candidate side gate require actual art/human approval. No story key awarded.','No proof of unregistered image geometry, heights, production collision/spawn/occlusion or human play.']};
// Versioned run01 files are retained before this metadata correction.
for(const [name,obj]of [['temple-gate-v3.json',plan],['temple-gate-v3-topology.json',result]])fs.writeFileSync(root+base+name,JSON.stringify(obj,null,2)+'\n');
console.log(JSON.stringify({status:result.status,oldClosedTemple:oldClosed.targets.temple,newClosedTemple:newClosed.targets.temple,newOpenTemple:newOpen.targets.temple,closedNodes:newClosed.nodes}));
