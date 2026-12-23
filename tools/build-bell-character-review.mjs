import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),base='tasks/campaign-refactor/evidence/2026-12-01/',dest='tasks/campaign-refactor/review-2026-11-28/';
const bindings=[],read=p=>{const b=fs.readFileSync(resolve(root,p));bindings.push({path:p,sha256:createHash('sha256').update(b).digest('hex')});return b;};
const slot=JSON.parse(read(base+'bell-slot-v5.json')),support=JSON.parse(read(base+'bell-support-v5-proposal.json'));
for(const p of ['bell-character-source-audit.json','bell-character-source-audit.md','bell-support-v5-final-verification.json','bell-support-v5-review.md','bell-grip-contact-v5-review.md','bell-grip-contact-v5-run-01.stdout.json'])read(base+p);
const sprite='public/art/actors/player/sheet-transparent.png';read(sprite);const S=slot.worldPerImage;
const rect=(b,color,stroke='',extra='')=>`<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="${color}" stroke="${stroke||color}" stroke-width="0.12" ${extra}/>`;
const full=(p,h)=>[p[0]-h/S,p[1]-h/S,2*h/S,2*h/S];
const anchorDiagram=`<svg viewBox="945 580 40 27" role="img" aria-label="原玩家压板角与新44框全容差锚域对照">${rect([945,580,40,27],'#d6dfc4')}${rect(slot.beam.bounds,'#b29b6a')}${rect(slot.receiver.outerBounds,'#7c4d35')}${rect(full([963,596],22),'#a8372855','#9a392b')}${rect([slot.playerAnchor[0]-22/S-.5,slot.playerAnchor[1]-22/S-.5,44/S+1,44/S+1],'#267b6755','#267b67')}
<path d="M959.01953125 590.5H968" stroke="#714b21" stroke-width="${2/S}"/><path d="M949 596.5H959.5" stroke="#226d59" stroke-width="0.2" stroke-dasharray=".5 .3"/>
<circle cx="959.5" cy="596.5" r=".25" fill="#183e36"/><text x="947" y="605" font-size="1">绿：新44全容差域　红：旧963,596　棕：板/颊板/鞘</text></svg>`;
const stance=support.npc.sendStance,L=stance.leftFootImageWorldZ,R=stance.rightFootImageWorldZ,f=support.npc.foot;
const foot=p=>[p[0]-f.widthWorld/(2*S),p[1]-f.lengthWorld/(2*S),f.widthWorld/S,f.lengthWorld/S];
const left=foot(L),right=foot(R),points=[[left[0],left[1]],[left[0]+left[2],left[1]],[right[0]+right[2],right[1]],[right[0]+right[2],right[1]+right[3]],[right[0],right[1]+right[3]],[left[0],left[1]+left[3]]];
// Convex hull from all8 actual sole corners; never average sole centers.
const corners=[left,right].flatMap(b=>[[b[0],b[1]],[b[0]+b[2],b[1]],[b[0],b[1]+b[3]],[b[0]+b[2],b[1]+b[3]]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const chain=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out;};
const hull=[...chain(corners).slice(0,-1),...chain([...corners].reverse()).slice(0,-1)];
const supportDiagram=`<svg viewBox="965 579 16 17" role="img" aria-label="两足掌凸包与送钟根投影，未测量负重">${rect([965,579,16,17],'#d6dfc4')}${rect(slot.beam.bounds,'#b29b6a')}
<polygon points="${hull.map(p=>p.join(',')).join(' ')}" fill="#387b6240" stroke="#31654f" stroke-width=".09"/>
${rect(left,'#e7ead6','#465e53')}${rect(right,'#e7ead6','#465e53')}${rect(full([975,584.4],20),'none','#8b6096','stroke-dasharray=".3 .2"')}
<path d="M975 588V584.4" stroke="#9a392b" stroke-width=".13"/><circle cx="975" cy="588" r=".15" fill="#9a392b"/><circle cx="975" cy="584.4" r=".15" fill="#9a392b"/>
<text x="965.5" y="595" font-size=".5">虚框40预留；白为8×12足掌；红为根投影</text></svg>`;
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>钟楼人物与支撑审阅</title><style>body{max-width:1250px;margin:auto;padding:28px;background:#e7dfcc;color:#292e29;font:17px/1.7 system-ui,"Microsoft YaHei",sans-serif}a{color:#315d58}h1{font-size:32px}.status{padding:14px 18px;background:#fff4db;border-left:4px solid #a56526}.grid{display:grid;grid-template-columns:1fr 1fr;gap:28px}svg{width:100%;height:320px;background:#d6dfc4}figure{margin:0}table{border-collapse:collapse;width:100%}th,td{padding:9px 12px;border-bottom:1px solid #b9ad94;text-align:left}code{overflow-wrap:anywhere}.sprite{width:256px;image-rendering:pixelated;background:#c8c5b9}section{margin:32px 0}@media(max-width:800px){.grid{grid-template-columns:1fr}body{padding:18px}}</style>
<a href="index.html">← 十章审阅</a><h1>同一个阿阙，不能中途换骨架</h1><p class="status">M01设计审阅材料。图中的足掌、骨长和高度是新设计候选，不是人体测量或已批准美术。当前没有完整救险动画；用户/美术待审，真实首次玩家0/5。</p>
<section class="grid"><div><h2>可复用的真实源码与素材</h2><img class="sprite" src="../../../${sprite}" alt="实际512方向帧原图，未改像素"><p>现有运行时：每帧128、脚点(64,114)、显示倍率1.16。可见轮廓高99源像素，即114.84二维显示单位。它包含衣物与发髻，不能换算为三维身高或骨长；当前阿阙也没有独立骨架资产。</p></div><div><h2>保持分开的尺寸含义</h2><table><tr><th>数据</th><th>含义</th></tr><tr><td>玩家44 / NPC40</td><td>真实源码的平面移动框</td></tr><tr><td>人体高88</td><td>旧研究中的三维体积假设</td></tr><tr><td>扶柱17+15</td><td>旧有限臂骨候选</td></tr><tr><td>抱槌24+24</td><td>另一套候选；不能直接切换</td></tr><tr><td>足掌8×12×3，腿24+24</td><td>本轮新支撑候选，非实测</td></tr></table><p>肩、肘、腕、手掌形状及极向也不同。后续动作必须从同一角色profile读取，统一尺度、支撑高度与接触面。</p><a href="../evidence/2026-12-01/bell-character-source-audit.md">查看实际源码与逐帧alpha审计</a></div></section>
<section class="grid"><div><h2>已修正：玩家不再压低板角</h2>${anchorDiagram}<p>新锚(959.5,596.5)，容差±0.5px。完整44域距低板7.397world、颊板1.518world、留鞘3.947world。孔轴与刚性鞘路径未动；真实插鞘页使用独立碰撞。</p><a href="bell-slot-v5-study.html">打开新站位试走</a></div><div><h2>候选：双足支持与送钟</h2>${supportDiagram}<p>按完整足掌8角点计算凸包，根投影的最小余量仅0.786world。它只在“根即重心投影”的假设下成立，没有计入槌的负重、动态平衡或膝部碰撞。</p><a href="../evidence/2026-12-01/bell-support-v5-review.md">查看13项有限检查与旧计算错误</a></div></section>
<section><h2>时序与正文仍有两处冲突</h2><table><tr><th>当前方案</th><th>还需改变什么</th></tr><tr><td>逐脚上/下板各7.6秒</td><td>不能塞入原1.2秒返程；真实人物动画和停泊等待尚未接线。</td></tr><tr><td>撤手→升架→换位→下降→首摆</td><td>正文要求从怀里直接荡出扫梯。旧机构不能仅拼上“怀抱”标签。</td></tr></table></section>
<section><h2>已缩小：同柄接触范围</h2><p>六组原未决手腕接触已用完整实体交集证明：最坏交集距握点&lt;4.645world，均在半径6命名区内；近端前臂全程分离&gt;0.8557world。覆盖接近、握持及撤离，不需要整条前臂碰撞豁免。只适用于冻结双24几何，不能自动迁移到新骨架。</p><a href="../evidence/2026-12-01/bell-grip-contact-v5-review.md">查看连续包含证明</a></section>
<footer>资料为审阅候选，未改变生产地图、图像或旧记录。<a href="bell-character-support-review.json">来源哈希与范围</a></footer></html>`;
fs.writeFileSync(resolve(root,dest+'bell-character-support-review.html'),html);fs.writeFileSync(resolve(root,dest+'bell-character-support-review.json'),JSON.stringify({kind:'static-source-and-support-review',sourceBindings:bindings,productionApproved:false,userReview:'pending',artReview:'pending',firstTimePlayers:0,actualFootHullImage:hull,limits:['Static diagrams only; no gait, physics or approval.','Historical17/15 and24/24 rig dimensions remain separate; no automatic new rig selection.']},null,2)+'\n');
console.log(JSON.stringify({sourceBindings:bindings.length,productionApproved:false}));
