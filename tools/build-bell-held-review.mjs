import fs from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),base='tasks/campaign-refactor/evidence/2026-12-01/',out=resolve(root,'tasks/campaign-refactor/review-2026-11-28');
const sourceBindings=[],bound=p=>{const b=fs.readFileSync(resolve(root,p));sourceBindings.push({path:p,sha256:createHash('sha256').update(b).digest('hex')});return b;};
const plan=JSON.parse(bound(base+'bell-held-strike-v4.json')),baseline=JSON.parse(bound(base+'bell-mechanism-v2.json'));
const modules=[];
for(const [name,path,deps] of [
 ['motion','tools/lib/bell-mechanism-study.mjs',{}],['assembly','tools/lib/bell-assembly-study.mjs',{'./bell-mechanism-study.mjs':'motion'}],
 ['impact','tools/lib/bell-impact-law.mjs',{}],['held','tools/lib/bell-held-geometry.mjs',{'./bell-mechanism-study.mjs':'motion','./bell-assembly-study.mjs':'assembly','./bell-impact-law.mjs':'impact'}]
]){const code=ts.transpileModule(bound(path).toString(),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 modules.push(`const ${name}=(()=>{const exports={};const dependencies={${Object.entries(deps).map(([k,v])=>`${JSON.stringify(k)}:${v}`).join(',')}};const require=p=>{if(!(p in dependencies))throw Error(p);return dependencies[p]};${code};return exports})();`);}
const packet={schemaVersion:1,plan,baseline,sourceBindings,userReview:'pending',artReview:'pending',productionApproved:false,firstTimePlayers:0,
 executionContract:{sampler:'sampleBellHeldGeometry',overridePrecedence:'impactOverride supersedes inherited scalar-smoothstep/contact-dwell/zero-terminal-speed descriptions only for post7600..9400',
 contactPostMs:8400,returnedPostMs:9200,holdUntilPostMs:9400,contactEventClock:'contactEvent(law,postPrevious-7600,postCurrent-7600); one event per inspection reset; seeking is review UI only',
 npcPreparationActive:false,pillarRigContinuous:false,physicalResponseVerified:false},
 limits:['Independent clip inspection only; not a single stitched encounter.','Inactive NPC preparation and rig17/15 vs24/24 are unresolved.','No input-driven walking, support physics, production collision, audio or approval.']};
const json=JSON.stringify(packet).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>无归 · 钟楼 v4 接触审阅</title>
<style>:root{color-scheme:light;font-family:system-ui,"Microsoft YaHei",sans-serif;background:#e7dfcc;color:#262d27;line-height:1.65}body{max-width:1360px;margin:auto;padding:24px}h1{margin:8px 0;font-size:32px}a{color:#375957}button,input{font:inherit}button{background:#374b44;color:#fff5df;border:0;padding:8px 16px;cursor:pointer}button:focus-visible,input:focus-visible,#viewer:focus-visible{outline:3px solid #b77928;outline-offset:3px}.note{border-left:4px solid #b36827;background:#fff6df;padding:12px 18px}.controls{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:16px 0}.views{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}canvas{display:block;width:100%;background:#29342f}figure{margin:0}figcaption{font-weight:600;padding:8px 0}.details{display:grid;grid-template-columns:1fr 1fr;gap:16px}pre{white-space:pre-wrap;background:#f4eddd;padding:14px;line-height:1.55}#scrub{width:100%}#viewer{outline:none}.legend{display:flex;flex-wrap:wrap;gap:18px}footer{margin-top:24px}@media(max-width:850px){.views,.details{grid-template-columns:1fr}}</style>
<a href="index.html">← 十章审阅</a><h1>钟楼 · 接槌与送钟 v4</h1>
<p>北侧钟体、收窄归置板、随槌北移的完整人物范围。三视图用于检查部件关系，按真实时间播放各个独立片段。</p>
<div class="note"><strong>候选，暂不可接入剧情。</strong>扶柱结束脚位已核对；返程仍未接线，扶柱17+15与抱槌24+24臂长不一致。低板跨边、怀中直接释放、承力及真实骨骼尚未验证。人类／美术审阅待办，M01–M04未通过。</div>
<div class="controls"><button id="pre">1 抱槌前段</button><button id="core">2 原三摆</button><button id="post">3 接槌送钟</button><button id="play">空格 播放／暂停</button><button id="reset">R 重置当前片段</button><span id="phase"></span></div>
<label>审阅时间轴（左右键前后100ms；拖动不代表真实玩家行为）<input id="scrub" type="range" min="0" max="5700" step="1" value="0"></label>
<div id="viewer" tabindex="0" aria-label="钟楼候选三视图"><div class="views"><figure><figcaption>XY 俯视 · 纸面坐标</figcaption><canvas id="xy" width="440" height="480"></canvas></figure><figure><figcaption>XZ 南向剖视 · 高度</figcaption><canvas id="xz" width="440" height="480"></canvas></figure><figure><figcaption>YZ 西向剖视 · 送钟方向</figcaption><canvas id="yz" width="440" height="480"></canvas></figure></div></div>
<p class="legend"><span>金：槌／绳／槽／架</span><span>青：钟壳／归置板</span><span>紫：完整40阿阙与双臂</span><span>白：完整44玩家</span><span>灰：原柱栏／楼板</span></p>
<div class="details"><pre id="state"></pre><pre id="risk"></pre></div>
<p>各片段单独选择，不自动跨过插鞘、扶柱或让位条件。接触事件仅表示规定的运动学路径碰到钟面，页面不播放钟声、不发放战果。俯视重叠须结合高度判断；透明包络不是精确材质。</p>
<footer><a href="../evidence/2026-12-01/bell-held-strike-v4.md">本轮报告</a> · <a href="../evidence/2026-12-01/bell-held-strike-v3.md">保留的四处穿模反例</a> · <a href="bell-slot-v3-study.html">插鞘独立试走</a></footer>
<script>${modules.join('\n')}
const data=${json},g=held.compileBellHeldGeometry(data.plan,data.baseline),S=g.worldPerImage;
let clip='pre',t=0,running=false,last=null,contacts=0,frames=0,events=[],seenContact=false;
const view=document.getElementById('viewer'),scrub=document.getElementById('scrub');
function reset(name=clip){clip=name;t=0;running=false;last=null;contacts=0;events=[];seenContact=false;scrub.max=g.clips[clip].durationMs;draw()}
function moveTo(next){const prev=t;t=Math.max(0,Math.min(g.clips[clip].durationMs,next));if(clip==='post'&&t>prev&&!seenContact){const e=impact.contactEvent(g.impact.law,prev-g.impact.startMs,t-g.impact.startMs);if(e){seenContact=true;contacts++;events.push({...e,clipTimeMs:e.timeMs+g.impact.startMs})}}if(t>=g.clips[clip].durationMs)running=false;draw()}
function toggle(){running=!running;last=null;draw()}
for(const name of ['pre','core','post'])document.getElementById(name).addEventListener('click',()=>{reset(name);view.focus()});
document.getElementById('play').addEventListener('click',()=>{toggle();view.focus()});document.getElementById('reset').addEventListener('click',()=>{reset();view.focus()});
scrub.addEventListener('input',()=>{running=false;moveTo(Number(scrub.value))});
view.addEventListener('keydown',e=>{if(!['Space','KeyR','ArrowRight','ArrowLeft','Digit1','Digit2','Digit3'].includes(e.code))return;e.preventDefault();if(e.repeat)return;
if(e.code==='Space')toggle();else if(e.code==='KeyR')reset();else if(e.code.startsWith('Digit'))reset(['pre','core','post'][Number(e.code.slice(5))-1]);else{running=false;moveTo(t+(e.code==='ArrowRight'?100:-100))}});
const pause=()=>{running=false;last=null;draw()};window.addEventListener('blur',pause);view.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function render(canvas,axes,s){const c=canvas.getContext('2d'),W=canvas.width,H=canvas.height;c.fillStyle='#29342f';c.fillRect(0,0,W,H);
const range=axes==='xy'?[[-200,230],[-190,540]]:axes==='xz'?[[-200,230],[200,720]]:[[-190,540],[200,720]],idx=axes==='xy'?[0,1]:axes==='xz'?[0,2]:[1,2],sc=Math.min((W-36)/(range[0][1]-range[0][0]),(H-42)/(range[1][1]-range[1][0]));
const world=p=>[(p[0]-949)*S,(p[1]-588)*S,p[2]],project=p=>{const q=world(p);return[18+(q[idx[0]]-range[0][0])*sc,axes==='xy'?24+(q[idx[1]]-range[1][0])*sc:H-18-(q[idx[1]]-range[1][0])*sc]};
if(axes!=='xy')for(const z of [240,248,300,336,560,680]){const y=H-18-(z-range[1][0])*sc;c.strokeStyle='#a2ada044';c.beginPath();c.moveTo(10,y);c.lineTo(W-10,y);c.stroke();c.fillStyle='#c2c9ba';c.font='11px sans-serif';c.fillText('Z '+z,12,y-3)}
function part(p,color,fill){const a=project(p.bounds.min),b=project(p.bounds.max),x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);c.strokeStyle=color;c.fillStyle=fill;c.lineWidth=p.group==='body'?2:1;
c.fillRect(x,y,Math.max(.6,Math.abs(b[0]-a[0])),Math.max(.6,Math.abs(b[1]-a[1])));c.strokeRect(x,y,Math.max(.6,Math.abs(b[0]-a[0])),Math.max(.6,Math.abs(b[1]-a[1])));
for(const line of p.lines||[]){const q=line.map(v=>project([v.x,v.y,v.z]));c.beginPath();c.moveTo(...q[0]);c.lineTo(...q[1]);c.stroke()}
if(p.center&&p.radiusWorld){const q=project([p.center.x,p.center.y,p.center.z]);c.beginPath();c.arc(...q,p.radiusWorld*sc,0,Math.PI*2);c.stroke()}}
for(const p of [...s.staticComponents,...s.supportComponents])part(p,'#a3b2a144','#90a08008');for(const p of s.fixedComponents)part(p,'#61b8be','#5c969622');
// Fixed slot and retained shaft remain independent external objects.
const q=data.plan.externalSlot.cheek;part({bounds:{min:[q.bounds[0],q.bounds[1],q.zWorld[0]],max:[q.bounds[0]+q.bounds[2],q.bounds[1]+q.bounds[3],q.zWorld[1]]}},'#bc8267','#bc826740');
if(clip==='post'){const k=data.plan.externalSlot.retainedShaft;const a=project(k.from),b=project(k.to);c.strokeStyle='#ffe5af';c.lineWidth=2*k.radiusWorld*sc;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
for(const p of [...s.components,...s.handles])part(p,'#d8ae5c99','#d8ae5c08');for(const p of s.bodies)part(p,p.id.startsWith('npc')?'#dc9edd':'#eee9d8',p.id.startsWith('npc')?'#be7acc20':'#eee9d818');for(const p of s.arms)part(p,'#f0b8ee','#e2a4da20');
const h=project([s.motion.head.x,s.motion.head.y,s.motion.head.z]);c.fillStyle='#e5bf73';c.beginPath();c.arc(...h,20*sc,0,Math.PI*2);c.fill();c.strokeStyle='#302d25';c.stroke();
}
function snapshot(){const s=held.sampleBellHeldGeometry(g,clip,t);return{ready:true,clip,timeMs:t,running,frames,contactCount:contacts,events:structuredClone(events),motion:s.motion,roots:s.roots,impact:s.impact,
renderedMovingComponentIds:[...s.components,...s.handles].map(p=>p.id),renderedFixedComponentIds:s.fixedComponents.map(p=>p.id),bodyWidths:s.bodies.map(p=>p.fullFootWorld),armDiagnostics:s.armDiagnostics,
diagnostics:s.diagnostics,independentClipsOnly:true,productionApproved:false,integrationBlocked:true,npcPreparationActive:data.plan.clips.post.npcPreparation.active}}
function draw(){const s=held.sampleBellHeldGeometry(g,clip,t);for(const id of ['xy','xz','yz'])render(document.getElementById(id),id,s);scrub.value=t;
document.getElementById('phase').textContent=clip+' · '+(running?'播放':'暂停')+' · '+t.toFixed(1)+' ms';
document.getElementById('state').textContent='片段 '+clip+' / '+g.clips[clip].durationMs+' ms\\n悬点 '+[s.motion.pivot.x,s.motion.pivot.y,s.motion.pivot.z].map(n=>n.toFixed(3)).join(', ')+'\\n槌心 '+[s.motion.head.x,s.motion.head.y,s.motion.head.z].map(n=>n.toFixed(3)).join(', ')+'\\n阿阙脚位 '+s.roots.npc.map(n=>n.toFixed(3)).join(', ')+' / '+s.roots.npcSource+'\\n完整人物宽 '+s.bodies.map(b=>b.fullFootWorld).join(' / ')+' world\\n移动组件含把手 '+(s.components.length+s.handles.length)+' · 新固定件 '+s.fixedComponents.length;
document.getElementById('risk').textContent='接触事件 '+contacts+'（每次重置最多一次）\\n'+(s.impact?'法向路径速度 '+s.impact.velocityWorldPerSecond.toFixed(3)+' world/s\\n入射设定30，回退设定−7.5；非受力求解\\n':'')+'返程未接线；姿态／支撑／剧情均未验收\\n'+s.diagnostics.join('\\n')+'\\n双臂可达：'+s.armDiagnostics.map(a=>a.reachable).join(' / ');}
function frame(now){if(last!==null&&running)moveTo(t+Math.min(50,Math.max(0,now-last)));last=now;frames++;requestAnimationFrame(frame)}
Object.defineProperty(window,'__BELL_HELD_REVIEW__',{get:snapshot});draw();requestAnimationFrame(frame);
</script></html>`;
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(resolve(out,'bell-held-v4-review.json'),JSON.stringify(packet,null,2)+'\n');fs.writeFileSync(resolve(out,'bell-held-v4-review.html'),html);
console.log(JSON.stringify({output:out,sourceBindings:sourceBindings.length,productionApproved:false}));
