import fs from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import ts from 'typescript';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = 'tasks/campaign-refactor/evidence/2026-12-01/';
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const sourceBindings = [], bound = path => { const bytes = fs.readFileSync(resolve(root, path)); sourceBindings.push({ path, sha256: createHash('sha256').update(bytes).digest('hex') }); return bytes; };
const profile = JSON.parse(bound(base + 'bell-character-profile-v6.json'));
const plan = JSON.parse(bound(base + 'direct-release-v6.json'));
assert.equal(plan.profileSource.sha256, sourceBindings[0].sha256);
const snippets = [];
for (const [name, path, deps] of [
  ['motion', 'tools/lib/bell-mechanism-study.mjs', {}],
  ['assembly', 'tools/lib/bell-assembly-study.mjs', { './bell-mechanism-study.mjs': 'motion' }],
  ['character', 'tools/lib/bell-character-profile.mjs', {}],
  ['release', 'tools/lib/bell-direct-release.mjs', { './bell-character-profile.mjs': 'character', './bell-mechanism-study.mjs': 'motion', './bell-assembly-study.mjs': 'assembly' }],
]) {
  const code = ts.transpileModule(bound(path).toString(), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  snippets.push(`const ${name}=(()=>{const exports={};const deps={${Object.entries(deps).map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}};const require=id=>{if(!(id in deps))throw Error(id);return deps[id]};${code};return exports})();`);
}
const packet = { kind: 'direct-lap-release-and-unified-character-candidate-review', profile, plan, sourceBindings,
  productionApproved: false, userReview: 'pending', artReview: 'pending', firstTimePlayers: 0,
  limits: ['First swing only; fast return, third low sweep, slot/pillar/send and key return are not stitched.',
    'Authoring/review UI, not player-controlled encounter, collision acceptance, force simulation or production art.'] };
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>钟楼 · 统一人物与直接释放</title>
<style>body{max-width:1440px;margin:auto;padding:20px;background:#e6decc;color:#2e332c;font:16px/1.65 system-ui,"Microsoft YaHei",sans-serif}a{color:#3b6860}h1{font-size:28px;margin:.5em 0}.notice{padding:12px 18px;background:#fbf2da;border-left:4px solid #ab6330}.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}button{font:inherit;padding:8px 12px;background:#3a5045;color:#faf4e6;border:0}input{width:100%}.views{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}canvas{width:100%;height:auto;background:#2a352f;display:block}figure{margin:0}figcaption{padding:6px 0}.info{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#faf2df;font:14px/1.65 monospace}#viewer:focus{outline:2px solid #668168}@media(max-width:850px){.views,.info{grid-template-columns:minmax(0,1fr)}body{padding:12px}}</style>
<a href="index.html">十章审阅包</a><h1>钟楼 · 同一人物，从怀中直接释放</h1>
<p class="notice">新v6动作候选，用户／美术待审。固定同一套骨长和有限体积；首摆从坐姿怀位出发，整段不升架、不移动悬点。足掌／坐面支持、碰撞与动作可读性须分别审阅。这里只播放首摆，尚未接成完整救援。</p>
<div class="controls"><button id="play">空格 播放／暂停</button><button id="reset">R 重置</button><button id="lap">怀中起手</button><button id="release">释放边界</button><button id="end">首摆末端</button><span id="phase"></span></div>
<label>审阅时间轴（左右键步进50ms；定位仅为审图操作）<input id="scrub" type="range" min="0" max="2600" step="1" value="0"></label>
<div id="viewer" tabindex="0" aria-label="统一角色直接释放三视图"><div class="views"><figure><figcaption>XY 俯视 · 位置与脚掌</figcaption><canvas id="xy" width="460" height="500"></canvas></figure><figure><figcaption>XZ 剖面 · 双臂与双腿</figcaption><canvas id="xz" width="460" height="500"></canvas></figure><figure><figcaption>YZ 剖面 · 怀位至楼梯首摆</figcaption><canvas id="yz" width="460" height="500"></canvas></figure></div></div>
<p>紫：固定骨长人物；金：同一槌／绳／槽／架；青：坐面与横木；灰：原环境与保留器物。透明矩形只是包络，实体用球、胶囊或盒体描述。</p>
<div class="info"><pre id="state"></pre><pre id="risks"></pre></div>
<p><a href="bell-direct-release-review.json">来源与候选数据</a> · <a href="bell-character-support-review.html">二维素材及旧支撑证据</a> · <a href="bell-held-v4-review.html">保留v4片段</a></p>
<script>${snippets.join('\n')}
const data=${JSON.stringify(packet).replaceAll('<', '\\u003c')},profile=character.compileBellCharacterProfile(data.profile),g=release.compileBellDirectRelease(data.plan,profile),S=profile.worldPerImage,view=document.getElementById('viewer'),scrub=document.getElementById('scrub');scrub.max=g.durationMs;
let t=0,running=false,last=null,frames=0,events=[];function setTime(next){const prev=t;t=Math.max(0,Math.min(g.durationMs,next));if(running&&prev<data.plan.releaseTimeMs&&t>=data.plan.releaseTimeMs)events.push({id:'release-crossed',timeMs:data.plan.releaseTimeMs});if(t>=g.durationMs)running=false;draw()}
function reset(){t=0;running=false;last=null;events=[];draw()}function toggle(){if(t>=g.durationMs){t=0;events=[]}running=!running;last=null;draw()}
function seek(value){running=false;last=null;setTime(value)}
for(const [id,fn]of [['play',toggle],['reset',reset],['lap',()=>seek(0)],['release',()=>seek(data.plan.releaseTimeMs)],['end',()=>seek(g.durationMs)]])document.getElementById(id).addEventListener('click',()=>{fn();view.focus()});
scrub.addEventListener('input',()=>seek(Number(scrub.value)));view.addEventListener('keydown',e=>{if(!['Space','KeyR','ArrowLeft','ArrowRight'].includes(e.code))return;e.preventDefault();if(e.repeat)return;if(e.code==='Space')toggle();else if(e.code==='KeyR')reset();else seek(t+(e.code==='ArrowLeft'?-50:50))});const pause=()=>{running=false;last=null;draw()};view.addEventListener('blur',pause);window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function paint(id,s){const canvas=document.getElementById(id),c=canvas.getContext('2d'),W=460,H=500,axes=id==='xy'?[0,1]:id==='xz'?[0,2]:[1,2],ranges=id==='xy'?[[-100,100],[-115,225]]:id==='xz'?[[-100,100],[230,580]]:[[-115,225],[230,580]],z=Math.min((W-40)/(ranges[0][1]-ranges[0][0]),(H-48)/(ranges[1][1]-ranges[1][0]));
 const project=p=>{const a=[(p[0]-949)*S,(p[1]-600)*S,p[2]];return[20+(a[axes[0]]-ranges[0][0])*z,id==='xy'?24+(a[axes[1]]-ranges[1][0])*z:H-20-(a[axes[1]]-ranges[1][0])*z]};
 c.fillStyle='#2a352f';c.fillRect(0,0,W,H);if(id!=='xy')for(const h of [240,248,280,320,420,560]){const y=H-20-(h-ranges[1][0])*z;c.strokeStyle='#a3b5a438';c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();c.fillStyle='#bdcab9';c.font='10px sans-serif';c.fillText('Z'+h,4,y-3)}
 function part(p,color,fill,body=false){const a=project(p.bounds.min),b=project(p.bounds.max);c.strokeStyle=color;c.fillStyle=fill;c.lineWidth=body?1.2:0.6;c.fillRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(.4,Math.abs(a[0]-b[0])),Math.max(.4,Math.abs(a[1]-b[1])));c.strokeRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(.4,Math.abs(a[0]-b[0])),Math.max(.4,Math.abs(a[1]-b[1])));
  if(body&&p.from&&p.to){c.strokeStyle=color;c.lineCap='round';c.lineWidth=2*p.radiusWorld*z;c.beginPath();c.moveTo(...project(p.from));c.lineTo(...project(p.to));c.stroke();c.lineCap='butt'}else for(const line of p.lines??[]){c.lineWidth=1;c.beginPath();c.moveTo(...project([line[0].x,line[0].y,line[0].z]));c.lineTo(...project([line[1].x,line[1].y,line[1].z]));c.stroke()}
  if(p.center&&p.radiusWorld){c.fillStyle=body?color:fill;c.beginPath();c.arc(...project([p.center.x,p.center.y,p.center.z]),p.radiusWorld*z,0,Math.PI*2);c.fill();c.stroke()}}
 for(const p of s.staticComponents)part(p,'#9cafa43b','#9cafa408');for(const p of s.supportComponents)part(p,'#75bdb45c','#75bdb410');for(const p of s.components)part(p,'#d8b35c88','#d8b35c0a');for(const p of s.character.components)part(p,'#d9b0df','#d9b0df17',true);
 const h=s.motion.head;c.fillStyle='#e1bd70';c.beginPath();c.arc(...project([h.x,h.y,h.z]),20*z,0,Math.PI*2);c.fill();c.strokeStyle='#4d3c2e';c.stroke();}
function snapshot(){const s=release.sampleBellDirectRelease(g,t);return{ready:true,timeMs:t,running,frames,events:structuredClone(events),durationMs:g.durationMs,phase:s.phase,profileId:s.character.profileId,dimensions:s.character.dimensionsWorld,root:s.character.root,limbs:s.character.limbs,targetsReachable:s.character.targetsReachable,head:s.motion.head,pivot:s.motion.pivot,grip:s.grip,support:s.supportDiagnostics,diagnostics:s.diagnostics,movingIds:s.components.map(p=>p.id),staticIds:s.staticComponents.map(p=>p.id),supportIds:s.supportComponents.map(p=>p.id),productionApproved:false,independentFirstSwingOnly:true}}
function draw(){const s=release.sampleBellDirectRelease(g,t);for(const id of ['xy','xz','yz'])paint(id,s);scrub.value=t;document.getElementById('phase').textContent=s.phase+' · '+t.toFixed(0)+'ms'+(running?' · 播放':' · 暂停');
 document.getElementById('state').textContent='统一profile '+s.character.profileId+'\\n双臂 '+profile.dimensions.upperArm+' + '+profile.dimensions.forearm+'；双腿 '+profile.dimensions.upperLeg+' + '+profile.dimensions.lowerLeg+' world\\n完整移动预留 '+profile.movementFullSizeWorld+' world\\n目标可达 '+s.character.targetsReachable+'\\n槌心 '+[s.motion.head.x,s.motion.head.y,s.motion.head.z].map(n=>n.toFixed(3)).join(', ')+'\\n悬点 '+[s.motion.pivot.x,s.motion.pivot.y,s.motion.pivot.z].map(n=>n.toFixed(3)).join(', ')+'\\n移动件 '+s.components.length+'；固定件 '+s.staticComponents.length;
 document.getElementById('risks').textContent='坐面接触 '+s.supportDiagnostics.seat.geometricContact+'\\n足掌支持 '+s.supportDiagnostics.feet.map(f=>f.geometricContact).join(' / ')+'\\n新骨架不继承v5握柄证书；完整碰撞仍需独立复核\\n'+s.diagnostics.map(d=>typeof d==='string'?d:JSON.stringify(d)).join('\\n')+'\\n仅首摆候选；用户／美术待审；首次玩家0/5';}
function frame(now){if(last!==null&&running)setTime(t+Math.min(50,Math.max(0,now-last)));last=now;frames++;requestAnimationFrame(frame)}Object.defineProperty(window,'__BELL_DIRECT_RELEASE__',{get:snapshot});draw();requestAnimationFrame(frame);
</script></html>`;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(resolve(out, 'bell-direct-release-review.json'), JSON.stringify(packet, null, 2) + '\n');
fs.writeFileSync(resolve(out, 'bell-direct-release-review.html'), html);
console.log(JSON.stringify({ output: out, sourceBindings: sourceBindings.length, productionApproved: false }));
