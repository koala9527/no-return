import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { applyBellStairStudy } from './lib/bell-stair-study.mjs';
import { compileBellSlot } from './lib/bell-slot-study.mjs';
import { compileBellHeldGeometry, sampleBellHeldGeometry } from './lib/bell-held-geometry.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), dir = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const bindings = [], hash = b => createHash('sha256').update(b).digest('hex');
const read = async path => { const b = await readFile(resolve(root, path)); bindings.push({ path, sha256: hash(b) }); return b; };
const json = async path => JSON.parse(await read(path));
const base = await json('tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json');
const stairs = await json('tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json');
const mechanism = await json('tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json');
const slot = await json('tasks/campaign-refactor/evidence/2026-12-01/bell-slot-v5.json'); compileBellSlot(slot);
assert.equal(hash(await read(base.source.path)), base.source.sha256);
assert.equal(slot.source.sha256, base.source.sha256); assert.equal(mechanism.source.sha256, base.source.sha256);
const heldPlan = await json('tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v4.json');
const heldGeometry=compileBellHeldGeometry(heldPlan,mechanism),heldReference=sampleBellHeldGeometry(heldGeometry,'core',13300);
await read('tools/lib/bell-held-geometry.mjs'); await read('tools/lib/bell-impact-law.mjs');
const proposal = applyBellStairStudy(base, stairs), unit = proposal.units.find(u => u.id === 'bell'), half = unit.layers.find(l => l.id === 'half');
assert.deepEqual(mechanism.baseline.unit, base.units.find(u => u.id === 'bell')); assert.deepEqual(mechanism.baseline.stair, stairs.newLayer);
const npcHalf = 20 / mechanism.motion.worldPerImage;
half.obstacles.push({ id: 'v5-fixed-cheek', kind: 'candidate-receiver', bounds: slot.receiver.outerBounds },
  { id: 'v5-static-npc-reference', kind: 'actor-reference', bounds: [slot.npcAnchor[0] - npcHalf, slot.npcAnchor[1] - npcHalf, 2 * npcHalf, 2 * npcHalf] });
const fixedPlayerBlockers=[{id:'v5-low-plate-solid',kind:'low-plate',bounds:slot.beam.bounds},...heldReference.fixedComponents.filter(c=>c.bounds.min[2]<328&&c.bounds.max[2]>240).map(c=>({id:'v5-'+c.id,kind:'fixed-prop-envelope',bounds:[c.bounds.min[0],c.bounds.min[1],c.bounds.max[0]-c.bounds.min[0],c.bounds.max[1]-c.bounds.min[1]]}))];
half.obstacles.push(...fixedPlayerBlockers);
const data = { heldPlan, fixedPlayerBlockers, kind: 'unapproved-bell-slot-v5-real-input-study', proposal, mechanism, slot, sourceBindings: bindings, exposureScope:'Original assembly + permanent handles + fixed v4 props; conservative continuous envelope, not damage; supports independently block player',
  productionApproved: false, userReview: 'pending', artReview: 'pending', firstTimePlayers: 0 };
const modules = [];
for (const [name, path, deps] of [
  ['overlap','src/gameplay/collision/overlap.ts',{}], ['resolver','src/gameplay/collision/move-resolver.ts',{'./overlap':'overlap'}],
  ['player','src/config/player-config.ts',{}], ['interior','tools/lib/interior-study.mjs',{}],
  ['motionCore','tools/lib/bell-mechanism-study.mjs',{}], ['assemblyCore','tools/lib/bell-assembly-study.mjs',{'./bell-mechanism-study.mjs':'motionCore'}],
  ['impactCore','tools/lib/bell-impact-law.mjs',{}],['heldCore','tools/lib/bell-held-geometry.mjs',{'./bell-mechanism-study.mjs':'motionCore','./bell-assembly-study.mjs':'assemblyCore','./bell-impact-law.mjs':'impactCore'}],
  ['heldExposure','tools/lib/bell-held-exposure.mjs',{'./bell-assembly-study.mjs':'assemblyCore','./bell-held-geometry.mjs':'heldCore'}],
  ['surfaceCore','tools/lib/bell-surface-walk.mjs',{'./interior-study.mjs':'interior'}],
  ['sessionCore','tools/lib/bell-motion-session.mjs',{'./bell-mechanism-study.mjs':'motionCore'}], ['slotCore','tools/lib/bell-slot-study.mjs',{}]
]) {
  const source = (await read(path)).toString(), js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  modules.push(`const ${name}={};(function(exports,require){${js}\n})(${name},id=>{${Object.entries(deps).map(([id,obj])=>`if(id===${JSON.stringify(id)})return ${obj};`).join('')}throw Error('Unexpected import '+id)});`);
}
const image = relative(dir, resolve(root, base.source.path)).replaceAll('\\','/');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>钟楼 · 连续插鞘与留置</title>
<style>body{max-width:1300px;margin:auto;padding:22px;background:#ece5d4;color:#292c27;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}a{color:#315d58}h1{font-size:28px}.warning{color:#903d26;font-weight:650}.controls{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}button{font:inherit;padding:8px 12px;background:#faf5e8;border:1px solid #91856b;color:inherit}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}.grid>*{min-width:0}canvas{display:block;background:#303935;width:100%;height:auto}canvas:focus{outline:3px solid #24735c}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#faf5e8;padding:14px;font:14px/1.6 monospace}img{max-width:650px;width:100%}summary{cursor:pointer}@media(max-width:800px){.grid{grid-template-columns:minmax(0,1fr)}body{padding:14px}}</style>
<p><a href="index.html">十章审阅包</a> · <a href="bell-motion-study.html">保留原三摆试走</a></p><h1>插鞘v5 · 完整44框离开低板角</h1>
<p class="warning">M01候选，未经用户/美术批准。沿用同槌三摆，站位移至低板西南侧，并加入低板/北钟/托板固定阻挡，孔轴与刚性鞘路径保持原值；没有真实手臂动画、锁扣受力、扶柱/敲钟或战果。</p>
<p>点平面区后用方向键/WASD行走，空格启动机关。待整架停到北侧，到白色槽侧点按F：对齐→降低→插入→留置；插入过程中按Esc原路撤回。留置后F试踩仅展示状态约束；P暂停，R重置实验。人物不会自动走到槽旁。</p>
<div class="controls"><button id="play">启动机关</button><button id="interact">F 插鞘/试踩</button><button id="cancel">Esc 撤回</button><button id="pause">P 暂停/继续</button><button id="reset">R 重置</button></div>
<div class="grid"><div><canvas id="stage" width="780" height="830" tabindex="0" aria-label="钟楼坡面行走和插鞘"></canvas><p>绿/琥珀/红框分别表示无告警、组件保守告警和槌球端点接触；白框是槽侧目标。紫框阿阙只是固定40参照，尚无扶柱演出。低板/钟体/托板对本页玩家独立阻挡；NPC脚支持未解决。</p></div><div><canvas id="detail" width="780" height="420" aria-label="横木和卡槽近景"></canvas><p>上图为XY近景，下图为沿孔轴XZ剖面。红棕是木/固定颊板，白线是实际孔道，金色为同一刚性鞘。孔只豁免其内部材料；并未取消横木碰撞。</p><pre id="state"></pre><pre id="limits">行走按200世界单位/秒的坡面弧长及3帧普通加速。玩家在低板外行走，本页禁止穿入低板。NPC的8单位跨板步态仍未实现。插鞘时固定脚点，手/臂动作仍待审。槽和止挡为几何候选，留鞘锁扣是编排约束，不是承载可靠性证明。XZ近景只画槽/木/鞘，不验整个楼板或机构自撞。</pre></div></div>
<details><summary>原图与候选依据</summary><p><a href="../evidence/2026-12-01/bell-slot-v5.json">唯一槽/鞘数据与旧穿板失败</a> · <a href="bell-slot-v5-study.json">全部来源绑定</a></p><img src="${image}" alt="原v14；新槽/颊板未画入"></details>
<script type="application/json" id="data">${JSON.stringify(data).replaceAll('<','\\u003c')}</script><script>${modules.join('\n')}
const data=JSON.parse(document.getElementById('data').textContent),p=slotCore.compileBellSlot(data.slot),mi=structuredClone(data.mechanism.motion);mi.floor.supportPatches=[{layerId:'half',bounds:p.beam.bounds,topHeightWorld:248}];
const heldGeometry=heldCore.compileBellHeldGeometry(data.heldPlan,data.mechanism);
const m=motionCore.compileBellMotion(mi),assembly=assemblyCore.compileBellAssembly(data.mechanism,m),model=interior.buildInteriorModel(data.proposal,{resolveMove:resolver.resolveMove,baseMoveSpeed:player.PLAYER_CONFIG.baseMoveSpeed}),walk=surfaceCore.createBellSurfaceWalk(model,{floor:m.floor,playerConfig:player.PLAYER_CONFIG}),session=sessionCore.createBellMotionSession(walk,m,22,(a,b,e)=>heldExposure.inspectBellHeldCoreExposure(heldGeometry,assembly,a,b,e)),interaction=slotCore.createBellSlotInteraction(p);
const stage=document.getElementById('stage'),ctx=stage.getContext('2d'),detail=document.getElementById('detail'),dx=detail.getContext('2d'),keys=new Set();let last=null,acc=0,frames=0,note='待试走',lastPress=null,latchedCollider=false,history=[];
const fixed=1000/60,unit=model.units.find(u=>u.id==='bell'),asActor=s=>({layerId:s.layerId,position:[s.position.x,s.position.y],halfSizeWorld:22});
function event(id){const s=session.snapshot(),q=interaction.snapshot();history.push({id,clockMs:s.clockMs,position:s.position,layerId:s.layerId,slotMode:q.mode,elapsedMs:q.elapsedMs,lockEvents:q.lockEvents});if(history.length>64)history.shift()}
function reset(){keys.clear();session.reset();interaction.reset();acc=0;last=null;latchedCollider=false;history=[];lastPress=null;note='已重置';draw()}
function play(){keys.clear();if(interaction.snapshot().mode!=='carried'){note='先重置实验；留鞘期间不重启机关';return}interaction.reset();session.startMotion();acc=0;last=null;note='同一机关运行';event('start')}
function pause(){keys.clear();session.setPaused(!session.snapshot().paused);acc=0;last=null;draw()}
function externalFor(s){const parts=heldCore.sampleBellHeldGeometry(heldGeometry,'core',s.clockMs);return [...parts.components,...parts.staticComponents,...parts.handles,...parts.fixedComponents].map(c=>({id:c.id,...c.bounds})).concat([{id:'actual-player',...motionCore.actorVolume(m,asActor(s))},{id:'npc-full40',...motionCore.actorVolume(m,{layerId:'half',position:p.npcAnchor,halfSizeWorld:20})}])}
function interact(){keys.clear();const s=session.snapshot(),q=interaction.snapshot();if(s.paused){note='暂停中';return}if(q.mode==='latched'){lastPress=interaction.press(4);note='试踩：被留槽状态阻止，未触发新一摆';event('press-after-latch');return}
 const path=slotCore.inspectBellSlotSweep(p,0,p.durationMs,externalFor(s));const clear=s.clockMs>=p.readyTimeMs&&!path.conflict;
 const next=interaction.begin({actor:asActor(s),clockMs:s.simulationMs,mechanismTimeMs:s.clockMs,assemblyClear:clear,neutralBeam:true});note=next.reason||'开始连续插鞘';event('interact')}
function cancel(){keys.clear();interaction.cancel();note='未松手，沿同一路径撤回';event('cancel')}
const tracked=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyP','KeyR','KeyF','Escape']);
stage.addEventListener('pointerdown',()=>stage.focus());stage.addEventListener('keydown',e=>{if(!tracked.has(e.code))return;e.preventDefault();const first=!keys.has(e.code)&&!e.repeat;keys.add(e.code);if(!first)return;if(e.code==='Space')play();else if(e.code==='KeyP')pause();else if(e.code==='KeyR')reset();else if(e.code==='KeyF')interact();else if(e.code==='Escape')cancel()});window.addEventListener('keyup',e=>keys.delete(e.code));
const blur=()=>{keys.clear();session.setPaused(true);last=null;acc=0;draw()};stage.addEventListener('blur',blur);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
for(const [id,fn]of [['play',play],['interact',interact],['cancel',cancel],['pause',pause],['reset',reset]]){const b=document.getElementById(id);b.addEventListener('pointerdown',e=>e.preventDefault());b.addEventListener('click',()=>{stage.focus();fn()})}
function tick(){const before=session.snapshot();if(before.paused)return;const old=interaction.snapshot(),locked=['inserting','withdrawing'].includes(old.mode),dir=locked?{x:0,y:0}:{x:Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),y:Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'))};session.advance(dir,fixed);const s=session.snapshot();
 const q=interaction.advance(fixed,{clockMs:s.simulationMs,assemblyClear:s.clockMs>=p.readyTimeMs,neutralBeam:true});if(q.mode!==old.mode)event(q.mode);
 if(q.mode==='latched'&&!latchedCollider){const b=q.pose.bounds;walk.setExtraObstacles('half',[{id:'retained-rigid-sheath',bounds:[b.min[0],b.min[1],b.max[0]-b.min[0],b.max[1]-b.min[1]]}]);latchedCollider=true;note='已留槽：鞘仍在场并阻挡人物'} }
function draw(){const s=session.snapshot(),q=interaction.snapshot(),layer=unit.layers.find(l=>l.id===s.layerId),S=m.worldPerImage,zoom=3.2,ox=24-850*zoom,oy=24-496*zoom;ctx.fillStyle='#303935';ctx.fillRect(0,0,780,830);const rect=(b,c,line)=>{ctx.fillStyle=c;ctx.fillRect(ox+b[0]*zoom,oy+b[1]*zoom,b[2]*zoom,b[3]*zoom);if(line){ctx.strokeStyle=line;ctx.strokeRect(ox+b[0]*zoom,oy+b[1]*zoom,b[2]*zoom,b[3]*zoom)}};
 for(const f of layer.floors)rect(f.bounds,'#d6dfc4');for(const o of layer.obstacles)rect(o.bounds,o.id==='v5-static-npc-reference'?'#8d719b':'#76584b');for(const o of unit.layers.find(l=>l.id==='half').obstacles){if(s.layerId!=='half'){ctx.strokeStyle='#aaa8';ctx.setLineDash([4,5]);ctx.strokeRect(ox+o.bounds[0]*zoom,oy+o.bounds[1]*zoom,o.bounds[2]*zoom,o.bounds[3]*zoom);ctx.setLineDash([])}}
 rect(p.beam.bounds,'#9b875d','#ccbd94');const nh=20/S;rect([p.npcAnchor[0]-nh,p.npcAnchor[1]-nh,2*nh,2*nh],'#8d719baa','#e6c3fb');rect([p.playerAnchor[0]-p.anchorToleranceImage,p.playerAnchor[1]-p.anchorToleranceImage,2*p.anchorToleranceImage,2*p.anchorToleranceImage],'#fff4','#fff');const parts=heldCore.sampleBellHeldGeometry(heldGeometry,'core',s.clockMs);for(const c of [...parts.components,...parts.handles]){const b=c.bounds;rect([b.min[0],b.min[1],b.max[0]-b.min[0],b.max[1]-b.min[1]],'#d6ad5710','#d6ad5770')}
 const head=s.mechanism.head;ctx.fillStyle='#e2b65f';ctx.beginPath();ctx.arc(ox+head.x*zoom,oy+head.y*zoom,m.headRadiusWorld/S*zoom,0,Math.PI*2);ctx.fill();const h=22/S;rect([s.position.x-h,s.position.y-h,2*h,2*h],s.exactContact?'#cf634b99':s.lastAssemblyExposure?.possibleExposure?'#f3ad3d99':'#27876155','#b6ead4');
 if(q.mode!=='carried'){const b=q.pose.bounds;rect([b.min[0],b.min[1],b.max[0]-b.min[0],b.max[1]-b.min[1]],'#ffd980','#fff0bd')}
 ctx.fillStyle='#f3eddb';ctx.font='17px sans-serif';ctx.fillText(s.layerId+' · '+q.mode,18,21);
 dx.fillStyle='#303935';dx.fillRect(0,0,780,420);const X=x=>40+(x-952)*24,Y=y=>30+(y-580)*10,Z=z=>385-(z-238)*7;
 const box=(b,z,c)=>{dx.fillStyle=c;dx.fillRect(X(b[0]),Y(b[1]),b[2]*24,b[3]*10);dx.fillRect(X(b[0]),Z(z[1]),b[2]*24,(z[1]-z[0])*7)};
 box(p.beam.bounds,[244,248],'#896945');box(p.receiver.outerBounds,p.receiver.zWorld,'#bd8355');dx.strokeStyle='#ece1c7';dx.lineWidth=3;dx.beginPath();dx.moveTo(X(p.bore.xRange[0]),Z(246));dx.lineTo(X(p.bore.xRange[1]),Z(246));dx.stroke();
 dx.strokeStyle=q.mode==='carried'?'#b5a78d':'#ffd980';dx.lineWidth=4;for(const project of [v=>[X(v[0]),Y(v[1])],v=>[X(v[0]),Z(v[2])]]){const a=project(q.pose.grip),b=project(q.pose.tip);dx.beginPath();dx.moveTo(...a);dx.lineTo(...b);dx.stroke()};dx.fillStyle='#eee7d6';dx.font='15px sans-serif';dx.fillText('XY / 鞘中心线44world，圆端半径1',20,20);dx.fillText('XZ / deck240，木底244，木顶248，孔心246',20,235);
 document.getElementById('state').textContent=note+'\\n脚点 '+s.position.x.toFixed(3)+', '+s.position.y.toFixed(3)+' / '+s.layerId+'\\n机关 '+s.clockMs.toFixed(1)+'ms / '+s.mechanism.intervalId+'\\n插鞘 '+q.mode+' '+q.elapsedMs.toFixed(1)+'ms / 锁定次数 '+q.lockEvents+'\\n握点 '+q.pose.grip.map(n=>n.toFixed(3)).join(', ')+'\\n真实坡面行程 '+s.surfaceWalk.totalDistanceWorld.toFixed(2)+' world / 玩家低板外；NPC跨板未解\\n留鞘碰撞 '+latchedCollider+' / 最近试踩 '+JSON.stringify(lastPress)+'\\n人物—机构告警步 '+s.assemblyExposureSteps+'\\n暂停 '+s.paused;}
function frame(now){if(last!==null){acc+=Math.min(250,Math.max(0,now-last));while(acc+1e-9>=fixed){acc-=fixed;tick()}}last=now;frames++;draw();requestAnimationFrame(frame)}
Object.defineProperty(window,'__BELL_SLOT_STUDY__',{get:()=>({...session.snapshot(),slot:interaction.snapshot(),history:structuredClone(history),lastPress:structuredClone(lastPress),latchedCollider,ready:true,frames,keys:[...keys],heldExposureConfigured:true,playerAnchor:p.playerAnchor,anchorToleranceImage:p.anchorToleranceImage,fixedPlayerBlockerIds:data.fixedPlayerBlockers.map(b=>b.id),playerLowPlateOverlap:(s=>{const h=22/m.worldPerImage,b=p.beam.bounds;return s.layerId==='half'&&s.position.x+h>b[0]&&s.position.x-h<b[0]+b[2]&&s.position.y+h>b[1]&&s.position.y-h<b[1]+b[3]})(session.snapshot()),sourceSha:data.slot.source.sha256,worldPerImage:m.worldPerImage,productionApproved:false})});draw();requestAnimationFrame(frame);
</script></html>`;
await mkdir(dir,{recursive:true});await writeFile(resolve(dir,'bell-slot-v5-study.html'),html);await writeFile(resolve(dir,'bell-slot-v5-study.json'),JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({output:relative(root,dir),sourceBindings:bindings.length,variant:'v5',productionApproved:false}));
