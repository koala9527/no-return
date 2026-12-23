# 多边形生产门槛：独立只读审查

日期：2026-11-28（Asia/Shanghai）。范围：`tools/campaign-production-gate.mjs`、`tests/tools/campaign-production-gate.test.mjs`、本目录 README / final-verification / candidate-audit；对照 `src/gameplay/level/campaign-occlusion.ts`。只新增本文件，不改实现、测试、原图、遮罩、索引、审批或其他证据，不提交，不使用 Computer Use、桌面或浏览器。

**审查结论：发现 1 项会误拒运行时合法资料的问题（P2），以及 1 项新分析函数的接口兼容问题（P3）。本次覆盖内未发现多边形像素归属算法产生 false PASS，也未发现新增分支绕过 pending / candidate 或人类审批门槛。建议修复深度锚上端点并补回归测试，再认定 gate 与运行时的深度范围一致。**

已有记录的 **98/98 通过**是主线程保存的测试结果，本次没有重跑。本次额外执行：12×8 非方图的 3 组几何、288 个像素位置与实际运行时提取器对照，差异为 0；7 个全内存 gate 定点案例；零白像素、黑区重叠及字节数组类型小复现；当前真实 pending manifest 的只读检查。复现命令退出码 0，含预期拒绝结果，不能解释为生产通过。

**当前真实候选仍为 `technical=passed / production=waiting / issues=43`，M01–M04 均 waiting。user/art 审批仍 pending；本报告不产生审批，不替代美术或运行验收。**

## 1. [P2] 深度锚上端点被误作半开地图内点，拒绝运行时合法的底边锚

位置：[gate 校验](C:/Code/no-return/tools/campaign-production-gate.mjs:330)、[运行时输入校验](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:95)、[世界 Y 换算](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:143)。测试对照：[runtimeOwnerAt 固定像素锚](C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:495)。

运行时接受 `0 <= depthAnchorY <= map.height`，这里是**母图像素 Y**；它输出 `world.y + world.height * (pixelY / map.height)`。README 的双向换算公式正确，但 gate 要求世界锚 `< world.y + world.height`，丢掉运行时允许的上端点。深度锚表示排序分界，可以落在建筑/前景底边；它不等同必须处于半开可行走矩形内的 NPC 出生点。没有在本轮规范中找到要求额外排除底边的依据。

精确复现使用原正向夹具，转换为多边形分区，**只改变首组锚并在内存同步原有下游哈希绑定**。world 为 `{x:40,y:80,width:800,height:800}`，母图 8×8，遮罩归属不变：

| gate 世界 Y | 转为运行时像素 Y | 运行时输出世界 Y | gate 结果 |
| ---: | ---: | ---: | --- |
| 80 | 0 | 80 | passed，issues=[] |
| 480 | 4 | 480 | passed，issues=[] |
| 879.75 | 7.9975 | 879.75 | passed，issues=[] |
| **880** | **8** | **880** | **waiting：Occlusion depth anchor is outside world bounds** |

最后一行实际有非空前景裁片，非空跑；拒绝发生在 ownership 统计之前，`maskOwnership=not-run`，继而使 runtime plan/coverage 等待。此项是原 gate 的范围检查沿用到新多边形分支后的兼容缺口，**不是声称多边形提交才首次引入该比较式**。已有 448 项像素位置对照把每个组的运行时锚固定为 4，不能覆盖这一差异。

建议：仅对遮挡深度锚统一为闭区间 `world.y <= anchor <= world.y + world.height`；不放宽路线/出生的边界检查。增补非零 world.y、非单位比例、上下端点、小数内部值、负值/超上界/非有限值的转换与 gate 对照。若项目确实另有禁止底边锚的生产要求，应先明确该要求及理由，并同步运行时与文档；目前不能声称二者范围等价。

## 2. [P3] 新纯函数拒绝运行时接受的 Uint8ClampedArray

位置：[新函数编码检查](C:/Code/no-return/tools/campaign-production-gate.mjs:154)、[运行时字节数组判断](C:/Code/no-return/src/gameplay/level/campaign-occlusion.ts:170)；现有运行时单测也使用该类型：[mask fixture](C:/Code/no-return/tests/unit/level/campaign_occlusion_test.ts:16)。

新函数只接受 `mask.pixels instanceof Uint8Array`；`Uint8ClampedArray` 不是其子类。将同一 8×8、仅 `(0,0)` 为白的合法单通道缓冲作为 clamped 数组传入，新函数抛 `Invalid single-channel mask byte length or encoding`，实际运行时返回 owner `roof`；复制为 `new Uint8Array(clamped)` 后新函数正常统计 1 个白点。

影响范围仅是新导出的分析 API 与运行时数据复用。**当前 gate 的 PNG 解码得到 Buffer，候选审计也使用 Buffer，因此本次没有观察到文件/CLI 因此误拒**。建议像运行时一样接受两种一字节数组并保留严格 0/255 检查，或明确函数契约仅接收 Uint8Array/Buffer，并要求调用方做不改像素值的类型转换。补一个两种类型同内容的对照即可；不需要放宽为普通 number[]。

## 归属语义与生产状态核对

| 项目 | 观察与结论 | 本次覆盖边界 |
| --- | --- | --- |
| 像素中心 | gate 与实际运行时均取 `(x+0.5,y+0.5)`，使用完全相同的半开奇偶射线表达式；没有角点取样、epsilon、扩边或删除边缘白点。 | 读代码；本次 288 点非方图对照，主线程另存 448 点。 |
| bbox 加速 | 新分支从 polygon 顶点导出候选范围，`ceil(left-0.5)` / `floor(right-0.5)` 包含可能的像素中心；最终仍由 polygon 判定。旧 `pixelBounds` 不参与多边形成员或裁剪。 | 检查源码及已有无 bbox / stale bbox 测试；本次缺失 polygon 配合法 bbox 仍拒绝。 |
| 边界、非凸和小数 | 左/上包含、右/下排除的矩形示例与源码一致；斜边由奇偶表达式决定。非凸缺口没有退化成 bbox。 | 本次加入 0.1/0.2/2.7 等非二进制精确小数、斜边和 12×8 尺寸；不是任意浮点/所有拓扑的穷举证明。 |
| 重叠 | 只在实际白像素处计 owner，计数饱和为 2 仍足以判断“超过一个”；全图扫描累积数量，示例截到 8 个不削弱拒绝。 | 白点重复已有集成拒绝测试；本次只在黑区重叠正确返回 0 重复。 |
| 零白像素 / 零像素组 | 全黑图技术计数全零；运行时返回空裁片数组。额外组仅覆盖黑区，不应凭多边形相交就判重复，也不应要求每个 tile 每个组都有白点。 | 本次确认有效非空组列表的全黑图和黑区重叠；没有把这些技术结果算作生产批准。 |
| 空组列表 | helper 的 stable-ID 非空要求比通用 runtime 严格；runtime 的全黑 tile 可以传 `[]`。生产 pilot 现有协议要求 roof/canopy/wall-edge，因而该差异本身不能当作生产误拒。 | 新函数若未来作为通用 runtime 审计 API 使用，需明确它仍沿用生产组列表约束。 |
| 几何合法性 | 有限、图内顶点及非零有符号鞋带面积检查与当前 runtime 的设计相符；缺 polygon 不回退 bbox；单环允许非凸。 | 不宣称支持多环/洞或完整自交拓扑验证。运行时同样拒绝零有符号面积的蝴蝶形。 |
| 深度单位 | README 的世界 Y ↔ 母图像素 Y 公式正确，平移和比例内部值复现一致。新纯函数明确不检深度。 | 除 P2 上端点问题外，未发现公式错误；目前没有生产加载器把 gate group JSON 自动接到 runtime，不能直接传同名世界锚。 |
| 候选及审批 | 新分支仅设置 `maskOwnership.status`，不会删掉 M01–M04 已收集问题；总体 passed 仍要求 `issues.length===0`。人类审批和 group `status=production` 检查仍在。 | 实测多边形全归属 + pending user 审批仍 waiting；candidate group record 仍 waiting；真实 pending 清单 43 项问题。 |

全黑图的技术计数为零是与运行时一致的正确语义。另一个独立限制是：当前 `requiredOcclusionTypes` 只验证组的 type 声明，运行报告检查的是覆盖 ID 与非空 observed/evidence，不证明每种 type 实际提取过非零前景。因此本报告**不把“白点归属统计通过”解释成 roof/canopy/wall-edge 实际遮挡演示完成**。若要机器核验每类真实出现，应由明确的生产覆盖规则约束相关组的计数和运行观测，不能粗暴拒绝合法的空 tile 或备用空组。本轮未伪造全黑生产报告来声称真实资产已通过。

哈希绑定、人类类型字段和 origin 记录引用能防旧资料串用，不能证明记录内容真实或身份可信；该信任边界在 gate 注释中已有说明。合成 fixture 的 passed 仅用于对照控制流；本报告未把它当作人类审批真实性证明，也未发现当前未批准候选可直接通过。

## 既有证据核对与覆盖限制

- [README](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/README.md)、[final-verification](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/final-verification.json)、[candidate-audit](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/candidate-audit.json) 的结论互相一致：旧 68 项保留、现共 98 项；4K 候选 521,216 白点、1,228 未归属、0 重复，16 tile 中 8 个提取拒绝，审计退出码 1，production waiting。
- 本轮逐字节核对 final-verification 的 13 个 `files` 记录及 candidate-audit 的 4 个 `sources` 记录，共 **17 次哈希比较全部匹配**。因此引用的源码、测试、审计脚本、原候选输入与保存证据仍是同一版本。没有重跑 4K 审计，也没有把其历史 stdout 当作本轮执行。
- 审计脚本在内存导出实际 runtime 的 `containsPixel` 作全图计数，另对未过滤原始 tile 调用公开提取器；没有用 gate 自己的算法当唯一 oracle，没有调用 `trimNearestNeighborFringe()`。`production.waiting` 是该技术审计明确固定的分类，不等同完整 gate 已运行；本轮另执行 pending manifest 获得真实 gate waiting 结果。
- 已有几何对照覆盖中心共享边、对角线、非凸、图边/tile 边、反向顶点、重复闭合点及 14 种非法输入。未见其测试注册被删除；本次只读核对测试主体与保存日志，不复跑整个测试集。
- 当前新增测试没有深度端点转换断言，runtime oracle 强制 `depthAnchorY:4`；没有 helper 的 ClampedArray 接口对照，也没有多边形模式零白像素/纯黑相交的显式正向测试。本轮小复现补了观察，不修改测试文件。
- 测试和小复现使用合成不透明色像素，不能覆盖真实画面的透明 alpha、视觉边缘、深度前后切换、脚底 Y、角色读招、碰撞、出生、主支路或动态机关。没有浏览器或游戏运行。
- 多边形/计数算法的结果与 runtime 的一致性不代表任意复杂单环、自交、极端坐标、资源耗尽或所有输入格式均已验证。本轮无性能/大输入压力测试。

## 固定版本

行号与结论绑定下列实际读取的 SHA-256。报告完成前再次核对这些输入，结果记录在文末。

| 文件 | SHA-256 |
| --- | --- |
| tools/campaign-production-gate.mjs | `ee9c858f38e99e07e6c1a147b5627a7373a7e2b40f7af004b339ea605fbda272` |
| tests/tools/campaign-production-gate.test.mjs | `500c79d897438a01bac26b4fdf84e1d20090522fe99f4d4ec7a7e2bd3a0af01a` |
| src/gameplay/level/campaign-occlusion.ts | `1ca29a1e8d2d3f3442d3f6e606b8720ff9936e7107f67fad9ba7ae41dafa0e39` |
| polygon-gate/README.md | `a31cfa0ad15e39c90125887a53a764e7fdba6d884127c9056dc560aa0becf384` |
| polygon-gate/final-verification.json | `0423582482223d01a9033a7d36e841df6a845c2ca82cdc643e59c59765c363b3` |
| polygon-gate/candidate-audit.json | `bf5b078b616d9ece2fa61c2f3870797d7b725ace5fca60bfb446e20c61f64cc2` |
| polygon-gate/audit-candidate.mjs | `917e8f8d6bbcc1aa78dc5e6830950a866f618f2aca5bf13604b7fda5fdf1e3ee` |

## 定点复现方法

没有复跑 98 项 gate 测试、全套 Jest、构建或 4K candidate audit。下方复现只运行小图与少量 gate 分支；原测试文件仅提取 `fixture` 定义，不注册任何测试。VM 内把 `node:fs/promises` 替换为内存 Map，夹具的生成、更新、导出、验证都留在内存，实际 gate、map-pipeline 和 Sharp 算法保持原样。运行时 TS 在内存转译加载，不输出磁盘 JS。末尾单独调用真实当前 pending manifest 的只读 gate，以核对候选仍不能通过。

执行方式：在仓库根目录把下面 JavaScript 经 stdin 传给 `node --experimental-vm-modules --input-type=module`。以下代码同时是本轮实际执行输入；stdout、stderr 和退出码在文末逐字记录。外层记录器只把这些结果追加到本文件。

```javascript
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname, join, basename, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { analyzePolygonMaskOwnership, checkManifest } from './tools/campaign-production-gate.mjs';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const source = await readFile('src/gameplay/level/campaign-occlusion.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const { extractTileOcclusion } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const world = { x: 40, y: 80, width: 800, height: 800 };
function extractPoint(groups, x, y, width = 8, height = 8, clamped = false) {
  const w = width / 4, h = height / 4;
  const tile = { row: Math.floor(y / h), col: Math.floor(x / w), width: w, height: h };
  const pixels = clamped ? new Uint8ClampedArray(w * h) : new Uint8Array(w * h);
  pixels[(y % h) * w + x % w] = 255;
  return extractTileOcclusion({ width, height, worldBounds: world },
    { ...tile, channels: 4, pixels: new Uint8Array(w * h * 4).fill(255) }, { ...tile, pixels }, groups);
}
const rect = (x, y, r, b) => [[x,y],[r,y],[r,b],[x,b]];
const polygons = [
  [rect(0,0,3.5,8), rect(3.5,0,12,8)],
  [[[0.1,0.2],[11.9,0.2],[11.9,2.7],[4.1,2.7],[4.1,7.8],[0.1,7.8]], rect(5.2,3.1,11.8,7.9)],
  [[[0.1,0.2],[11.9,0.2],[11.9,7.8]], [[0.1,0.2],[11.9,7.8],[0.1,7.8]]],
];
let comparisons = 0;
for (const list of polygons) {
  const groups = list.map((polygon, i) => ({ id: `shape-${i}`, polygon, depthAnchorY: 4 }));
  for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) {
    const pixels = new Uint8Array(96); pixels[y * 12 + x] = 255;
    const r = analyzePolygonMaskOwnership({ width: 12, height: 8, pixels }, groups);
    let actual;
    try { actual = extractPoint(groups, x, y, 12, 8)[0].groupId; }
    catch (e) { if (/Unassigned white pixel/.test(e.message)) actual = 'unassigned'; else if (/multiple groups/.test(e.message)) actual = 'multiple'; else throw e; }
    const expected = r.unassignedWhitePixels ? 'unassigned' : r.multiplyAssignedWhitePixels ? 'multiple' : Object.keys(r.groupWhitePixels).find(k => r.groupWhitePixels[k]);
    assert.equal(actual, expected); comparisons++;
  }
}
console.log('RECTANGULAR_DECIMAL_PARITY', JSON.stringify({ size: [12,8], geometries: polygons.length, comparisons, mismatches: 0 }));
const whole = { id: 'roof', polygon: rect(0,0,8,8), depthAnchorY: 4 };
const overlapOnBlack = { id: 'unused', polygon: rect(6,6,8,8), depthAnchorY: 4 };
const black = new Uint8Array(64), mixed = new Uint8Array(64); mixed[0] = 255;
const tile = { row: 0, col: 0, width: 2, height: 2 };
const emptyFragments = extractTileOcclusion({ width: 8, height: 8, worldBounds: world },
  { ...tile, channels: 4, pixels: new Uint8Array(16).fill(255) }, { ...tile, pixels: new Uint8Array(4) }, [whole, overlapOnBlack]);
console.log('ZERO_WHITE', JSON.stringify({ gate: analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: black }, [whole, overlapOnBlack]), runtimeFragments: emptyFragments.length }));
console.log('BLACK_ONLY_OVERLAP', JSON.stringify({ gate: analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: mixed }, [whole, overlapOnBlack]), runtimeOwner: extractPoint([whole, overlapOnBlack],0,0)[0].groupId }));
const clamped = new Uint8ClampedArray(mixed);
let clampedGate;
try { clampedGate = analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: clamped }, [whole]); } catch (e) { clampedGate = e.message; }
console.log('CLAMPED_API', JSON.stringify({ gate: clampedGate, runtimeOwner: extractPoint([whole],0,0,8,8,true)[0].groupId, copiedToUint8Array: analyzePolygonMaskOwnership({ width: 8, height: 8, pixels: new Uint8Array(clamped) },[whole]).whitePixels }));

const files = new Map(), dirs = new Set();
const key = p => resolve(p);
const missing = p => Object.assign(new Error(`ENOENT: ${p}`), { code: 'ENOENT' });
let serial = 0;
function directory(p) { for (let d = key(p); !dirs.has(d); d = dirname(d)) { dirs.add(d); if (d === dirname(d)) break; } }
const memoryFs = {
  async access(p) { if (!files.has(key(p)) && !dirs.has(key(p))) throw missing(p); },
  async realpath(p) { await memoryFs.access(p); return key(p); },
  async mkdir(p) { directory(p); },
  async mkdtemp(prefix) { const p = `${prefix}${++serial}`; directory(p); return key(p); },
  async writeFile(p, value, options) { p = key(p); if (options?.flag === 'wx' && files.has(p)) throw Object.assign(new Error('EEXIST'), { code: 'EEXIST' }); files.set(p, Buffer.from(value)); },
  async readFile(p, encoding) { const b = files.get(key(p)); if (!b) throw missing(p); return encoding ? b.toString(encoding) : Buffer.from(b); },
  async readdir(p, options) { p = key(p); const names = [...new Set([...dirs, ...files.keys()].filter(x => dirname(x) === p && x !== p).map(x => basename(x)))]; return options?.withFileTypes ? names.map(name => ({ name, isFile: () => files.has(join(p, name)), isDirectory: () => dirs.has(join(p, name)) })) : names; },
  async rm(p) { p = key(p); for (const x of files.keys()) if (x === p || x.startsWith(p + sep)) files.delete(x); for (const x of dirs) if (x === p || x.startsWith(p + sep)) dirs.delete(x); },
};
const cache = new Map();
async function load(specifier, ref) {
  const url = specifier.startsWith('.') ? new URL(specifier, ref.identifier).href : specifier;
  if (cache.has(url)) return cache.get(url);
  if (!url.startsWith('file:')) {
    const exports = url === 'node:fs/promises' ? memoryFs : await import(url);
    const mod = new SyntheticModule(Object.keys(exports), function () { for (const [k,v] of Object.entries(exports)) this.setExport(k,v); }, { identifier: url });
    cache.set(url, mod); await mod.link(() => {}); await mod.evaluate(); return mod;
  }
  let code = await readFile(fileURLToPath(url),'utf8');
  if (url.endsWith('/campaign-production-gate.test.mjs')) code = code.slice(0,code.indexOf('function waiting(')) + '\nexport { fixture };';
  const mod = new SourceTextModule(code, { identifier: url, initializeImportMeta: meta => { meta.url = url; }, importModuleDynamically: async (s,m) => { const dep = await load(s,m); if (dep.status === 'linked') await dep.evaluate(); return dep; } });
  cache.set(url,mod); await mod.link(load); await mod.evaluate(); return mod;
}
const tests = await load(pathToFileURL(resolve('tests/tools/campaign-production-gate.test.mjs')).href);
async function fixture() {
  const f = await tests.namespace.fixture({ after() {} });
  await f.update(f.p.mask.groups, d => {
    d.ownership = { kind: 'mask-intersect-polygons' };
    d.groups.forEach(g => { const b = g.pixelBounds; g.polygon = rect(b.x,b.y,b.x+b.width,b.y+b.height); });
  });
  await refresh(f); return f;
}
async function refresh(f) {
  await f.update(f.p.mask.provenance, d => { d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256; });
  await f.update(f.p.runtime.plan, d => { d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256; });
  for (const ref of [...Object.values(f.p.approvals),...f.p.runtime.reports]) await f.update(ref,d => {
    d.binding.occlusionGroupsSha256 = f.p.mask.groups.sha256;
    if ('runtimePlanSha256' in d.binding) d.binding.runtimePlanSha256 = f.p.runtime.plan.sha256;
  });
}
const summary = r => ({ production: r.production, technical: r.technical.status, maskOwnership: r.maskOwnership.status, issues: r.issues.map(({code,message})=>({code,message})) });
for (const anchor of [80,480,879.75,880]) {
  const f = await fixture();
  await f.update(f.p.mask.groups,d=>{ d.groups[0].depthAnchorY = anchor; }); await refresh(f);
  const groups = (await f.load(f.p.mask.groups)).groups.map(g=>({ ...g, depthAnchorY: (g.depthAnchorY-world.y)*8/world.height }));
  const fragment = extractPoint(groups,0,0)[0];
  console.log('ANCHOR',JSON.stringify({ gateWorldY:anchor,runtimePixelY:groups[0].depthAnchorY,runtimeOutputWorldY:fragment.depthAnchorY,...summary(await f.evaluate()) }));
}
const noApproval = await fixture(); noApproval.manifest.reviews[0].approvals.user = { status:'pending',path:null,sha256:null };
console.log('POLYGON_WITH_PENDING_APPROVAL',JSON.stringify(summary(await noApproval.evaluate())));
const candidateGroups = await fixture(); await candidateGroups.update(candidateGroups.p.mask.groups,d=>{d.status='candidate';}); await refresh(candidateGroups);
console.log('CANDIDATE_GROUP_RECORD',JSON.stringify(summary(await candidateGroups.evaluate())));
const missingPolygon = await fixture(); await missingPolygon.update(missingPolygon.p.mask.groups,d=>{delete d.groups[0].polygon;}); await refresh(missingPolygon);
console.log('MISSING_POLYGON',JSON.stringify(summary(await missingPolygon.evaluate())));
console.log('FIXTURE_IO','Only in-memory Map operations; no fixture files, no test registration, no browser.');

const dir='tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/';
const verification=JSON.parse(await readFile(dir+'final-verification.json','utf8'));
const audit=JSON.parse(await readFile(dir+'candidate-audit.json','utf8'));
const sourceChecks=[];
for(const entry of [...verification.files,...audit.sources]) {
  const actual=hash(await readFile(entry.path)); sourceChecks.push({path:entry.path,match:actual===entry.sha256});
}
assert.ok(sourceChecks.every(c=>c.match),JSON.stringify(sourceChecks));
console.log('RECORDED_EVIDENCE',JSON.stringify({fileHashChecks:sourceChecks.length,allMatched:true,recordedGreen:verification.green,recordedAuditProduction:audit.production,recordedWhite:audit.computed.whitePixels,recordedUnassigned:audit.computed.unassignedWhitePixels,recordedMultiple:audit.computed.multiplyAssignedWhitePixels,recordedRejectedTiles:audit.runtimeExtractorTiles.filter(t=>t.status==='rejected').length,reranGreenOrAudit:false}));
const pendingPath='tasks/campaign-refactor/evidence/2026-11-28/production-gate/pending-manifest.json';
const pending=await checkManifest(pendingPath);
console.log('CURRENT_PENDING_MANIFEST',JSON.stringify({production:pending.production,technical:pending.technical.status,maskOwnership:pending.maskOwnership.status,issueCount:pending.issues.length,milestones:Object.fromEntries(Object.entries(pending.milestones).map(([k,v])=>[k,v.status]))}));
console.log('END','Read-only independent probes completed. Synthetic passes are not human approvals or production acceptance.');
```

## 本轮定点复现字面输出

命令：`node --experimental-vm-modules --input-type=module`（stdin 为上文 JavaScript）。

退出码：`0`；signal：`null`。

stdout：

```text
RECTANGULAR_DECIMAL_PARITY {"size":[12,8],"geometries":3,"comparisons":288,"mismatches":0}
ZERO_WHITE {"gate":{"whitePixels":0,"unassignedWhitePixels":0,"multiplyAssignedWhitePixels":0,"groupWhitePixels":{"roof":0,"unused":0},"unassignedExamples":[],"multiplyAssignedExamples":[]},"runtimeFragments":0}
BLACK_ONLY_OVERLAP {"gate":{"whitePixels":1,"unassignedWhitePixels":0,"multiplyAssignedWhitePixels":0,"groupWhitePixels":{"roof":1,"unused":0},"unassignedExamples":[],"multiplyAssignedExamples":[]},"runtimeOwner":"roof"}
CLAMPED_API {"gate":"Invalid single-channel mask byte length or encoding","runtimeOwner":"roof","copiedToUint8Array":1}
ANCHOR {"gateWorldY":80,"runtimePixelY":0,"runtimeOutputWorldY":80,"production":{"status":"passed","passed":true},"technical":"passed","maskOwnership":"passed","issues":[]}
ANCHOR {"gateWorldY":480,"runtimePixelY":4,"runtimeOutputWorldY":480,"production":{"status":"passed","passed":true},"technical":"passed","maskOwnership":"passed","issues":[]}
ANCHOR {"gateWorldY":879.75,"runtimePixelY":7.9975,"runtimeOutputWorldY":879.75,"production":{"status":"passed","passed":true},"technical":"passed","maskOwnership":"passed","issues":[]}
ANCHOR {"gateWorldY":880,"runtimePixelY":8,"runtimeOutputWorldY":880,"production":{"status":"waiting","passed":false},"technical":"passed","maskOwnership":"not-run","issues":[{"code":"MASK_PROVENANCE","message":"Occlusion depth anchor is outside world bounds"},{"code":"RUNTIME_PLAN","message":"Runtime coverage requires validated occlusion groups"},{"code":"RUNTIME_COVERAGE","message":"Incomplete production runtime coverage: validated plan required"}]}
POLYGON_WITH_PENDING_APPROVAL {"production":{"status":"waiting","passed":false},"technical":"passed","maskOwnership":"passed","issues":[{"code":"REVIEW_APPROVAL","message":"Missing artifact reference or lowercase SHA-256 (pending is not evidence)"}]}
CANDIDATE_GROUP_RECORD {"production":{"status":"waiting","passed":false},"technical":"passed","maskOwnership":"not-run","issues":[{"code":"MASK_PROVENANCE","message":"occlusion-groups.status must be production; pending/candidate/experimental records cannot pass"},{"code":"RUNTIME_PLAN","message":"Runtime coverage requires validated occlusion groups"},{"code":"RUNTIME_COVERAGE","message":"Incomplete production runtime coverage: validated plan required"}]}
MISSING_POLYGON {"production":{"status":"waiting","passed":false},"technical":"passed","maskOwnership":"waiting","issues":[{"code":"MASK_PROVENANCE","message":"Degenerate polygon: group-0"},{"code":"RUNTIME_PLAN","message":"Runtime coverage requires validated occlusion groups"},{"code":"RUNTIME_COVERAGE","message":"Incomplete production runtime coverage: validated plan required"}]}
FIXTURE_IO Only in-memory Map operations; no fixture files, no test registration, no browser.
RECORDED_EVIDENCE {"fileHashChecks":17,"allMatched":true,"recordedGreen":{"execution":"green.execution.json","tests":98,"passed":98,"failed":0,"exitCode":0,"originalTests":68,"originalTestsRetained":true,"testedArtifactsUnchanged":true},"recordedAuditProduction":{"status":"waiting","passed":false},"recordedWhite":521216,"recordedUnassigned":1228,"recordedMultiple":0,"recordedRejectedTiles":8,"reranGreenOrAudit":false}
CURRENT_PENDING_MANIFEST {"production":{"status":"waiting","passed":false},"technical":"passed","maskOwnership":"not-run","issueCount":43,"milestones":{"M01":"waiting","M02":"waiting","M03":"waiting","M04":"waiting"}}
END Read-only independent probes completed. Synthetic passes are not human approvals or production acceptance.
```

stderr：

```text
(node:28744) ExperimentalWarning: VM Modules is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
```

## 收尾只读核对

以下为本轮收尾检查的字面结果；仅追加本报告，其他文件未写入。

```json
{
  "reviewedInputsUnchanged": 7,
  "localLinksChecked": 10,
  "reportFormatting": "pass",
  "newlyWrittenByThisReview": [
    "tasks/campaign-refactor/evidence/2026-11-28/polygon-gate/independent-review.md"
  ],
  "fullTestSuiteRerun": false,
  "desktopOrBrowserUsed": false
}
```
