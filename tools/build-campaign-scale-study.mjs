import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import sharp from 'sharp';

// Human spatial review only. Display source pixels and existing actor measurements;
// never infer walkability, run combat, or write approvals / production data.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceBindings = [];
async function readBound(path) {
  const bytes = await readFile(resolve(root, path));
  sourceBindings.push({ path, sha256: sha(bytes) });
  return bytes;
}
async function config(path) {
  const source = (await readBound(path)).toString('utf8');
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  new Function('exports', result.outputText)(exports);
  return exports;
}
const { ANIMATION_CONFIG } = await config('src/config/animation-config.ts');
const { PLAYER_CONFIG } = await config('src/config/player-config.ts');
const { CAMERA_CONFIG } = await config('src/config/camera-config.ts');
const { FEEL_CONFIG } = await config('src/config/feel-config.ts');
const { WEAPON_REGISTRY, STARTING_WEAPON_ID } = await config('src/config/weapon-config.ts');
const { CARD_CATALOG } = await config('src/config/card-config.ts');
// Bind the semantics behind the drawn rulers as well as their numeric config.
for (const path of ['src/gameplay/animation/action-choreography.ts', 'src/gameplay/animation/fighter-avatar.ts',
  'src/gameplay/collision/move-resolver.ts', 'src/gameplay/collision/attack-sector.ts',
  'src/gameplay/environment/hazard-field.ts', 'src/gameplay/cards/card-run.ts']) await readBound(path);
const battle = (await readBound('src/scenes/battle-scene.ts')).toString('utf8');
const radiusMatch = /^const PLAYER_RADIUS = (\d+);$/m.exec(battle);
const enemyRadiusMatch = /^const ENEMY_RADIUS = (\d+);$/m.exec(battle);
if (!radiusMatch || !enemyRadiusMatch || !battle.includes('makeMoveResolver({ x: PLAYER_RADIUS, y: PLAYER_RADIUS }, this.obstacles)')) {
  throw new Error('Recheck movement size in BattleScene before rebuilding scale study');
}
const spritePath = 'public/art/actors/player/sheet-transparent.png';
const spriteBytes = await readBound(spritePath);
const spriteMeta = await sharp(spriteBytes).metadata();
if (spriteMeta.width !== 512 || spriteMeta.height !== 512) throw new Error('Recheck actor sheet frame layout');
const url = path => relative(out, resolve(root, path)).replaceAll('\\', '/');
const maps = [];
for (const version of ['v13', 'v14', 'v15', 'v16', 'v17', 'v18', 'v19', 'v20']) {
  const recordDate = version === 'v20' ? '2026-12-01' : '2026-11-29';
  const recordPath = `tasks/campaign-refactor/evidence/${recordDate}/blood-night-${version}-result.json`;
  const record = JSON.parse(await readBound(recordPath));
  const bytes = await readBound(record.source), meta = await sharp(bytes).metadata();
  if (sha(bytes) !== record.sha256 || meta.width !== record.width || meta.height !== record.height) throw new Error('Image record mismatch');
  maps.push({ version, url: url(record.source), source: record.source, sha256: record.sha256, width: meta.width, height: meta.height,
    role: version === 'v13' ? '保留屋顶的外观候选' : version === 'v14' ? '开顶地面研究（密纹／伪字待修）'
      : version === 'v15' ? '内层纹理修订（两柱丢失／书架缩短）'
      : version === 'v16' ? '局部恢复尝试（柱位／书架足迹漂移）'
      : version === 'v17' ? '从v14单独清理书架伪字（仍有密网格）'
      : version === 'v18' ? '从v17疏化地板（院心／下平台铺地范围额外变化）'
      : version === 'v19' ? '修正三处超区铺地（南院两侧仍残留）'
      : '南院两侧清纹（中央带规整化／非目标屋面重画待审）', productionApproved: false });
}
const avatar = ANIMATION_CONFIG.avatar;
const lightStepMultiplier = CARD_CATALOG.find(card => card.id === 'light-step')?.effect.moveMultiplier;
if (!Number.isFinite(lightStepMultiplier)) throw new Error('Recheck light-step movement modifier');
const lightStepMoveSpeed = Number((PLAYER_CONFIG.baseMoveSpeed * lightStepMultiplier).toFixed(6));
const values = { framePx: avatar.frameSizePx, feetYPx: avatar.feetYPx, displayScale: avatar.displayScale,
  movementHalfSize: Number(radiusMatch[1]), combatTargetRadius: Number(radiusMatch[1]),
  enemyTargetRadius: Number(enemyRadiusMatch[1]), lightStepMoveSpeed,
  baseMoveSpeed: PLAYER_CONFIG.baseMoveSpeed, dodgeDistance: PLAYER_CONFIG.dodge.speed * PLAYER_CONFIG.dodge.activeFrames / 60,
  dashDistance: PLAYER_CONFIG.dash.speed * PLAYER_CONFIG.dash.activeFrames / 60,
  weapon: { id: STARTING_WEAPON_ID, reach: WEAPON_REGISTRY[STARTING_WEAPON_ID].reach,
    arcDegrees: WEAPON_REGISTRY[STARTING_WEAPON_ID].attackArcDegrees, name: WEAPON_REGISTRY[STARTING_WEAPON_ID].displayName },
  viewport: CAMERA_CONFIG.viewport, cameraZoom: FEEL_CONFIG.depth.zoom };
const packet = { kind: 'unapproved-spatial-scale-study', date: '2026-12-01', maps, sprite: { source: spritePath, url: url(spritePath), sha256: sha(spriteBytes) },
  values, sourceBindings, worldWidths: [4096, 6144, 8192], worldSelectedOrApproved: false,
  anchors: [{ id: 'gate', label: '南山门门下', x: 624, y: 1027 }, { id: 'archive', label: '藏经楼长室', x: 184, y: 580 },
    { id: 'bell', label: '钟楼半层平台', x: 949, y: 579 }, { id: 'temple', label: '正殿柱间', x: 625, y: 260 }],
  anchorMeaning: 'Manually chosen inspection centers in source-image pixels; never spawns or validated walkable points.',
  rulerSemantics: {
    actors: 'Both A and B are player-sized reference markers; B is not an enemy hit-test proxy.',
    movementAndHazard: 'Feet-centered AABB; the melee reference circle does not replace the environment hazard AABB.',
    melee: 'Center distance <= reach + targetRadius, AND target-center angle <= arcDegrees / 2. No circle-sector intersection test is drawn or executed.',
    camera: 'Fixed inspection center with nominal viewport/zoom only; no follow, lookahead, deadzone, bounds clamp or HUD occlusion.',
  },
  productionApproved: false, collisionVerified: false, runtimeVerified: false, userReview: 'pending', artReview: 'pending' };
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>血夜 · 室内与尺度审阅</title>
<style>:root{font-family:system-ui,"Microsoft YaHei",sans-serif;line-height:1.6;color:#1b1712;background:#e7dfcc}body{max-width:1320px;margin:auto;padding:24px}h1{font-size:30px;margin:8px 0}a{color:#375957}.controls{display:flex;flex-wrap:wrap;gap:16px;margin:20px 0}label{display:flex;flex-direction:column;gap:4px}select,button{font:inherit;padding:8px;background:#f7f1e4;border:1px solid #9f927a;color:inherit}canvas{display:block;width:100%;height:auto;outline:1px solid #9f927a;background:#e7dfcc;touch-action:none}canvas:focus-visible{outline:3px solid #375957}.note{color:#783b26;font-weight:600}.stats{white-space:pre-wrap;font-variant-numeric:tabular-nums;background:#f7f1e4;padding:14px}code{overflow-wrap:anywhere}li{margin:7px 0}details{margin:20px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}@media(max-width:600px){body{padding:16px}h1{font-size:24px}.controls{gap:10px}}</style>
<p><a href="index.html">返回地图审阅包</a> · M01 / 未批准空间方案</p><h1>把角色放到室内，再看地图尺度</h1>
<p>比较外观 v13 与开顶候选 v14–v20。v15 丢柱、v16 移柱和缩架；v17 单独清理书架伪字，v18 减纹却新增三处超范围石缝；v19 修正东院和T平台，v20 单独处理南院两侧残留。最新版本不代表优选或通过，全部待人类审阅。选择建筑与假设世界范围，观察现有身体帧、脚部边界与刀程占多少空间。各版原始 PNG 不变，这里只改变显示比例；生成器改动过目标区域外的像素，不能据此宣布版本间精确配准。</p>
<p class="note">这是一把可移动的量尺。没有碰撞、楼层、机关、战斗或遮挡逻辑；标记能穿过一切。显示位置不是出生点，切换尺寸不会批准世界范围。</p>
<div class="controls"><label>查看图像<select id="map"><option value="v15">v15 · 减纹但丢柱</option><option value="v14">v14 · 内层初稿</option><option value="v13">v13 · 屋顶外观</option><option value="v16">v16 · 恢复仍漂移</option><option value="v17">v17 · 单独清理书架伪字</option><option value="v18">v18 · 减纹但铺地越出目标区</option><option value="v19">v19 · 南院石缝仍残留</option><option value="v20">v20 · 单独清除南院两侧石缝</option></select></label>
<label>假设正方形世界边长<select id="world"><option>4096</option><option>6144</option><option>8192</option></select></label>
<label>查看位置<select id="anchor">${packet.anchors.map(p => `<option value="${p.id}">${p.label}</option>`).join('')}</select></label>
<label>旧样板相机参考<select id="zoom"><option value="explore">探索 ${values.cameraZoom.explore}</option><option value="combat">战斗 ${values.cameraZoom.combat}</option></select></label>
<label>量尺朝向<select id="facing"><option value="north">向北</option><option value="east">向东</option><option value="south">向南</option><option value="west">向西</option></select></label>
<button id="reset">重置两个人物量尺</button></div>
<canvas id="stage" width="${values.viewport.width}" height="${values.viewport.height}" tabindex="0" aria-label="仅用于尺度审阅的地图与两个人物量尺"></canvas>
<p>点击图面放置 A；按住 Shift 点击放置 B。方向键把 A 每次移动 10 世界单位，R 重置。绿方框是 ${2 * values.movementHalfSize}×${2 * values.movementHalfSize} 脚部 AABB，供移动阻挡和环境机关受击参考；蓝色虚线圆仅表示近战目标半径 ${values.combatTargetRadius}。赭色扇形是${values.weapon.name}刀程 ${values.weapon.reach}／全角 ${values.weapon.arcDegrees}° 的无修正参考，圆与扇形相交不等于命中。黑色十字是逻辑脚点。A、B 都是玩家规格量尺，B 不代表敌人判定体，均始终显示在最上面。</p>
<div id="stats" class="stats" aria-live="polite">正在加载原图…</div>
<details><summary>怎样理解量尺与尚未实现的内容</summary><ul>
<li>身体帧为 ${values.framePx}×${values.framePx}，按 ${values.displayScale} 显示，脚部原点在帧内 (${values.framePx / 2}, ${values.feetYPx})。${values.framePx * values.displayScale} 的帧宽包含透明边，不是身体碰撞宽。这里不绘独立武器图片，也不模拟动作位移、残影或完整判定。</li>
<li>现有近战几何先要求中心距 ≤ 刀程＋目标半径，再要求目标中心夹角 ≤ 全角的一半（当前 ${values.weapon.arcDegrees / 2}°）；目标半径不会扩张角度边界。对旧敌人半径 ${values.enemyTargetRadius}，当前${values.weapon.name}的径向中心距上限为 ${values.weapon.reach + values.enemyTargetRadius}，还需满足夹角、生效帧等条件。蓝圆表示玩家半径 ${values.combatTargetRadius}，不应拿它代替旧敌人半径；环境机关受击使用绿方框，且本页不执行任何命中判定。</li>
<li>无心诀旧玩家基础行走为 ${values.baseMoveSpeed} 世界单位/秒；仅装备“轻身”产生 ${lightStepMultiplier} 倍行走修正时为 ${values.lightStepMoveSpeed}。闪避名义直线位移 ${values.dodgeDistance}，冲刺斩 ${values.dashDistance}。实际碰撞、加速与招式仍由游戏决定，量尺不会执行这些行为。旧空间灰盒与无碰撞切片实验的 260 是另一速度来源。</li>
<li>此处只按设计视口和 zoom 显示固定查看中心；没有实际相机跟随、前看、死区、世界边界钳制或 HUD 遮挡。所列视野是名义矩形，不证明交手时的信息可见性。</li>
<li>4096、6144、8192 都是假设范围，不是合格选项清单。需要完整接近／返程、角色动作、楼层连接及镜头实测才能确定世界尺寸。</li>
<li>v14／v15 的地面是新设计，未证明原屋顶足迹内能容纳四场。钟楼只有平台与梯段草图，缺入口层、楼板开洞和动态横木／槌；藏经楼缺门窗与沟的邻接。藏经楼超出原屋顶的地面范围与院心铺地变化仍待审，纹理修订没有批准这些变化。原 r2 的院内场地不能转作室内战场。</li>
<li>当前底图烘焙着屋顶。只隐藏同一屋顶的提取副本不会显露室内地面；新的地面／屋顶分层方案须另作配准、等效像素与运行测试，16 色图＋16 二值遮罩的既定交付门槛保留。</li>
</ul><p><a href="../evidence/2026-11-29/interior-grounding-review.md">室内制作审计</a> · <a href="../evidence/2026-11-29/spatial-scale-source-audit.md">源码量尺审计</a> · <a href="scale-study.json">参数与来源指纹</a></p></details>
<script id="study-data" type="application/json">${JSON.stringify(packet).replaceAll('<', '\\u003c')}</script><script>
const data=JSON.parse(document.getElementById('study-data').textContent),v=data.values,c=document.getElementById('stage'),ctx=c.getContext('2d');
const ids=['map','world','anchor','zoom','facing'],control=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
const images=new Map(),sprite=new Image();let actorA,actorB,ready=false;
const facing={north:{row:3,angle:-Math.PI/2},east:{row:2,angle:0},south:{row:0,angle:Math.PI/2},west:{row:1,angle:Math.PI}};
const selection=()=>({map:data.maps.find(m=>m.version===control.map.value),world:Number(control.world.value),anchor:data.anchors.find(p=>p.id===control.anchor.value),zoom:v.cameraZoom[control.zoom.value]});
function reset(){const s=selection();actorA={x:s.anchor.x,y:s.anchor.y};actorB={x:s.anchor.x+110*s.map.width/s.world,y:s.anchor.y};draw();}
function draw(){if(!ready)return;const s=selection(),scale=s.world/s.map.width,z=s.zoom,px=scale*z;
 ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#e7dfcc';ctx.fillRect(0,0,c.width,c.height);
 const ox=c.width/2-s.anchor.x*px,oy=c.height/2-s.anchor.y*px;ctx.drawImage(images.get(s.map.version),ox,oy,s.map.width*px,s.map.height*px);
 const actors=[['A',actorA],['B',actorB]],dir=facing[control.facing.value];
 for(const [label,a] of actors){const x=ox+a.x*px,y=oy+a.y*px,f=v.framePx,display=f*v.displayScale*z;
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,0,dir.row*f,f,f,x-display/2,y-v.feetYPx*v.displayScale*z,display,display);ctx.restore();
 ctx.strokeStyle='#277356';ctx.lineWidth=2;ctx.strokeRect(x-v.movementHalfSize*z,y-v.movementHalfSize*z,2*v.movementHalfSize*z,2*v.movementHalfSize*z);
 ctx.save();ctx.setLineDash([4,3]);ctx.strokeStyle='#326c9a';ctx.beginPath();ctx.arc(x,y,v.combatTargetRadius*z,0,2*Math.PI);ctx.stroke();ctx.restore();
 const half=v.weapon.arcDegrees*Math.PI/360;ctx.strokeStyle='#b87920';ctx.fillStyle='#b8792018';ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,v.weapon.reach*z,dir.angle-half,dir.angle+half);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.strokeStyle='#1b1712';ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();
 ctx.fillStyle='#1b1712';ctx.font='bold 20px sans-serif';ctx.fillText(label,x+v.movementHalfSize*z+5,y+5);}
 ctx.strokeStyle='#375957';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(24,c.height-34);ctx.lineTo(24+100*z,c.height-34);ctx.stroke();ctx.font='16px sans-serif';ctx.fillStyle='#1b1712';ctx.fillText('100 世界单位',24,c.height-46);
 document.getElementById('stats').textContent=s.map.version+' · '+s.map.role+' · '+s.map.width+'²原图\\n假设世界 '+s.world+'²；1图像像素 = '+scale.toFixed(4)+'世界单位；参考相机 '+z+'\\n脚部方框边长 '+(2*v.movementHalfSize/scale).toFixed(2)+' 图像像素；刀程 '+(v.weapon.reach/scale).toFixed(2)+'；完整身体帧宽 '+(v.framePx*v.displayScale/scale).toFixed(2)+'（含透明边）\\nA 原图像素 ('+actorA.x.toFixed(2)+', '+actorA.y.toFixed(2)+')；B ('+actorB.x.toFixed(2)+', '+actorB.y.toFixed(2)+')\\n此视窗名义覆盖约 '+(c.width/z).toFixed(1)+' × '+(c.height/z).toFixed(1)+' 世界单位；页面可能按屏幕宽度整体缩小。未验证碰撞、出生或可达。';
 window.__SCALE_STUDY__={ready:true,map:s.map.version,world:s.world,scale,zoom:z,actorA:{...actorA},actorB:{...actorB},productionApproved:false,physics:false};}
for(const id of ids)control[id].addEventListener('change',()=>id==='anchor'?reset():draw());document.getElementById('reset').addEventListener('click',reset);
c.addEventListener('pointerdown',e=>{if(!ready)return;const s=selection(),r=c.getBoundingClientRect(),px=s.world/s.map.width*s.zoom;const a={x:s.anchor.x+((e.clientX-r.left)*c.width/r.width-c.width/2)/px,y:s.anchor.y+((e.clientY-r.top)*c.height/r.height-c.height/2)/px};if(e.shiftKey)actorB=a;else actorA=a;c.focus();draw();});
c.addEventListener('keydown',e=>{if(!ready)return;const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(e.key.toLowerCase()==='r'){reset();e.preventDefault();return;}if(!d)return;e.preventDefault();const s=selection(),step=10*s.map.width/s.world;actorA.x+=d[0]*step;actorA.y+=d[1]*step;draw();});
const load=(img,url)=>new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error('加载失败: '+url));img.src=url;});
Promise.all([...data.maps.map(m=>{const img=new Image();images.set(m.version,img);return load(img,m.url)}),load(sprite,data.sprite.url)]).then(()=>{ready=true;reset()}).catch(e=>{document.getElementById('stats').textContent=e.message;console.error(e)});
</script></html>`;
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'scale-study.json'), JSON.stringify(packet, null, 2) + '\n');
await writeFile(resolve(out, 'scale-study.html'), html);
console.log(JSON.stringify({ output: relative(root, out), maps: maps.map(m => m.version), sourceBindings: sourceBindings.length, productionApproved: false }));
