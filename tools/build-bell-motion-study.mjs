import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { applyBellStairStudy } from './lib/bell-stair-study.mjs';
import { compileBellMotion } from './lib/bell-mechanism-study.mjs';
import { compileBellAssembly } from './lib/bell-assembly-study.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const sourceBindings = [], hash = b => createHash('sha256').update(b).digest('hex');
const bound = async path => { const b = await readFile(resolve(root, path)); sourceBindings.push({ path, sha256: hash(b) }); return b; };
const base = JSON.parse(await bound('tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json'));
const stairs = JSON.parse(await bound('tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json'));
const plan = JSON.parse(await bound('tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json'));
assert.equal(plan.productionApproved, false); assert.equal(plan.userReview, 'pending'); assert.equal(plan.artReview, 'pending');
assert.equal(plan.source.sha256, base.source.sha256);
assert.equal(hash(await bound(base.source.path)), base.source.sha256);
// Explicitly map the new low support; never inherit another contact proposal.
const motionInput = structuredClone(plan.motion);
motionInput.floor.supportPatches = [{ layerId: 'half', bounds: plan.mechanism.footBeam.bounds,
  topHeightWorld: plan.mechanism.footBeam.topHeightWorld }];
const motion = compileBellMotion(motionInput);
const assembly = compileBellAssembly(plan, motion);
assert.equal(motion.worldPerImage, base.worldWidthHypothesis / base.source.width);
const proposal = applyBellStairStudy(base, stairs);
await bound('tools/lib/bell-stair-study.mjs');
const modules = [];
for (const [name, path, deps] of [
  ['overlap', 'src/gameplay/collision/overlap.ts', {}],
  ['resolver', 'src/gameplay/collision/move-resolver.ts', { './overlap': 'overlap' }],
  ['player', 'src/config/player-config.ts', {}],
  ['interior', 'tools/lib/interior-study.mjs', {}],
  ['motionCore', 'tools/lib/bell-mechanism-study.mjs', {}],
  ['assemblyCore', 'tools/lib/bell-assembly-study.mjs', { './bell-mechanism-study.mjs': 'motionCore' }],
  ['sessionCore', 'tools/lib/bell-motion-session.mjs', { './bell-mechanism-study.mjs': 'motionCore' }],
]) {
  const source = (await bound(path)).toString();
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const dependencies = Object.entries(deps).map(([key, value]) => `if(id===${JSON.stringify(key)})return ${value};`).join('');
  modules.push(`const ${name}={};(function(exports,require){${code}\n})(${name},id=>{${dependencies}throw new Error('Unexpected module '+id)});`);
}
const data = { kind: 'single-clock-kinematic-pendulum-walking-candidate', plan, proposal, motion, sourceBindings, assemblyLimits: assembly.limits,
  productionApproved: false, userReview: 'pending', artReview: 'pending' };
const imageUrl = relative(out, resolve(root, base.source.path)).replaceAll('\\', '/');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>钟楼 · 同一槌连续运动</title>
<style>:root{font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif;color:#292c27;background:#ece5d4}body{max-width:1480px;margin:auto;padding:22px}a{color:#315d58}h1{font-size:29px;margin:8px 0}.warning{color:#8c3c26;font-weight:650}.controls{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:14px 0}button{font:inherit;padding:8px 13px;background:#faf5e8;border:1px solid #978c74;color:inherit}canvas{width:100%;height:auto;display:block;background:#303935}canvas:focus{outline:3px solid #24735c}.grid{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:18px}.grid>*{min-width:0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#faf5e8;padding:14px}details{margin:18px 0}img{display:block;max-width:700px;width:100%;height:auto}li{margin:7px 0}.legend{font-size:14px}@media(max-width:800px){body{padding:14px}.grid{grid-template-columns:minmax(0,1fr)}}
</style><p><a href="index.html">十章审阅包</a> · <a href="bell-stair-study.html">原连续短梯</a></p><h1>同一个槌，连续走完三摆</h1>
<p class="warning">未批准的运动学空间试验。角度、悬点滑动和高度按给定曲线驱动，没有动力学、骨骼、真实槌影、伤害或战果。6144世界、层高、绳长与竖向人物体均待审。</p>
<p>点击平面区，用方向键或WASD走上短梯。空格重放机关，P暂停/继续，R回起点。机关时间独立于楼层；跨接缝不会重置或取消危险。重放是实验控制，不能视为Boss触发或重试验收。</p>
<div class="controls"><button id="play">重放机关 · 保留人物位置</button><button id="pause">暂停/继续</button><button id="reset">全部重置</button><span id="phase"></span></div>
<div class="grid"><div><canvas id="stage" width="920" height="850" tabindex="0" aria-label="钟楼连续机关与键盘试走"></canvas><p class="legend">浅绿为当前层地面；灰虚线为其他层投影，仅供读招，不能借作地面。金色为同一槌、绳、滑槽和随动架的数值包络，蓝色为上部固定架。完整玩家脚框：绿为本步无告警，琥珀为组件保守告警，红为槌球端点接触；并非通关判定。前后遮挡尚未实现。</p></div><div><canvas id="height" width="840" height="450" aria-label="槌与整机构的XZ投影及人物高度假设"></canvas><p>这是XZ投影，含不同Y处的组件；投影相交不等于三维接触。实体包络、球和人体框仅是几何假设，不是实际资产。本投影未画楼板厚度或Y方向坡面，不能据此验支撑/穿板。</p><pre id="state"></pre><pre id="risk"></pre></div></div>
<details><summary>来源与本试验的限制</summary><p>绿框移动复用实际resolveMove和200平面投影速度，固定60Hz；尚未按坡面斜长降速，也未接入实际3帧加速，不能继承设计报告的人类行走时间预算。人体为完整44脚框最低地面至最高地面+88的保守包络，另含4world低横木支撑。本页没有插鞘、阿阙演出、钟体碰撞、胜负或存档接线。</p><p>“可能接触”用保守连续包络，会有误报；“端点接触”按球与完整人体框判断，也只对假设体成立。没有接触记录不代表整场安全或机制通过。失焦/隐藏页面暂停，不追赶后台墙钟。</p><p><a href="../evidence/2026-12-01/bell-mechanism-v2.md">机关设计与失败</a> · <a href="bell-motion-study.json">来源与完整参数</a></p></details>
<details><summary>v14原图独立对照 · 新悬架/机关尚未画入</summary><img src="${imageUrl}" alt="v14原图，不作本试验地面或高度依据"></details>
<script id="data" type="application/json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script><script>
${modules.join('\n')}
const data=JSON.parse(document.getElementById('data').textContent),m=motionCore.compileBellMotion(data.motion),assembly=assemblyCore.compileBellAssembly(data.plan,m),model=interior.buildInteriorModel(data.proposal,{resolveMove:resolver.resolveMove,baseMoveSpeed:player.PLAYER_CONFIG.baseMoveSpeed}),walk=interior.createInteriorStudy(model,'bell'),session=sessionCore.createBellMotionSession(walk,m,22,(from,to,envelope)=>assemblyCore.inspectBellAssemblyExposure(assembly,from,to,envelope));
const stage=document.getElementById('stage'),ctx=stage.getContext('2d'),side=document.getElementById('height'),sx=side.getContext('2d'),keys=new Set(),unit=model.units.find(u=>u.id==='bell');let last=null,frames=0;
const tracked=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyP','KeyR']);
function reset(){keys.clear();session.reset();last=null;draw()}
function play(){keys.clear();session.startMotion();last=null;draw()}
function pause(){keys.clear();session.setPaused(!session.snapshot().paused);last=null;draw()}
stage.addEventListener('pointerdown',()=>stage.focus());stage.addEventListener('keydown',e=>{if(!tracked.has(e.code))return;e.preventDefault();const first=!keys.has(e.code)&&!e.repeat;keys.add(e.code);if(first&&e.code==='Space')play();else if(first&&e.code==='KeyP')pause();else if(first&&e.code==='KeyR')reset()});
window.addEventListener('keyup',e=>keys.delete(e.code));const blur=()=>{keys.clear();session.setPaused(true);last=null;draw()};stage.addEventListener('blur',blur);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
document.querySelectorAll('.controls button').forEach(button=>button.addEventListener('pointerdown',e=>e.preventDefault()));
document.getElementById('play').addEventListener('click',()=>{stage.focus();play()});document.getElementById('pause').addEventListener('click',()=>{stage.focus();pause()});document.getElementById('reset').addEventListener('click',()=>{stage.focus();reset()});
function draw(){const s=session.snapshot(),layer=unit.layers.find(l=>l.id===s.layerId),z=3.45,ox=30-846*z,oy=30-492*z;ctx.fillStyle='#303935';ctx.fillRect(0,0,stage.width,stage.height);const r=(b,fill,stroke,dash=[])=>{ctx.save();ctx.setLineDash(dash);ctx.lineWidth=1.5;if(fill){ctx.fillStyle=fill;ctx.fillRect(ox+b[0]*z,oy+b[1]*z,b[2]*z,b[3]*z)}if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(ox+b[0]*z,oy+b[1]*z,b[2]*z,b[3]*z)}ctx.restore()};
for(const f of layer.floors)r(f.bounds,'#d6dfc4','#768d72');for(const o of layer.obstacles)r(o.bounds,'#76584b','#3b322c');
for(const other of unit.layers.filter(l=>l!==layer))for(const o of other.obstacles)r(o.bounds,null,'#9faea688',[4,5]);
for(const line of unit.walkConnections.filter(c=>c.fromLayer===s.layerId)){ctx.strokeStyle='#4dada6';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ox+line.span[0]*z,oy+line.at*z);ctx.lineTo(ox+line.span[1]*z,oy+line.at*z);ctx.stroke()}
const parts=assemblyCore.sampleBellAssembly(assembly,s.clockMs),boxXY=b=>[b.min[0],b.min[1],b.max[0]-b.min[0],b.max[1]-b.min[1]];
for(const c of parts.staticComponents.filter(c=>c.bounds.max[2]>350))r(boxXY(c.bounds),null,'#669cb18c',[3,4]);
for(const c of parts.supportComponents.filter(c=>c.id==='foot-beam-neutral-reference'))r(boxXY(c.bounds),'#9b875d','#ccbd94');
for(const c of parts.components.filter(c=>c.id!=='head')){r(boxXY(c.bounds),'#d6ad5710','#d6ad5770');for(const line of c.lines||[]){ctx.strokeStyle='#e8bc65';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(ox+line[0].x*z,oy+line[0].y*z);ctx.lineTo(ox+line[1].x*z,oy+line[1].y*z);ctx.stroke()}}
const p=s.mechanism.pivot,h=s.mechanism.head,re=s.mechanism.ropeEnd;ctx.strokeStyle='#d6ad57';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ox+p.x*z,oy+p.y*z);ctx.lineTo(ox+re.x*z,oy+re.y*z);ctx.stroke();ctx.fillStyle=s.exactContact?'#b74430':'#d6ad57';ctx.beginPath();ctx.arc(ox+h.x*z,oy+h.y*z,m.headRadiusWorld/m.worldPerImage*z,0,Math.PI*2);ctx.fill();r([p.x-1,p.y-1,2,2],'#f4d78b',null);
const alert=s.lastAssemblyExposure?.possibleExposure,actorFill=s.exactContact?'#b7443066':alert?'#f3ad3d88':'#1d8b6a55',actorStroke=s.exactContact?'#f2a08c':alert?'#ffc96a':'#126248';const half=22/m.worldPerImage;r([s.position.x-half,s.position.y-half,half*2,half*2],actorFill,actorStroke);ctx.fillStyle='#f3eddb';ctx.font='18px sans-serif';ctx.fillText('当前层 '+s.layerId+' · 上层轮廓不是可走地面',20,22);
sx.fillStyle='#303935';sx.fillRect(0,0,side.width,side.height);const extent=500,maxZ=assembly.mechanism.frame.columnHeightWorld+25,minZ=-20,hs=(side.width-60)/(2*extent),vs=(side.height-50)/(maxZ-minZ),scale=Math.min(hs,vs),x0=side.width/2,y0=side.height-25+minZ*scale;
const cx=x=>x0+x*scale,cy=z=>y0-z*scale;sx.strokeStyle='#8f9b8e';sx.setLineDash([4,4]);for(const floorZ of [m.floor.groundHeightWorld,m.floor.halfHeightWorld]){sx.beginPath();sx.moveTo(20,cy(floorZ));sx.lineTo(side.width-20,cy(floorZ));sx.stroke();sx.fillStyle='#d3dbc9';sx.fillText('z='+floorZ+'（假设）',20,cy(floorZ)-5)}sx.setLineDash([]);
for(const c of [...parts.staticComponents,...parts.components.filter(c=>!['head','rope'].includes(c.id))]){const b=c.bounds,x=(b.min[0]-p.x)*m.worldPerImage,w=(b.max[0]-b.min[0])*m.worldPerImage;sx.strokeStyle=c.group==='moving'?'#e3b75eaa':'#76a3b660';sx.fillStyle=c.group==='moving'?'#d6ad5718':'#669cb108';sx.fillRect(cx(x),cy(b.max[2]),Math.max(.5,w*scale),Math.max(.5,(b.max[2]-b.min[2])*scale));sx.strokeRect(cx(x),cy(b.max[2]),Math.max(.5,w*scale),Math.max(.5,(b.max[2]-b.min[2])*scale))}
const swingX=((h.x-p.x)*m.horizontalAxis[0]+(h.y-p.y)*m.horizontalAxis[1])*m.worldPerImage,ropeX=((re.x-p.x)*m.horizontalAxis[0]+(re.y-p.y)*m.horizontalAxis[1])*m.worldPerImage;sx.strokeStyle='#d6ad57';sx.lineWidth=2;sx.beginPath();sx.moveTo(cx(0),cy(p.z));sx.lineTo(cx(ropeX),cy(re.z));sx.stroke();sx.fillStyle='#d6ad57';sx.beginPath();sx.arc(cx(swingX),cy(h.z),m.headRadiusWorld*scale,0,Math.PI*2);sx.fill();
const av=motionCore.actorVolume(m,{position:[s.position.x,s.position.y],layerId:s.layerId,halfSizeWorld:22}),along=((s.position.x-p.x)*m.horizontalAxis[0]+(s.position.y-p.y)*m.horizontalAxis[1])*m.worldPerImage,width=44*(Math.abs(m.horizontalAxis[0])+Math.abs(m.horizontalAxis[1]));sx.fillStyle=actorFill;sx.strokeStyle=actorStroke;sx.fillRect(cx(along-width/2),cy(av.max[2]),width*scale,(av.max[2]-av.min[2])*scale);sx.strokeRect(cx(along-width/2),cy(av.max[2]),width*scale,(av.max[2]-av.min[2])*scale);
document.getElementById('phase').textContent=s.paused?'已暂停':s.motionRunning?'连续运行中':'机关静止 · 可行走';document.getElementById('state').textContent='相位 '+s.mechanism.intervalId+' → '+s.mechanism.nextKeyframe+'\\n时间 '+s.clockMs.toFixed(2)+' / '+m.durationMs+' ms\\n摆角 '+s.mechanism.angleDegrees.toFixed(3)+'°\\n悬点z '+p.z.toFixed(2)+'  槌z '+h.z.toFixed(2)+' world\\n脚点 '+s.position.x.toFixed(3)+', '+s.position.y.toFixed(3)+' / '+s.layerId+'\\n脚高 '+av.min[2].toFixed(2)+'  假设体高 '+m.actorBodyHeightWorld+'\\n跨缝次数 '+s.crossingsWithTime.length+' · 固定步 '+s.steps;
document.getElementById('risk').textContent='槌头端点接触：'+s.exactContact+'\\n槌头连续可能接触步：'+s.exposureSteps+'\\n槌头端点接触步：'+s.exactEndpointSteps+'\\n整机构连续可能接触步：'+s.assemblyExposureSteps+'\\n本步组件：'+(s.lastAssemblyExposure?.componentIds.join(', ')||'无候选')+'\\n最近组件事件：'+(s.recentAssemblyExposure.at(-1)?s.recentAssemblyExposure.at(-1).fromMs.toFixed(1)+'ms / '+s.recentAssemblyExposure.at(-1).componentIds.join(', '):'无')+'\\n人物—组件检查含绳/槽/架/柱栏，不查机构自撞；支撑接触另属地面模型。保守包络可能误报，没有伤害、阿阙或插鞘。';}
function frame(now){if(last!==null){const direction={x:Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),y:Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'))};session.advance(direction,Math.max(0,now-last))}last=now;frames++;draw();requestAnimationFrame(frame)}
Object.defineProperty(window,'__BELL_MOTION_STUDY__',{get:()=>({...session.snapshot(),ready:true,frames,keys:[...keys],worldPerImage:m.worldPerImage,headRadiusWorld:m.headRadiusWorld,actorBodyHeightWorld:m.actorBodyHeightWorld,visibleUpperMechanism:true,renderedMovingComponentIds:assemblyCore.sampleBellAssembly(assembly,session.snapshot().clockMs).components.map(c=>c.id),sourceSha:data.plan.source.sha256,modelKind:'prescribed-kinematics-not-dynamics',productionApproved:false})});draw();requestAnimationFrame(frame);
</script></html>`;
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'bell-motion-study.json'), JSON.stringify(data, null, 2) + '\n');
await writeFile(resolve(out, 'bell-motion-study.html'), html);
console.log(JSON.stringify({ output: relative(root, out), sourceBindings: sourceBindings.length, durationMs: motion.durationMs, productionApproved: false }));
