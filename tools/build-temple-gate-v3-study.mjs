import fs from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { buildInteriorModel } from './lib/interior-study.mjs';
import { createChapterRouteStudy } from './lib/chapter-route-v2-study.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const sourceBindings = [], sha = b => createHash('sha256').update(b).digest('hex');
const read = async path => { const bytes = await fs.readFile(resolve(root, path)); sourceBindings.push({ path, sha256: sha(bytes) }); return bytes; };
const load = async path => JSON.parse(await read(path));
const plan = await load('tasks/campaign-refactor/evidence/2026-12-01/temple-gate-v3.json');
for (const binding of plan.sourceBindings) assert.equal(sha(await read(binding.path)), binding.sha256, binding.path);
const topology = await load('tasks/campaign-refactor/evidence/2026-12-01/temple-gate-v3-topology.json');
assert.equal(topology.newClosed.targets.temple, false);
assert.equal(topology.newOpen.targets.temple, true);
await read('tools/build-temple-gate-v3-study.mjs');
const proposal = plan.proposal;
assert.ok(proposal, 'Route author must supply one merged proposal with chapter ground/stair/half');
const mechanism = await load('tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json');
assert.equal(proposal.source.sha256, sha(await read(proposal.source.path)));
const spritePath = 'public/art/actors/player/sheet-transparent.png';
await read(spritePath);
const definitions = [
  ['overlap', 'src/gameplay/collision/overlap.ts', {}],
  ['resolver', 'src/gameplay/collision/move-resolver.ts', { './overlap': 'overlap' }],
  ['player', 'src/config/player-config.ts', {}],
  ['interior', 'tools/lib/interior-study.mjs', {}],
  ['surface', 'tools/lib/bell-surface-walk.mjs', { './interior-study.mjs': 'interior' }],
  ['route', 'tools/lib/chapter-route-v2-study.mjs', { './bell-surface-walk.mjs': 'surface' }],
];
const compiled = {}, snippets = [];
for (const [name, path, deps] of definitions) {
  const source = (await read(path)).toString();
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  compiled[name] = {};
  const requireModule = id => { if (!(id in deps)) throw Error('Unexpected import: ' + id); return compiled[deps[id]]; };
  new Function('exports', 'require', js)(compiled[name], requireModule);
  snippets.push(`const ${name}={};(function(exports,require){${js}\n})(${name},id=>{${Object.entries(deps).map(([id, target]) => `if(id===${JSON.stringify(id)})return ${target};`).join('')}throw Error('Unexpected import '+id)});`);
}
const model = buildInteriorModel(proposal, { resolveMove: compiled.resolver.resolveMove, baseMoveSpeed: compiled.player.PLAYER_CONFIG.baseMoveSpeed });
const candidate = createChapterRouteStudy(model, { floor: mechanism.motion.floor, playerConfig: compiled.player.PLAYER_CONFIG, plan });
assert.equal(candidate.snapshot().legal, true);
const data = { topology, kind: 'temple-side-gate-v3-candidate', plan, proposal, floor: mechanism.motion.floor, sourceBindings,
  sessionRevision: 'Frozen v2 session; explicit new central barrier closes bypass, same side gate; no key award',
  productionApproved: false, userReview: 'pending', artReview: 'pending', firstTimePlayers: 0 };
const urlFor = path => relative(out, resolve(root, path)).replaceAll('\\', '/');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>血夜 · 正殿侧门与中央封口 v3</title>
<style>*{box-sizing:border-box}body{margin:0;background:#e8e2d3;color:#292e28;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}main{max-width:1460px;padding:20px;margin:auto}a{color:#34635c}h1{font-size:27px;margin:.4em 0}.notice{border-left:4px solid #a26735;padding:8px 14px;background:#f7f1df}.controls{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0}button{font:inherit;padding:7px 12px;border:1px solid #9a9078;background:#faf6e9;color:inherit;border-radius:4px}.layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:16px}canvas{display:block;max-width:100%;height:auto}#stage{width:100%;background:#e3ddcc;outline:none;border:1px solid #978a70}#stage:focus{outline:2px solid #4d7b67}#minimap{width:256px;border:1px solid #a99b81}#state{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 monospace;background:#f6f0e0;padding:10px}li{margin:5px 0}.done{color:#27694e}.pads{display:flex;gap:8px;margin-top:10px;justify-content:center}.pads button{touch-action:none;min-width:52px;min-height:48px}details{margin-top:16px}@media(max-width:850px){.layout{grid-template-columns:minmax(0,1fr)}aside{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}#minimap{width:100%}main{padding:12px}.controls button{font-size:14px}h1{font-size:23px}#state{font-size:11px}}</style>
<main><a href="index.html">十章审阅包</a><h1>血夜 · 正殿唯一侧门候选 v3</h1>
<p class="notice">M01空间候选，用户／美术待审。原图、独立地面和碰撞候选叠合显示；新增支路、侧门与中央封栅需要后续美术落实。中央封栅是新设计，正文未明确这处结构，仍待审阅。这里检查连续行走，不发放Boss战果、剧情钥匙或存档。</p>
<p>点击画面，用方向键／WASD行走。F在侧门操作点切换实验门，P暂停，R回起点；按钮可切换全图和结构边界。房间之间持续行走，钟楼通过原连续坡面上下。</p>
<div class="controls"><button id="pause">P 暂停／继续</button><button id="gate">F 实验侧门</button><button id="overview">全图／跟随</button><button id="geometry">结构边界</button><button id="reset">R 重置</button></div>
<div class="layout"><section><canvas id="stage" width="1100" height="820" tabindex="0" aria-label="血夜连续路线试走"></canvas><div class="pads"><button data-code="ArrowLeft">←</button><button data-code="ArrowUp">↑</button><button data-code="ArrowDown">↓</button><button data-code="ArrowRight">→</button></div></section><aside><div><canvas id="minimap" width="256" height="256"></canvas><ol id="places"></ol></div><pre id="state"></pre></aside></div>
<details><summary>候选范围和依据</summary><p>人物采用现有二维方向素材作可读性参照，完整44世界单位移动框保持。地面与障碍不读图像亮暗或遮罩；钟楼高度仍是候选。此页不包含四Boss、完整钟楼演出、生产遮挡或最终美术。实验侧门开关仅验证通路改变；不等于取得正文铜钥。</p><p><a href="../evidence/2026-12-01/temple-gate-v3.json">外部路线与修改依据</a> · <a href="temple-gate-v3-study.json">运行来源清单</a></p><ul id="limits"></ul></details></main>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script><script>${snippets.join('\n')}
const data=JSON.parse(document.getElementById('data').textContent),model=interior.buildInteriorModel(data.proposal,{resolveMove:resolver.resolveMove,baseMoveSpeed:player.PLAYER_CONFIG.baseMoveSpeed}),session=route.createChapterRouteStudy(model,{floor:data.floor,playerConfig:player.PLAYER_CONFIG,plan:data.plan});
const canvas=document.getElementById('stage'),ctx=canvas.getContext('2d'),mini=document.getElementById('minimap'),mx=mini.getContext('2d'),keys=new Set(),unit=model.units[0],map=new Image(),sprite=new Image();map.src=${JSON.stringify(urlFor(proposal.source.path))};sprite.src=${JSON.stringify(urlFor(spritePath))};
let overview=false,geometry=true,last=null,acc=0,frames=0,facing=0,note='从南阶出发',ready=false;const fixed=1000/60;
const pointerKeys=new Map(),inputLog=[];let inputSequence=0,inputDropped=0;
function recordInput(e,kind,extra={}){const s=session.snapshot();inputLog.push({sequence:++inputSequence,kind,type:e.type,code:e.code??null,pointerId:e.pointerId??null,pointerType:e.pointerType??null,isTrusted:e.isTrusted,repeat:e.repeat??false,timeMs:s.timeMs,layerId:s.layerId,position:s.position,...extra});if(inputLog.length>20000){inputLog.shift();inputDropped++}}
function clearInput(){keys.clear();pointerKeys.clear()}
for(const l of data.plan.landmarks){const li=document.createElement('li');li.id='place-'+l.id;li.textContent=l.label??l.id;document.getElementById('places').append(li)}
for(const l of data.plan.limits??[]){const li=document.createElement('li');li.textContent=l;document.getElementById('limits').append(li)}
function reset(){clearInput();session.reset();last=null;acc=0;note='已回到南阶起点';draw()}
function pause(){clearInput();session.setPaused(!session.snapshot().paused);last=null;acc=0;draw()}
function gate(){clearInput();const r=session.interactGate();note=r.changed?(r.gateOpen?'实验侧门已开':'实验侧门已关'):'侧门未改变：'+({'too-far':'请走近同层侧门操作点','paused':'当前已暂停','Extra obstacle overlaps current full foot':'人物仍在门内，无法关闭'}[r.reason]??r.reason);draw()}
const tracked=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyF','KeyP','KeyR']);
canvas.addEventListener('pointerdown',e=>{recordInput(e,'focus');canvas.focus()});canvas.addEventListener('keydown',e=>{if(!tracked.has(e.code))return;e.preventDefault();recordInput(e,'keyboard');if(!e.repeat&&!keys.has(e.code)){if(e.code==='KeyF')gate();if(e.code==='KeyP')pause();if(e.code==='KeyR')reset()}keys.add(e.code)});window.addEventListener('keyup',e=>{if(tracked.has(e.code))recordInput(e,'keyboard');keys.delete(e.code)});
const blur=e=>{recordInput(e,'pause-on-focus-loss');clearInput();session.setPaused(true);last=null;acc=0;draw()};canvas.addEventListener('blur',blur);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',e=>{if(document.hidden)blur(e)});
for(const [id,fn]of [['pause',pause],['gate',gate],['reset',reset],['overview',()=>{overview=!overview;draw()}],['geometry',()=>{geometry=!geometry;draw()}]]){const b=document.getElementById(id);b.addEventListener('pointerdown',e=>e.preventDefault());b.addEventListener('click',e=>{recordInput(e,'control',{control:id});canvas.focus();fn()})}
for(const b of document.querySelectorAll('[data-code]')){b.addEventListener('pointerdown',e=>{e.preventDefault();recordInput(e,'direction-pad',{direction:b.dataset.code});canvas.focus();b.setPointerCapture(e.pointerId);pointerKeys.set(e.pointerId,b.dataset.code)});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{recordInput(e,'direction-pad',{direction:b.dataset.code});pointerKeys.delete(e.pointerId)})}
function paint(c,width,height,s,full){const z=full?Math.min(width/model.width,height/model.height):2.8;const ox=full?(width-model.width*z)/2:width/2-s.position.x*z,oy=full?(height-model.height*z)/2:height/2-s.position.y*z;
 c.fillStyle='#dcd4bf';c.fillRect(0,0,width,height);c.save();c.translate(ox,oy);c.scale(z,z);if(map.complete&&map.naturalWidth)c.drawImage(map,0,0,model.width,model.height);
 const layer=unit.layers.find(l=>l.id===s.layerId);if(geometry){c.lineWidth=1/z;for(const f of layer.floors){c.strokeStyle=f.id.startsWith('exterior')?'#2a8268':'#59725c';c.fillStyle='#b5dcc71b';c.fillRect(...f.bounds);c.strokeRect(...f.bounds)}for(const o of layer.obstacles){c.fillStyle='#7a302e3b';c.fillRect(...o.bounds);c.strokeStyle='#863e34';c.strokeRect(...o.bounds)}}
 const g=data.plan.dynamicGate;if(g&&(g.layerId??'ground')===s.layerId){c.fillStyle=s.gateOpen?'#4a977a44':'#a54434aa';c.fillRect(...g.bounds);c.strokeStyle='#f9ebc4';c.lineWidth=2/z;c.strokeRect(...g.bounds);c.fillStyle='#fff5ce';c.beginPath();c.arc(...g.unlockPoint,3,0,Math.PI*2);c.fill()}
 for(const l of data.plan.landmarks.filter(l=>(l.layerId??'ground')===s.layerId)){c.fillStyle=s.visits.includes(l.id)?'#2e7e59':'#ae5a28';c.beginPath();c.arc(...l.position,full?4:2.8,0,Math.PI*2);c.fill()}
 const p=s.position,h=model.half;c.fillStyle='#e3ebd899';c.fillRect(p.x-h,p.y-h,2*h,2*h);c.strokeStyle='#174c3b';c.lineWidth=1.7/z;c.strokeRect(p.x-h,p.y-h,2*h,2*h);
 if(!full&&sprite.complete&&sprite.naturalWidth){const frame=s.surfaceWalk.lastDistanceWorld>0?Math.floor(s.timeMs/120)%4:0,k=1.16/model.scale;c.drawImage(sprite,frame*128,facing*128,128,128,p.x-64*k,p.y-114*k,128*k,128*k)}else{c.fillStyle='#cb302c';c.beginPath();c.arc(p.x,p.y,full?5:2,0,Math.PI*2);c.fill()}
 c.restore();if(!full){c.fillStyle='#faf3dfec';c.fillRect(12,12,280,35);c.fillStyle='#333c31';c.font='16px sans-serif';c.fillText(s.layerId+' · '+(s.paused?'已暂停':'连续行走候选'),24,36)}return{scale:z,offsetX:ox,offsetY:oy}}
let camera=null;function draw(){const s=session.snapshot();camera=paint(ctx,1100,820,s,overview);paint(mx,256,256,s,true);for(const l of data.plan.landmarks)document.getElementById('place-'+l.id).className=s.visits.includes(l.id)?'done':'';
 document.getElementById('state').textContent='上次操作：'+note+'\\n脚点 '+s.position.x.toFixed(2)+', '+s.position.y.toFixed(2)+' / '+s.layerId+'\\n高度 '+s.surfaceWalk.centerHeightWorld.toFixed(2)+' world\\n行走 '+s.surfaceWalk.totalDistanceWorld.toFixed(1)+' world\\n全框合法 '+s.legal+'\\n已到 '+s.visits.length+'/'+data.plan.landmarks.length+'\\n侧门 '+(s.gateOpen?'开':'关')+'（实验）\\n当前支持为候选；未写战果／存档\\n用户／美术待审 · 首次玩家0/5';}
const pressed=code=>keys.has(code)||[...pointerKeys.values()].includes(code);
function frame(now){ready=map.complete&&map.naturalWidth>0&&sprite.complete&&sprite.naturalWidth>0;if(last!==null&&ready){acc+=Math.min(250,Math.max(0,now-last));while(acc+1e-9>=fixed){acc-=fixed;const dx=Number(pressed('ArrowRight')||pressed('KeyD'))-Number(pressed('ArrowLeft')||pressed('KeyA')),dy=Number(pressed('ArrowDown')||pressed('KeyS'))-Number(pressed('ArrowUp')||pressed('KeyW'));if(dx)facing=dx>0?2:1;else if(dy)facing=dy>0?0:3;session.move({x:dx,y:dy},fixed)}}last=now;frames++;draw();requestAnimationFrame(frame)}
Object.defineProperty(window,'__CHAPTER_ROUTE_INPUTS__',{get:()=>({entries:structuredClone(inputLog),dropped:inputDropped})});
Object.defineProperty(window,'__CHAPTER_ROUTE_STUDY__',{get:()=>({...session.snapshot(),ready,frames,overview,geometry,camera:structuredClone(camera),sourceSha:data.proposal.source.sha256,worldPerImage:model.scale,bodyHalfWorld:model.half*model.scale,landmarks:structuredClone(data.plan.landmarks),dynamicGate:structuredClone(data.plan.dynamicGate),imageLoaded:map.naturalWidth,spriteLoaded:sprite.naturalWidth,inputCount:inputSequence,inputDropped,pointerCount:pointerKeys.size,pressedCodes:[...new Set([...keys,...pointerKeys.values()])],renderedGateId:data.plan.dynamicGate&&(data.plan.dynamicGate.layerId??'ground')===session.snapshot().layerId?data.plan.dynamicGate.id:null,renderedLandmarkIds:data.plan.landmarks.filter(l=>(l.layerId??'ground')===session.snapshot().layerId).map(l=>l.id)})});draw();requestAnimationFrame(frame);
</script></html>`;
await fs.mkdir(out, { recursive: true });
await fs.writeFile(resolve(out, 'temple-gate-v3-study.html'), html);
await fs.writeFile(resolve(out, 'temple-gate-v3-study.json'), JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({ output: relative(root, out), kind: data.kind, sourceBindings: sourceBindings.length, initial: candidate.snapshot().position, productionApproved: false }));
