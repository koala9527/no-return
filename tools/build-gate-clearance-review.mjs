import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const proposalPath = 'tasks/campaign-refactor/evidence/2026-11-29/gate-pillar-clearance-v2.json';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bytes = await readFile(resolve(root, proposalPath));
const proposal = JSON.parse(bytes);
assert.equal(proposal.schemaVersion, 1);
assert.equal(proposal.revision, 2);
assert.equal(proposal.status, 'proposal-not-approved');
assert.equal(proposal.productionApproved, false);
assert.equal(proposal.userReview, 'pending');
assert.equal(proposal.artReview, 'pending');
assert.equal(proposal.phases.length, 19);
assert.deepEqual(proposal.geometryVariants.map(v => v.id), ['original-7px', 'v1-9_5px', 'v2-33px-landing']);
const sourceBindings = [{ path: proposalPath, sha256: hash(bytes) }];
// Validate immutable source bindings, not approval or gameplay readiness.
for (const binding of [...proposal.sourceBindings, proposal.source]) {
  const actual = await readFile(resolve(root, binding.path));
  assert.equal(hash(actual), binding.sha256, `Changed source: ${binding.path}`);
  sourceBindings.push({ path: binding.path, sha256: hash(actual) });
}
const image = await readFile(resolve(root, proposal.source.path));
assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(image.readUInt32BE(16), 1254);
assert.equal(image.readUInt32BE(20), 1254);
const weapon = await readFile(resolve(root, 'src/config/weapon-config.ts'), 'utf8');
const longSaber = weapon.match(/long_saber:\s*\{([\s\S]*?)\n\s*\}/)?.[1];
const existingWeaponReference = {
  id: 'long_saber', reachWorld: Number(longSaber?.match(/\breach:\s*([\d.]+)/)?.[1]),
  fullArcDegrees: Number(longSaber?.match(/\battackArcDegrees:\s*([\d.]+)/)?.[1]),
  path: 'src/config/weapon-config.ts',
  meaning: '现有长刀配置量尺，放到同一候选手枢轴比较；不是罗回参数，也不是引擎出招位置。',
};
assert.equal(existingWeaponReference.reachWorld, 60);
assert.equal(existingWeaponReference.fullArcDegrees, 60);
const data = {
  schemaVersion: 1, kind: 'gate-clearance-authored-review-not-gameplay',
  status: 'proposal-not-approved', productionApproved: false, userReview: 'pending', artReview: 'pending',
  sourceBindings, proposal, existingWeaponReference,
  branchContract: { comparisons: ['original-7px', 'v1-9_5px'], authoredPhases: 'v2-33px-landing', autoPlay: false },
};
const imageHref = relative(out, resolve(root, proposal.source.path)).replaceAll('\\', '/');
const jsonHref = relative(out, resolve(root, proposalPath)).replaceAll('\\', '/');
const mdHref = jsonHref.replace(/\.json$/, '.md');
const html = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,"><title>血夜 · 南门柱后净空 v2</title>
<style>
:root{font-family:system-ui,"Microsoft YaHei",sans-serif;color:#263b35;background:#eee9dd;line-height:1.65}*{box-sizing:border-box}body{margin:0 auto;max-width:1460px;padding:24px}h1{font-size:clamp(23px,3vw,34px);margin:5px 0}h2{font-size:19px;margin:0 0 8px}p{margin:8px 0}a{color:#285f64}a,code{overflow-wrap:anywhere}.eyebrow{letter-spacing:.12em;color:#60736d;font-size:13px}.warning{padding:12px 16px;border-left:4px solid #ae5136;background:#f8ece0;color:#713e2d}.bad{color:#973e2b}.muted{color:#536c63}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}.card{background:#fbf8f0;border:1px solid #cbc7b8;padding:14px;min-width:0}.card[data-selected=true]{border:2px solid #28685b;padding:13px}.card strong{display:block;font-size:18px}.controls{display:grid;grid-template-columns:minmax(180px,.8fr) minmax(260px,1.6fr) minmax(180px,1fr) auto;gap:12px;align-items:end;margin:20px 0}label{display:flex;flex-direction:column;min-width:0;font-size:14px}select,input,button{font:inherit;max-width:100%;min-width:0}select,button{padding:9px;border:1px solid #8d9b8c;background:#fffdf7;border-radius:3px;color:inherit}input[type=range]{width:100%;accent-color:#28685b}button{cursor:pointer}.buttons{display:flex;gap:6px}.grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:20px;align-items:start}.grid>*{min-width:0}.stage-wrap{background:#263d37;border-radius:6px;padding:12px}.stage-head{color:#f3ebd7;margin:0 0 6px;font-size:14px}svg#stage{display:block;width:100%;height:auto;max-height:780px;background:#263d37}.panel{background:#fbf8f0;padding:17px;border:1px solid #cbc7b8;overflow-wrap:anywhere}pre{font:13px/1.65 ui-monospace,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0}.legend{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;margin-top:8px}.legend span:before{content:'■';color:var(--key);margin-right:5px}.small{font-size:13px}details{margin-top:18px;padding:14px;background:#fbf8f0;border:1px solid #cbc7b8}summary{cursor:pointer;font-weight:600}li{margin:7px 0}.reference{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;margin-top:14px}.reference img{width:100%;height:auto;display:block}.hash{font:12px/1.6 ui-monospace,monospace;word-break:break-all}.table-scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:7px;border-bottom:1px solid #d3cebf}svg text{font-family:system-ui,sans-serif;paint-order:stroke;stroke:#263d37;stroke-width:.65px;fill:#fff7df}svg path,svg rect,svg line,svg polyline,svg circle{vector-effect:non-scaling-stroke}@media(max-width:850px){body{padding:14px}.grid,.reference{grid-template-columns:minmax(0,1fr)}.controls{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cards{gap:7px}.card{padding:9px;font-size:13px}.card[data-selected=true]{padding:8px}.card strong{font-size:16px}}@media(max-width:460px){.controls,.cards{grid-template-columns:minmax(0,1fr)}.card strong{display:inline;margin-right:10px}.card p{margin:3px 0}.stage-wrap{padding:6px}.panel{padding:12px}}
</style></head><body>
<div class="eyebrow">无归 / M01 / 独立结构审阅</div><h1>南门柱后：从能站下到能退让</h1>
<p>三份几何独立比较 · 1254原图坐标 · 世界宽6144仅作换算假设</p>
<div class="warning"><strong>人类与艺术审批均 pending · productionApproved: false</strong><br>这是手动空间编排页，未运行物理、战斗或AI。新地面、门框与刀域均待审；原图未完成这些修改。</div>
<div class="cards" id="comparison-cards"></div>
<div class="controls">
<label>结构选项<select id="variant"><option value="original-7px">原结构 · 7px（失败）</option><option value="v1-9_5px">旧凹位 · 9.5px（余量不足）</option><option value="v2-33px-landing" selected>新平台 · 33px（候选）</option></select></label>
<label>阶段 / 对照动作<select id="phase"></select></label>
<label>阶段内位置 <output id="fraction-label">0%</output><input id="fraction" type="range" min="0" max="1000" step="1" value="0"></label>
<div class="buttons"><button id="start" type="button">起点</button><button id="end" type="button">终点</button></div></div>
<div class="grid"><div><div class="stage-wrap"><p class="stage-head" id="stage-label"></p><svg id="stage" viewBox="560 960 130 168" role="img" aria-label="南门候选结构与完整脚框示意"></svg></div>
<div class="legend"><span style="--key:#cddac0">候选地面</span><span style="--key:#876752">柱与墙</span><span style="--key:#d9ad58">新门与固定框</span><span style="--key:#26a67a">P：44移动AABB</span><span style="--key:#5b95df">N：旧40参照</span><span style="--key:#bf5262">170压力刀域</span><span style="--key:#64bfd4">柱后径向影区</span></div>
<p class="small">整个平台不是安全影区；柱影只表示径向遮蔽，不增添可走地面。环境与角色均画完整AABB；精灵帧、受击圆与移动框不是同一尺寸。</p></div>
<aside class="panel"><h2 id="selection-title"></h2><p id="phase-meaning"></p><pre id="state"></pre><p class="warning" id="branch-warning"></p><div id="attack-note"></div>
<p class="small">虚线浅色扇形是现有长刀 <strong>60world / 60°</strong> 配置量尺，放在同一候选手枢轴对照；不是罗回已批准刀程或引擎出招位置。红色 <strong>170world / 80°</strong> 仅是遮蔽压力假设。</p>
<p class="small">当前 attack-sector 没有墙柱参数。页面的几何射线截断不能让游戏阻刀生效；第一轮门挡刀、托门手部和门刮衣角也未完成。</p></aside></div>
<details open><summary>怎么读这个方案</summary><ul><li>新平台净空33×33px来自44脚框 + 两侧50闪避位移 + 两侧各两步微调。仅保证指定中心的一次50位移包络；80突进向北、南、西仍失败。</li><li>旧选项只显示原完整结构及静态/南北一步对照，不显示v2的门框、刀域、人物编排，也不套用v2的通过结论。</li><li>新选项使用完整19段手动相位。P/N路径按弧长采样；门角线性变化，跟门NPC沿弧线。对白一秒只是滑条占位，等待人工推进。没有自动播放。</li><li>柱影按每条射线首次正相交截断，轮廓包括阻挡角点及其两侧事件。四角射线加凸影区与柱底分离关系说明完整容差脚框，不能只看中心。解析证据仅对固定刀源与指定横刀相位成立。</li></ul></details>
<details><summary>失败记录、待美术修改与边界</summary><ul id="failures"></ul><ul id="art-changes"></ul><p>完整RED/GREEN、连续算法与真实控制器小探针保留在提案中；本页不执行这些函数字符串。</p></details>
<details id="image-reference"><summary>v14原图独立对照（未画出本方案，不是地面底图）</summary><div class="reference"><figure style="margin:0"><img id="reference-image" src="${imageHref}" width="1254" height="1254" alt="v14原始结构研究图，独立于候选几何"><figcaption>完整原图，无几何叠加，无裁剪替换。</figcaption></figure><div><p>图中门楼与柱仅供视觉核对。西南墙肩南移26px、新平台基底、北/西移后的门铰及新固定门框需要美术重绘；外缘承重与岩岸落差尚未证实。</p><p>图源仍是v14；v17等新候选不会自动转绑此方案。</p><p class="hash">v14 SHA-256：${proposal.source.sha256}</p></div></div></details>
<footer><p><a href="${mdHref}">提案说明与复现记录</a> · <a href="${jsonHref}">原提案JSON</a> · <a href="gate-clearance-review.json">本页数据与绑定</a> · <a href="encounter-space-review.html">旧相位页</a></p><p class="hash">提案 SHA-256：${hash(bytes)}</p></footer>
<script id="page-data" type="application/json">${JSON.stringify(data).replaceAll('<', '\u003c')}</script>
<script>
const data=JSON.parse(document.getElementById('page-data').textContent),D=data.proposal;
const $=id=>document.getElementById(id),S=D.worldWidthHypothesis/D.source.width,NS='http://www.w3.org/2000/svg';
const corners=b=>[[b[0],b[1]],[b[0]+b[2],b[1]],[b[0]+b[2],b[1]+b[3]],[b[0],b[1]+b[3]]];
const box=(p,h)=>[p[0]-h,p[1]-h,2*h,2*h];
function node(tag,attrs={},parent=$('stage')){const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));parent.append(e);return e}
function rect(b,attrs={},parent){return node('rect',{x:b[0],y:b[1],width:b[2],height:b[3],...attrs},parent)}
const polygonPath=pts=>pts.map((p,i)=>(i?'L':'M')+p.join(',')).join(' ')+'Z';
const compound=polygons=>polygons.map(polygonPath).join(' ');
function path(points,attrs={},parent){return node('path',{d:polygonPath(points),...attrs},parent)}
function label(p,text,attrs={}){const e=node('text',{x:p[0],y:p[1],'font-size':2.4,...attrs});e.textContent=text;return e}
function line(points,color,parent){return node('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:color,'stroke-width':1.4,'stroke-dasharray':'4 3'},parent)}
function along(points,u){if(points.length===1)return [...points[0]];const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));let remain=lengths.reduce((a,b)=>a+b,0)*u;for(let i=0;i<lengths.length;i++){if(remain<=lengths[i]||i===lengths.length-1){const t=lengths[i]?remain/lengths[i]:0;return points[i].map((v,j)=>v+t*(points[i+1][j]-v))}remain-=lengths[i]}return [...points.at(-1)]}
function doorPolygon(angle){const a=angle*Math.PI/180,[hx,hy]=D.door.hinge;return corners(D.door.localBounds).map(([u,v])=>[hx+u*Math.cos(a)+v*Math.sin(a),hy-u*Math.sin(a)+v*Math.cos(a)])}
// Edge intersections support rotated convex door geometry without treating its AABB as a door.
function rayHit(origin,dir,poly){let nearest=Infinity;const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],edge=[b[0]-a[0],b[1]-a[1]],q=[a[0]-origin[0],a[1]-origin[1]],den=cross(dir,edge);if(Math.abs(den)<1e-12)continue;const t=cross(q,edge)/den,v=cross(q,dir)/den;if(t>1e-9&&v>=-1e-9&&v<=1+1e-9)nearest=Math.min(nearest,t)}return nearest}
function contours(attack,blockers,pillar){const [lo,hi]=attack.angleRangeDegrees,R=attack.reachImage,O=attack.origin,angles=[lo,hi];for(let a=lo;a<hi;a+=.25)angles.push(a);for(const poly of blockers)for(const p of poly){const base=Math.atan2(p[1]-O[1],p[0]-O[0])*180/Math.PI;for(const shift of [-360,0,360])for(const e of [-1e-6,0,1e-6]){const a=base+shift+e;if(a>=lo&&a<=hi)angles.push(a)}}angles.sort((a,b)=>a-b);const unique=angles.filter((a,i)=>!i||a-angles[i-1]>1e-10);const rays=unique.map(a=>{const v=[Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180)],distance=Math.min(R,...blockers.map(p=>rayHit(O,v,p))),pillarDistance=rayHit(O,v,pillar);return{angle:a,point:[O[0]+v[0]*distance,O[1]+v[1]*distance],far:[O[0]+v[0]*R,O[1]+v[1]*R],pillarDistance,near:[O[0]+v[0]*Math.min(R,pillarDistance),O[1]+v[1]*Math.min(R,pillarDistance)]}});
const shadow=[],shadowOutlines=[];let run=[];for(const r of rays){if(r.pillarDistance<R)run.push(r);else if(run.length){if(run.length>1)shadowOutlines.push([...run.map(v=>v.near),...run.map(v=>v.far).reverse()]);run=[]}}if(run.length>1)shadowOutlines.push([...run.map(v=>v.near),...run.map(v=>v.far).reverse()]);for(let i=1;i<rays.length;i++){const a=rays[i-1],b=rays[i];if(a.pillarDistance<R&&b.pillarDistance<R)shadow.push([a.near,a.far,b.far,b.near])}return{raw:[O,...rays.map(r=>r.far)],clipped:[O,...rays.map(r=>r.point)],shadow,shadowOutlines,rays}}
const comparisonPhases=[{id:'compare-static',label:'静态居中脚框'},{id:'compare-north-step',label:'向北一个稳态步长'},{id:'compare-south-step',label:'向南一个稳态步长'}];
function current(){return D.geometryVariants.find(v=>v.id===$('variant').value)}
function fillPhases(){const v=current(),isNew=v.id==='v2-33px-landing';$('phase').replaceChildren();for(const p of isNew?D.phases:comparisonPhases){const o=document.createElement('option');o.value=p.id;o.textContent=isNew?(D.phases.indexOf(p)+1).toString().padStart(2,'0')+' · '+p.id+' · '+p.meaning:p.label;$('phase').append(o)}$('fraction').value='0';draw()}
function draw(){const variant=current(),layer=variant.layer,isNew=variant.id==='v2-33px-landing',u=Number($('fraction').value)/1000,phaseId=$('phase').value,stage=$('stage');stage.replaceChildren();$('fraction-label').value=(u*100).toFixed(1)+'%';
document.querySelectorAll('[data-variant-card]').forEach(e=>e.dataset.selected=String(e.dataset.variantCard===variant.id));
const ground=node('g',{id:'ground'});for(const f of layer.floors)rect(f.bounds,{fill:f.basis==='new-design'?'#dee5b3':'#cddac0',stroke:'#9dad8d','data-floor-id':f.id},ground);
const structure=node('g',{id:'structure'});for(const o of layer.obstacles)rect(o.bounds,{fill:o.basis==='new-design'?'#987a49':'#876752',stroke:'#4c4035','data-obstacle-id':o.id},structure);
const thresholds=node('g',{id:'thresholds'});for(const t of layer.thresholds)rect(t.bounds,{fill:'#bdba74',opacity:.5,'data-threshold-id':t.id},thresholds);
let player,npc=null,angle=null,doorPoints=null,attackId=null,attackData=null,guardShown=false;const comparison=D.validation.result.comparison.find(v=>v.id===variant.id);
if(isNew){const phase=D.phases.find(p=>p.id===phaseId);player=along(phase.playerPath,u);angle=phase.doorAngles[0]+u*(phase.doorAngles[1]-phase.doorAngles[0]);if(phase.npcPath)npc=along(phase.npcPath,u);else{const m=phase.npcMotion,a=(angle+m.angleOffsetDegrees)*Math.PI/180;npc=[m.hinge[0]+m.radius*Math.cos(a),m.hinge[1]-m.radius*Math.sin(a)]}
rect(D.clearanceDesign.clearSquareBounds,{id:'turn-square',fill:'none',stroke:'#2c8865','stroke-width':2,'stroke-dasharray':'7 4'});label([584,1080],'33px净空 ≠ 安全影区',{'font-size':2.1});
node('path',{id:'full-sweep',d:compound(D.door.fullSweep.polygons),fill:'#d9ad58','fill-opacity':.15,'data-subpaths':D.door.fullSweep.polygons.length});
const frame=node('g',{id:'fixed-frame'});for(const f of D.fixedDoorFrame)rect(f.bounds,{fill:'#d9ad58',stroke:'#705622','data-frame-id':f.id},frame);
doorPoints=doorPolygon(angle);path(doorPoints,{id:'door',fill:'#ebc774',stroke:'#674511','stroke-width':1.5});node('circle',{id:'hinge',cx:D.door.hinge[0],cy:D.door.hinge[1],r:.8,fill:'#522f23'});
const routes=node('g',{id:'routes'});line(phase.playerPath,'#26845e',routes);if(phase.npcPath)line(phase.npcPath,'#426ca4',routes);
attackId=phase.attackId||null;
if(attackId){const a=D.attacks.find(a=>a.id===attackId),pillar=corners(layer.obstacles.find(o=>o.id==='south-column-sw').bounds),blockers=[...layer.obstacles.map(o=>corners(o.bounds)),...D.fixedDoorFrame.map(o=>corners(o.bounds)),doorPoints];const c=contours(a,blockers,pillar),g=node('g',{id:'attack-domain','data-attack-id':attackId});
path(c.raw,{id:'raw-pressure-sector',fill:'#b9475c','fill-opacity':.14,stroke:'#ba6572','stroke-dasharray':'3 3'},g);
node('path',{id:'pillar-shadow',d:compound(c.shadow),fill:'#64bfd4','fill-opacity':.36,stroke:'none','data-subpaths':c.shadow.length},g);
node('path',{id:'pillar-shadow-outline',d:compound(c.shadowOutlines),fill:'none',stroke:'#5bacc3','stroke-width':1.1,'data-subpaths':c.shadowOutlines.length},g);
path(c.clipped,{id:'clipped-pressure-sector',fill:'#c65064','fill-opacity':.54,stroke:'#a34153','stroke-width':1.1},g);
const ref=data.existingWeaponReference,pts=[a.origin];for(let x=-ref.fullArcDegrees/2;x<=ref.fullArcDegrees/2;x+=.25){const r=(a.headingDegrees+x)*Math.PI/180;pts.push([a.origin[0]+Math.cos(r)*ref.reachWorld/S,a.origin[1]+Math.sin(r)*ref.reachWorld/S])}path(pts,{id:'source-60-sector',fill:'none',stroke:'#fbf5df','stroke-width':1.8,'stroke-dasharray':'5 3'},g);
node('circle',{cx:a.origin[0],cy:a.origin[1],r:.6,fill:'#f6e6d2'},g);
guardShown=attackId==='cut-toward-pillar';if(guardShown){rect(D.attackSemantics.coverGuardBox,{id:'cover-guard',fill:'none',stroke:'#edf8fd','stroke-width':2,'stroke-dasharray':'3 2'},g);for(const p of corners(D.attackSemantics.coverGuardBox))line([a.origin,p],'#b2deea',g)}
attackData={id:attackId,origin:a.origin,raw:c.raw,clipped:c.clipped,shadow:c.shadow,shadowOutlines:c.shadowOutlines,rayCount:c.rays.length,reachWorld:a.reachWorld,existingReachWorld:ref.reachWorld,guardShown};
// Physical solids remain visible above the radial overlays; shadow never deletes a pillar.
stage.append(structure,frame,$('door'),$('hinge'));
}
$('phase-meaning').textContent=phase.meaning;
$('branch-warning').textContent='新结构待美术重绘。当前为指定路径的手动编排；没有运行真实门碰撞或战斗。'+(phase.requiresHumanAdvance?' 对白占位，等待人工推进。':'');
$('attack-note').textContent=attackId?(guardShown?'此相位显示固定刀源的柱影及完整容差脚框。候选柱能截断射线；现有游戏仍不会阻刀。':'第一横刀压力域；退阶脚框最近距离226.316world > 170。未验证先前刀尖被门板挡住。'):'本相位无攻击：170域、60对照、柱影与受保护框均已清除。';
$('state').textContent='相位 '+phaseId+' · '+(u*100).toFixed(1)+'%\nP '+player.map(x=>x.toFixed(4)).join(', ')+'\nN '+npc.map(x=>x.toFixed(4)).join(', ')+'\n门角 '+angle.toFixed(2)+'°\n阶段假设 '+phase.durationSeconds+'秒 · 总编排15.75秒\n原图px → world × '+S.toFixed(8)+'\n刀域 '+(attackId||'无');
}else{player=[...comparison.mid];const sign=phaseId==='compare-north-step'?-1:phaseId==='compare-south-step'?1:0;player[1]+=sign*u*D.movementEvidence.steadyStepImage;line([comparison.mid,player],'#ce6247');rect([584,1050,14,comparison.gapImage],{id:'gap-region',fill:'none',stroke:'#f0d79a','stroke-width':2});label([585,1069],comparison.gapImage+'px 缝隙');
$('phase-meaning').textContent='完整旧结构的独立失败对照：仅移动一个44世界单位脚框。没有绑定v2门框、NPC或19段路线。';
$('branch-warning').textContent=variant.id==='original-7px'?'原7px缝小于8.98046875px脚框；居中已同时压柱和墙。':'旧9.5px缝单侧仅0.259765625px余量；0.68033854px稳态一步即撞，从静止实走第二帧也受阻。';$('attack-note').textContent='此分支没有攻击、柱影或新平台安全声明。';$('state').textContent='对照 '+phaseId+' · '+(u*100).toFixed(1)+'%\nP '+player.map(x=>x.toFixed(4)).join(', ')+'\n净宽 '+comparison.gapImage+'px / '+comparison.gapWorld.toFixed(4)+'world\n单侧静态余量 '+comparison.staticHalfMargin+'px\n本次位移 '+(sign*u*D.movementEvidence.steadyStepImage).toFixed(8)+'px';}
const actors=node('g',{id:'actors'});rect(box(player,D.actors.player.halfImage),{id:'player-body',fill:'#29b381','fill-opacity':.35,stroke:'#0c6b4c','stroke-width':2},actors);label([player[0]+D.actors.player.halfImage+1,player[1]],'P');if(npc){rect(box(npc,D.actors.npcReference.halfImage),{id:'npc-body',fill:'#5b95df','fill-opacity':.35,stroke:'#284d96','stroke-width':2},actors);label([npc[0]+D.actors.npcReference.halfImage+1,npc[1]],'N')}
$('selection-title').textContent=variant.label;$('stage-label').textContent=isNew?'候选几何 · 独立绘制 · 非图中既有地面':'失败对照 · 完整旧几何 · 无v2门/人物编排';
window.__GATE_CLEARANCE_REVIEW__={variant:variant.id,phase:phaseId,fraction:u,player,npc,doorAngle:angle,doorPolygon:doorPoints,attack:attackData,guardShown,obstacles:layer.obstacles.map(o=>({id:o.id,bounds:o.bounds})),floors:layer.floors.map(f=>({id:f.id,bounds:f.bounds})),frameIds:isNew?D.fixedDoorFrame.map(f=>f.id):[],phaseCount:$('phase').options.length,productionApproved:false,userReview:'pending',artReview:'pending',scriptedOnly:true,autoPlay:false};
}
for(const v of D.geometryVariants){const c=D.validation.result.comparison.find(c=>c.id===v.id),el=document.createElement('div');el.className='card';el.dataset.variantCard=v.id;const title=document.createElement('strong');title.textContent=v.label;const p=document.createElement('p');p.textContent=c.gapImage+'px / '+c.gapWorld.toFixed(2)+'world';const detail=document.createElement('p');detail.className=v.id==='v2-33px-landing'?'muted':'bad';detail.textContent=v.id==='original-7px'?'44脚框放不下 · 静态失败':v.id==='v1-9_5px'?'单侧余量0.2598px · 一步即撞':'中心一次50闪避包络 · 80突进仍有失败';el.append(title,p,detail);$('comparison-cards').append(el)}
for(const f of [...D.retainedV1Failures.flatMap(e=>e.failures),...D.newFailures]){const li=document.createElement('li');li.textContent=f.id+' · '+f.status+'：'+(f.note||f.reason||(typeof f.remedy==='string'?f.remedy:'保留原失败；完整坐标与字面结果见提案JSON。'));$('failures').append(li)}for(const change of D.artChanges){const li=document.createElement('li');li.textContent=change;$('art-changes').append(li)}
$('variant').addEventListener('change',fillPhases);$('phase').addEventListener('change',()=>{$('fraction').value='0';draw()});$('fraction').addEventListener('input',draw);$('start').addEventListener('click',()=>{$('fraction').value='0';draw()});$('end').addEventListener('click',()=>{$('fraction').value='1000';draw()});fillPhases();
</script></body></html>`;

await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'gate-clearance-review.json'), JSON.stringify(data, null, 2) + '\n');
await writeFile(resolve(out, 'gate-clearance-review.html'), html);
console.log(JSON.stringify({ kind: data.kind, proposalSha256: hash(bytes), outputs: ['gate-clearance-review.html', 'gate-clearance-review.json'], productionApproved: false }));
