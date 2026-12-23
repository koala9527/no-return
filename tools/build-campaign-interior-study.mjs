import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import sharp from 'sharp';
import { buildInteriorModel } from './lib/interior-study.mjs';
import { applyBellStairStudy } from './lib/bell-stair-study.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const stairMode = process.argv.includes('--bell-stairs');
const basename = stairMode ? 'bell-stair-study' : 'interior-study';
const bindings = [], compiled = {};
const hash = b => createHash('sha256').update(b).digest('hex');
async function bound(path) {
  const bytes = await readFile(resolve(root, path));
  bindings.push({ path, sha256: hash(bytes) }); return bytes;
}
async function moduleCode(path) {
  const code = ts.transpileModule((await bound(path)).toString(), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  compiled[path] = code; return code;
}
function load(code, dependencies = {}) {
  const exports = {};
  new Function('exports', 'require', code)(exports, name => {
    if (!Object.hasOwn(dependencies, name)) throw new Error('Unexpected dependency: ' + name);
    return dependencies[name];
  });
  return exports;
}
const proposalPath = 'tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json';
const proposalBytes = await bound(proposalPath);
let proposal = JSON.parse(proposalBytes), stairPlan = null, spacePlan = null;
if (stairMode) {
  stairPlan = JSON.parse(await bound('tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json'));
  if (stairPlan.baseProposal.path !== proposalPath || stairPlan.baseProposal.sha256 !== hash(proposalBytes)) throw new Error('Stair base proposal changed');
  await bound('tools/lib/bell-stair-study.mjs');
  proposal = applyBellStairStudy(proposal, stairPlan);
  spacePlan = JSON.parse(await bound('tasks/campaign-refactor/evidence/2026-11-29/encounter-space-bell-v1.json'));
  if (spacePlan.source.sha256 !== proposal.source.sha256 || spacePlan.worldWidthHypothesis !== proposal.worldWidthHypothesis
    || spacePlan.productionApproved !== false || spacePlan.userReview !== 'pending' || spacePlan.artReview !== 'pending') throw new Error('Unbound bell space plan');
}
const image = await bound(proposal.source.path), meta = await sharp(image).metadata();
if (hash(image) !== proposal.source.sha256 || meta.width !== proposal.source.width || meta.height !== proposal.source.height) throw new Error('Proposal source changed');
const overlap = load(await moduleCode('src/gameplay/collision/overlap.ts'));
const { resolveMove } = load(await moduleCode('src/gameplay/collision/move-resolver.ts'), { './overlap': overlap });
const { PLAYER_CONFIG } = load(await moduleCode('src/config/player-config.ts'));
const { ANIMATION_CONFIG } = load(await moduleCode('src/config/animation-config.ts'));
const mechanicsCode = await moduleCode('tools/lib/interior-study.mjs');
const battle = (await bound('src/scenes/battle-scene.ts')).toString();
if (!battle.includes(`const PLAYER_RADIUS = ${proposal.actorHalfSizeWorld};`)
  || !battle.includes('makeMoveResolver({ x: PLAYER_RADIUS, y: PLAYER_RADIUS }, this.obstacles)')) throw new Error('Recheck player footbox');
buildInteriorModel(proposal, { resolveMove, baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed });
const spritePath = 'public/art/actors/player/sheet-transparent.png';
const sprite = await bound(spritePath), spriteMeta = await sharp(sprite).metadata();
if (spriteMeta.width !== 512 || spriteMeta.height !== 512) throw new Error('Recheck sprite frame layout');
const url = p => relative(out, resolve(root, p)).replaceAll('\\', '/');
const packet = { kind: stairMode ? 'unapproved-continuous-stair-study' : 'unapproved-local-interior-walking-study', proposal, proposalPath, stairPlan, spacePlan,
  sourceBindings: bindings, imageUrl: url(proposal.source.path), spriteUrl: url(spritePath),
  values: { baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed, avatar: ANIMATION_CONFIG.avatar },
  productionApproved: false, userReview: 'pending', artReview: 'pending',
  limits: ['Local candidate geometry only; no whole-chapter connectivity, production spawn or collision.',
    'Only current-layer structure is rendered in the walking panel. v14 is a separate composite reference.',
    stairMode ? 'Walking crosses explicit seams at unchanged XY. No physical height, climbing animation, combat, props or occlusion.'
      : 'F maps stair endpoints; no continuous climb, height, combat, dynamic props, roof or occlusion.',
    'Fit-to-panel display is not the game camera. 6144 remains an unapproved world-size hypothesis.'] };
const wrap = (name, code, requireCode = "throw new Error('Unexpected dependency: '+name)") =>
  `const ${name}={};(function(exports,require){${code}\n})(${name},name=>{${requireCode}});`;
const script = [wrap('overlapModule', compiled['src/gameplay/collision/overlap.ts']),
  wrap('resolverModule', compiled['src/gameplay/collision/move-resolver.ts'], "if(name==='./overlap')return overlapModule;throw new Error('Unexpected dependency: '+name)"),
  wrap('studyModule', mechanicsCode)].join('\n');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>血夜 · 室内结构试走</title>
<style>:root{font-family:system-ui,"Microsoft YaHei",sans-serif;line-height:1.6;color:#292a24;background:#ece5d4}body{max-width:1450px;margin:auto;padding:20px}h1{font-size:28px;margin:5px 0}a{color:#315c59}.warning{color:#874225;font-weight:650}.controls{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:16px 0}button,select{font:inherit;padding:8px;border:1px solid #9b927f;background:#faf5e8;color:inherit}.panels{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:18px}canvas{width:100%;height:auto;display:block;background:#303935;outline:1px solid #8a8877}canvas:focus{outline:3px solid #277b68}figure{margin:0;min-width:0}figcaption{font-weight:650;margin:8px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#faf5e8;padding:12px;font-variant-numeric:tabular-nums}li{margin:6px 0}.legend{font-size:14px}.floor{color:#34725b}.wall{color:#713a31}.new{color:#9d6528}@media(max-width:750px){body{padding:14px}.panels{grid-template-columns:minmax(0,1fr)}h1{font-size:24px}}</style>
<p><a href="index.html">十章审阅包</a> · <a href="scale-study.html">图像与角色量尺</a> · <a href="interior-study.html">原五单元／F版</a> · M01 局部空间研究</p><h1>${stairMode ? '从底层走上短梯，再回到院内' : '走进门洞与室内，再按原路返回'}</h1>
<p>用方向键或 WASD 试走，${stairMode ? '沿短梯连续上下楼，F不切层' : 'F 在钟楼梯端上下楼'}，R 回到当前单元起点。先点左侧试走区以接收键盘。切换单元会重新开始一次独立预览；五处尚未连成整章路线。</p>
<p class="warning">未批准方案：6144 世界范围、墙柱包络与低门槛解释均待审。临时沿用旧角色；没有 Boss、机关、屋顶遮挡或正式出生。${stairMode ? '短梯已有可停留的连接层，跨接缝时坐标连续；没有实际层高／爬梯动画、钟槌三摆或战斗。' : '钟楼 F 只验证两端连接，未制作连续爬梯。'}</p>
<div class="controls"><label for="unit">局部单元 </label><select id="unit">${proposal.units.map(u => `<option value="${u.id}">${u.label}</option>`).join('')}</select><button id="reset">回到本单元起点</button><span id="layer">正在加载…</span></div>
${spacePlan ? `<div class="controls"><label for="phase">占地相位对照 </label><select id="phase"><option value="none">只看结构</option>${spacePlan.phases.map(p=>`<option value="${p.id}">${p.label}</option>`).join('')}</select></div><p>相位由你手动切换，不移动角色、不自动计时。条纹框仅为拟议扫掠占地；圆圈是候选等待点，方框是阿阙参照体。没有伤害和胜负，矩形尚未由真实槌绳／滑槽机构推导。</p>` : ''}
<div class="panels"><figure><figcaption>当前楼层结构 · 只走有地面的部分</figcaption><canvas id="stage" width="960" height="800" tabindex="0" aria-label="室内结构试走，方向键移动，${stairMode ? '沿短梯行走切层' : 'F上下楼'}，R重置"></canvas><p class="legend"><span class="floor">浅绿：候选地面</span>　<span class="wall">深褐：墙柱／家具</span>　<span class="new">赭黄：新增结构</span>　金线：低槛　虚线：建议往返　青${stairMode ? '线：步行接缝' : '框：本层 F 区'}。深背景无地面。</p></figure>
<figure><figcaption>v14 原图局部 · 合成图对照</figcaption><canvas id="reference" width="960" height="800" aria-label="v14原图局部参考，不代表当前楼层渲染"></canvas><p class="legend">此图不参与碰撞计算。钟楼图中画的是半层平台，底层及新增室墙不在图里；黄色十字仅对应当前脚点。试走区按单元缩放适配画布，不是实际游戏相机。</p></figure></div>
<pre id="status" aria-live="polite">加载中…</pre><details open><summary>本单元的设计选择与未完成部分</summary><ul id="notes"></ul></details>
<p><a href="../evidence/2026-11-29/interior-structure-proposal.md">原结构设计记录</a> · <a href="../evidence/2026-11-29/interior-structure-independent.md">原结构独立复核</a> · <a href="${basename}.json">当前来源和参数指纹</a>${stairMode ? ' · <a href="../evidence/2026-11-29/bell-stair-space-v1.json">连续短梯数据与未完成部分</a>' : ''}</p>
<script id="data" type="application/json">${JSON.stringify(packet).replaceAll('<', '\\u003c')}</script><script>
${script}
const data=JSON.parse(document.getElementById('data').textContent),p=data.proposal;
const model=studyModule.buildInteriorModel(p,{resolveMove:resolverModule.resolveMove,baseMoveSpeed:data.values.baseMoveSpeed});
const study=studyModule.createInteriorStudy(model,${stairMode ? "'bell'" : 'undefined'}),stage=document.getElementById('stage'),ctx=stage.getContext('2d'),ref=document.getElementById('reference'),rctx=ref.getContext('2d');
document.getElementById('unit').value=study.snapshot().unitId;
const image=new Image(),sprite=new Image(),keys=new Set();let ready=false,last=0,facing=0,message='',frameCount=0,lastStatus=0;
const moveCodes={ArrowUp:[0,-1],KeyW:[0,-1],ArrowDown:[0,1],KeyS:[0,1],ArrowLeft:[-1,0],KeyA:[-1,0],ArrowRight:[1,0],KeyD:[1,0]};
const phaseControl=document.getElementById('phase');if(phaseControl)phaseControl.addEventListener('change',()=>{keys.clear();draw()});
const activePhase=()=>data.spacePlan?.phases.find(p=>p.id===phaseControl?.value);
function phaseContact(s){const phase=activePhase(),sweep=phase?.sweep;if(s.unitId!=='bell'||!sweep||!sweep.layerIds.includes(s.layerId))return false;const [x,y,w,h]=sweep.bounds,a=s.position,r=model.half;return a.x-r<x+w&&a.x+r>x&&a.y-r<y+h&&a.y+r>y;}
function selected(){const s=study.snapshot(),u=model.units.find(u=>u.id===s.unitId);return {s,u,l:u.layers.find(l=>l.id===s.layerId)}}
function transform(u){const [x,y,w,h]=u.viewBounds,z=Math.min((stage.width-100)/w,(stage.height-100)/h);return {z,ox:(stage.width-w*z)/2-x*z,oy:(stage.height-h*z)/2-y*z};}
function rectangle(context,b,t,fill,stroke){context.fillStyle=fill;context.fillRect(t.ox+b[0]*t.z,t.oy+b[1]*t.z,b[2]*t.z,b[3]*t.z);if(stroke){context.strokeStyle=stroke;context.strokeRect(t.ox+b[0]*t.z,t.oy+b[1]*t.z,b[2]*t.z,b[3]*t.z)}}
function draw(now=0){if(!ready)return;const {s,u,l}=selected(),t=transform(u);ctx.fillStyle='#303935';ctx.fillRect(0,0,stage.width,stage.height);
 for(const f of l.floors)rectangle(ctx,f.bounds,t,'#d6dfc4','#768d72');
 for(const o of l.obstacles)rectangle(ctx,o.bounds,t,o.basis==='new-design'?'#bc8e49':'#6c4f42','#2a2a22');
 for(const a of l.thresholds)rectangle(ctx,a.bounds,t,'#d4bd71','#756126');
 ctx.save();ctx.strokeStyle='#4a806a';ctx.lineWidth=2;ctx.setLineDash([7,6]);ctx.beginPath();l.route.forEach((a,i)=>ctx[i?'lineTo':'moveTo'](t.ox+a.x*t.z,t.oy+a.y*t.z));ctx.stroke();ctx.restore();
 for(const a of u.transitions.filter(a=>a.fromLayer===l.id)){rectangle(ctx,a.from,t,'#2a998155','#216e67');ctx.fillStyle='#124d49';ctx.font='bold 22px sans-serif';ctx.fillText('F',t.ox+a.from[0]*t.z,t.oy+a.from[1]*t.z-7);}
 for(const a of (u.walkConnections||[]).filter(a=>a.fromLayer===l.id)){ctx.strokeStyle='#1f9f8b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(t.ox+a.span[0]*t.z,t.oy+a.at*t.z);ctx.lineTo(t.ox+a.span[1]*t.z,t.oy+a.at*t.z);ctx.stroke();ctx.fillStyle='#e7f4e0';ctx.font='17px sans-serif';ctx.fillText(a.direction<0?'↑ 上行接缝':'↓ 下行接缝',t.ox+a.span[1]*t.z+8,t.oy+a.at*t.z);}
 if(u.id==='bell'&&data.spacePlan&&activePhase()){const phase=activePhase();
  for(const prop of data.spacePlan.props.filter(a=>a.layerId===l.id&&a.bounds)){rectangle(ctx,prop.bounds,t,'#b8a57499','#735c3a')}
  for(const a of data.spacePlan.actors.filter(a=>a.layerId===l.id&&a.position)){const r=a.halfSizeWorld/model.scale;rectangle(ctx,[a.position[0]-r,a.position[1]-r,2*r,2*r],t,'#506a9a55','#354b77');ctx.fillStyle='#294268';ctx.font='16px sans-serif';ctx.fillText('阿阙占位',t.ox+a.position[0]*t.z+20,t.oy+a.position[1]*t.z)}
  if(phase.sweep?.layerIds.includes(l.id)){const b=phase.sweep.bounds;rectangle(ctx,b,t,phaseContact(s)?'#b2574155':'#c8a85855','#835928');ctx.save();ctx.beginPath();ctx.rect(t.ox+b[0]*t.z,t.oy+b[1]*t.z,b[2]*t.z,b[3]*t.z);ctx.clip();ctx.strokeStyle='#835928';ctx.lineWidth=1;const left=t.ox+b[0]*t.z,top=t.oy+b[1]*t.z,w=b[2]*t.z,h=b[3]*t.z;for(let i=-h;i<w+h;i+=9){ctx.beginPath();if(phase.sweep.heightLabel==='high'){ctx.moveTo(left+i,top);ctx.lineTo(left+i+h,top+h)}else{ctx.moveTo(left,top+i);ctx.lineTo(left+w,top+i)}ctx.stroke()}ctx.restore();}
  if(phase.playerWait?.layerId===l.id){const a=phase.playerWait.position;ctx.strokeStyle='#2f6a91';ctx.lineWidth=2;ctx.beginPath();ctx.arc(t.ox+a[0]*t.z,t.oy+a[1]*t.z,model.half*t.z,0,Math.PI*2);ctx.stroke()}
  if(phase.playerRoute){ctx.strokeStyle='#3a6387';ctx.lineWidth=3;ctx.beginPath();let pen=false;for(const a of phase.playerRoute){if(a.layerId!==l.id){pen=false;continue;}ctx[pen?'lineTo':'moveTo'](t.ox+a.position[0]*t.z,t.oy+a.position[1]*t.z);pen=true}ctx.stroke()}
 }
 const x=t.ox+s.position.x*t.z,y=t.oy+s.position.y*t.z,av=data.values.avatar,f=av.frameSizePx,z=t.z/model.scale,display=f*av.displayScale*z;
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,0,facing*f,f,f,x-display/2,y-av.feetYPx*av.displayScale*z,display,display);ctx.restore();
 ctx.lineWidth=2;ctx.strokeStyle='#147359';ctx.strokeRect(x-model.half*t.z,y-model.half*t.z,2*model.half*t.z,2*model.half*t.z);
 ctx.fillStyle='#f5efda';ctx.font='20px sans-serif';ctx.fillText(l.label,22,30);ctx.fillText('完整脚框 44×44 · '+data.values.baseMoveSpeed+' 世界单位/秒',22,stage.height-19);
 rctx.fillStyle='#e8dfcb';rctx.fillRect(0,0,ref.width,ref.height);rctx.save();rctx.beginPath();rctx.rect(t.ox+u.viewBounds[0]*t.z,t.oy+u.viewBounds[1]*t.z,u.viewBounds[2]*t.z,u.viewBounds[3]*t.z);rctx.clip();rctx.drawImage(image,t.ox,t.oy,p.source.width*t.z,p.source.height*t.z);rctx.restore();
 rctx.strokeStyle='#c78a12';rctx.lineWidth=3;rctx.beginPath();rctx.moveTo(x-9,y);rctx.lineTo(x+9,y);rctx.moveTo(x,y-9);rctx.lineTo(x,y+9);rctx.stroke();
 if(now-lastStatus>100||now===0){document.getElementById('layer').textContent='当前：'+l.label;const phase=u.id==='bell'?activePhase():null;document.getElementById('status').textContent='原图脚点 ('+s.position.x.toFixed(2)+', '+s.position.y.toFixed(2)+') · '+(s.legal?'完整脚框合法':'脚框非法')+'\\n'+(message||'按方向键试走；碰墙或无地面时受阻。')+'\\n'+s.transitionsTaken.length+' 次梯端连接；受阻子步 '+s.blockedSteps+'；假设 '+p.worldWidthHypothesis+'²。人工／美术仍待审。'+(phase?'\\n'+phase.label+'；拟议用时 '+phase.durationHypothesisMs+'ms（未运行节拍）。'+(phaseContact(s)?'当前脚框接触占地框。':'当前脚框未接触该相位占地框。')+' '+phase.note:'');lastStatus=now;}}
function notes(){const {u,l}=selected(),el=document.getElementById('notes');el.replaceChildren();for(const text of [...l.notes,...u.knownConflicts,...u.requiredDynamicProps]){const li=document.createElement('li');li.textContent=text;el.append(li)}}
function reset(){keys.clear();study.reset();message='已回到当前单元底层起点。';notes();draw();}
stage.addEventListener('keydown',e=>{if(!ready)return;if(!(e.code in moveCodes)&&!['KeyF','KeyR'].includes(e.code))return;e.preventDefault();const was=keys.has(e.code);keys.add(e.code);
 if(e.code==='KeyR'&&!was&&!e.repeat){study.reset();message='已重置。';notes();draw();}
 if(e.code==='KeyF'&&!was&&!e.repeat){message=study.interact()?'已通过梯端连接；松开 F 后才能再次上下楼。':(data.stairPlan?'连续短梯只靠步行穿过接缝切层，F不会移动角色。':'此处不是当前层的梯端，保持原层。');notes();draw();}});
window.addEventListener('keyup',e=>keys.delete(e.code));stage.addEventListener('blur',()=>keys.clear());window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{keys.clear();last=0});
stage.addEventListener('pointerdown',()=>stage.focus());document.getElementById('reset').addEventListener('click',reset);
document.getElementById('unit').addEventListener('change',e=>{keys.clear();study.selectUnit(e.target.value);message='新的独立局部预览；不是章内移动。';notes();draw();});
function frame(now){const dt=last?now-last:0;last=now;if(ready){const dx=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),dy=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));if(dx||dy){facing=Math.abs(dx)>Math.abs(dy)?(dx>0?2:1):(dy>0?0:3);const before=study.snapshot().layerId,after=study.move({x:dx,y:dy},dt);if(before!==after.layerId){message='步行穿过接缝，进入 '+after.layerId+'；位置连续。';notes()}}draw(now);frameCount++}requestAnimationFrame(frame)}
Object.defineProperty(window,'__INTERIOR_STUDY__',{get:()=>{const {s,u,l}=selected();return {...s,ready,frameCount,keys:[...keys],sourceSha:p.source.sha256,proposalSha:data.sourceBindings.find(b=>b.path===data.proposalPath).sha256,world:p.worldWidthHypothesis,halfImage:model.half,speedWorld:data.values.baseMoveSpeed,renderedLayer:l.id,renderedFloorIds:l.floors.map(f=>f.id),spacePhase:activePhase()?.id??null,envelopeContact:phaseContact(s),transform:transform(u),productionApproved:false}}});
const load=(im,url)=>new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(new Error('加载失败: '+url));im.src=url});
Promise.all([load(image,data.imageUrl),load(sprite,data.spriteUrl)]).then(()=>{ready=true;notes();draw();requestAnimationFrame(frame)}).catch(e=>{document.getElementById('status').textContent=e.message;console.error(e)});
</script></html>`;
await mkdir(out, { recursive: true });
await writeFile(resolve(out, basename + '.json'), JSON.stringify(packet, null, 2) + '\n');
await writeFile(resolve(out, basename + '.html'), html);
console.log(JSON.stringify({ output: relative(root, out), units: proposal.units.length,
  layers: proposal.units.reduce((n, u) => n + u.layers.length, 0), sourceBindings: bindings.length, productionApproved: false }));
