# Production gate 独立只读审查

2026-11-28；Node v24.21.0；审查范围为 `tools/campaign-production-gate.mjs` 与 `tests/tools/campaign-production-gate.test.mjs`。本轮仅写此文件，未修改实现、测试、headless helper、其他证据；未启动浏览器。以下引用行号对应本次读取的固定版本：

| 文件 | SHA-256 |
| --- | --- |
| tools/campaign-production-gate.mjs | `5a01f87930f8b463d40c6bf0ef44f834c6b783d2bf0b302fb7f1069066a4c1aa` |
| tests/tools/campaign-production-gate.test.mjs | `3dfce279d7cc64c5c6680879f3cce9855399326acc4a06328c5e90a4b4f4f188` |

发现 **2 个可以直接复现的 false PASS**，以及 **1 个会扩大人工重审范围的问题**。真实 `pending-manifest.json` 只读复核仍为 `technical=passed / production=waiting / issues=43`；这些发现不意味着当前候选已经通过，也不是新的游戏运行结果。

## 1. [P1] 百分号编码的实验参数绕过生产入口检查

位置：[gate 第 277–278 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:277)。相关测试：[test 第 187 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:187)。游戏解析：[src/main.ts 第 43–46 行](/C:/Code/no-return/src/main.ts:43)，仅作只读核对。

检查器对 `scene.entrypoint` 的**原始字符串**执行正则；游戏通过 `URLSearchParams` 解析参数。`?%63ampaignTileLab=1` 与 `?campaignTileLab=1` 在游戏中是同一 DEV 实验入口，gate 只拒绝后者。灰盒参数同样可绕过。

复现：使用原正向夹具，仅更新运行报告的 `scene.entrypoint` 并刷新该报告文件引用 SHA，其他资料、审批和绑定均不变。

| entrypoint | URLSearchParams 解码 | gate 实际结果 |
| --- | --- | --- |
| `http://127.0.0.1:4179/?campaignTileLab=1` | campaignTileLab=1 | waiting，RUNTIME_REPORT + RUNTIME_COVERAGE |
| `http://127.0.0.1:4179/?%63ampaignTileLab=1` | campaignTileLab=1 | **passed=true，issues=[]** |
| `http://127.0.0.1:4179/?%63ampaignLab=1` | campaignLab=1 | **passed=true，issues=[]** |

这是现有“DEV lab renamed production”拒绝规则的具体绕过；不需要改任何图片、运行构建或原审批。没有据此声称实际浏览器加载过这些 URL。

建议：先用 `new URL()` 验证并规范化入口，再按与游戏相同的 `searchParams` 语义拒绝两个实验参数；不要仅依赖原始 URL 黑名单。生产构建绑定仍须保留，URL 检查不能代替构建身份。增加两个编码参数的拒绝测试，并保留当前明文控制组。

## 2. [P1] 遮罩零未归属声明与实际像素矛盾仍可 PASS，现有正向夹具已经触发

位置：[gate 第 217–231 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:217)；归属运行证据只要求一个覆盖 ID：[第 261 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:261)、[第 285–288 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:285)。夹具：[test 第 47–49 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:47)、[第 75–79 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:75)、[正向测试第 119 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:119)；当前负向测试仅修改声明值：[第 182 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:182)。

gate 检查 `unassignedWhitePixels === 0` 和每组矩形是否在图内，但没有把实际二值遮罩与这些组对照。无需修改夹具：8×8 遮罩中线性索引 `% 3 === 0` 的像素为白，共 22 个；三个组的 pixelBounds 分别为 `(0,0,2,2)`、`(1,1,2,2)`、`(2,2,2,2)`。逐像素计算结果：

```json
{"white":22,"unassigned":18,"multiplyAssigned":2,"declared":0}
```

原 gate、原 `exportMap()`、原 `verifyMap()` 和真实 Sharp 图像解码均执行，结果仍为：

```json
{"production":{"status":"passed","passed":true},"issues":[],"technical":"passed"}
```

即使矩形只是多边形包围框，**框外的 18 个白像素也不可能归属于任何已声明组**，因此至少这一矛盾不依赖猜测多边形细节。两个矩形重叠白像素仅是附带观测；本项以 18 个框外白像素为判据，不把包围框重叠直接当作真实多边形重叠。`render:mask-ownership` 的非空 observed / 任意证据文件引用不能消解源像素与组边界的确定性矛盾。

建议：至少计算并拒绝所有组边界之外的白像素；若要证明完整像素归属，应消费实际 ownership/fragment/polygon 定义并计算未归属、重复归属。没有足够定义时返回 waiting，不以声明 0 推出生产通过。修正正向夹具，使白像素归属有效，再增加“声明仍为 0、实际存在框外白像素”的负向用例；不能只验证把数值从 0 改为 1228 会失败。

这是可由文件本身验证的数据矛盾，区别于“SHA 不是签名、不能自动鉴定人类身份”的已知信任边界。建议保留当前信任说明，但它不应掩盖这个可计算的 false PASS。

## 3. [P2] 完整运行计划/构建哈希绑定到人工美术审批，纯技术注释也触发双重重审

位置：[gate 第 170–171 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:170)、[第 244–245 行](/C:/Code/no-return/tools/campaign-production-gate.mjs:244)。相关 fixture 审批构建：[test 第 91–103 行](/C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:91)。

复现：给正向夹具 `runtime-plan.json` 增加 `note: "nonvisual coverage clarification"`，按实际字节刷新 plan SHA，并刷新运行报告中的 `binding.runtimePlanSha256` 与报告引用 SHA。不改图像、世界范围、遮罩、碰撞、出生、覆盖条目或实际观察。gate 仅剩两条问题：

```text
M03 PRODUCTION_APPROVAL pilot.approvals.user: Stale or mismatched binding.runtimePlanSha256
M03 PRODUCTION_APPROVAL pilot.approvals.art:  Stale or mismatched binding.runtimePlanSha256
```

全部 M03 美术审批目前还必须包含 `independent-data`、`runtime-coverage` 范围。其效果是运行计划文字整理、技术覆盖补充或构建变动都会要求重新取得 user 和 art 两份审批。保留旧报告与旧计划之间的字节绑定有必要，但这不自动构成要求美术重审不变图像的依据。

建议主线程按已授权审批范围拆分：美术审批绑定源图、高清图、遮罩/组、世界空间与视觉相关版本；真实运行报告继续严格绑定完整构建、数据和计划。若用户明确要求每次最终技术包都进行人工签批，应单独表达该策略；不从“用户／美术复核地图”默认为每次技术计划变化都要双重重审。

另外，第 156–157 行要求十章各自同时提供 user 和 art 记录，删除一个 art 引用就会 waiting。这里没有要求两个不同自然人（同一个 reviewer.id 可出现在两种角色），不能误称为“必须找两个人”。当前请求是否明确要求两种角色各签一次，应由主线程对照原授权确认；本审查不擅自取消已有真实人工审批门槛。C03 五名首次玩家确实没有被前移，`blocksM01M04=false` 保持正确。

## 自循环 binding 与跨 PC 复核

- **未发现必需的哈希自循环。** `runtime.plan.binding` 在第 251 行明确去掉自身 `runtimePlanSha256`；groups 只绑定 HD+mask，第 221 行不包含自身 hash；mask provenance 引用 groups，但 groups 不回指 provenance；人工审批与运行报告引用 bundle，bundle 不回指审批/报告本身。依次生成上游文件、plan、approval/report 可以得到有限且一致的哈希。原正向夹具实际生成并 passed，支持这个判断。
- **仅换仓库位置没有 false PASS/false FAIL。** 将内存 fixture 所有相对文件原字节移动到 `D:/Another PC/no-return-fixture`，以新 root 调用仍是 `passed=true / issues=[]`。这是在本机验证路径重定位，不冒充第二台 PC 或另一操作系统实测。默认根目录来自 `import.meta.url`，引用均相对 root；没有发现旧 PC 用户目录硬编码。
- **换行变化会 fail closed。** 单独把 tile manifest 的 LF 改为 CRLF，保留原 SHA，实际得到 TILE_VERIFY SHA-256 mismatch 与 TILE_BINDING No verified tile manifest；没有错误通过。仓库 `.gitattributes` 对 `tasks/campaign-refactor/evidence/**` 已设 `-text`，但当前真实切片 manifest 位于 `design/validation/ink-maps-2026-11-20/candidates-2026-11-21/chapter-one-4096-tiles/manifest.json`，不在该规则内。跨 PC 发布工件应保持字节或固定该 JSON 的行尾属性；**不要放宽 gate 哈希校验**。这是可移植性注意项，不升级为 false PASS 缺陷。
- 无证据证明候选只改普通 status 就会误过：实际候选清单只读运行仍为 43 项问题、production waiting。审批来源身份、任意 observed 真实性、构建清单完整性是现有协议明确交由主线程确认的边界，本审查没有将这些泛化为新的漏洞清单。

## 复现方式与实测输出

为遵守“只写 independent-review.md”，没有直接重跑会落盘 `.fixture-*` 的整个测试文件。下面的 Node VM runner 读取原测试 fixture 声明，截去测试注册，仅在内存模块导出 `fixture`；把 `node:fs/promises` 替换为内存 Map。**gate、map-pipeline 的 export/verify 算法及 Sharp 未修改、未 stub 结果**。`node:fs/promises` 中所有夹具写入、删除均仅操作 Map；从磁盘只读取源码。实际执行退出码 0，约 1 秒。

在仓库根目录，将下方 JavaScript 以 stdin 传给 `node --experimental-vm-modules --input-type=module` 即可重现。它不启动浏览器或访问 Vite。

```javascript
import { readFile } from 'node:fs/promises';
import { resolve, dirname, join, basename, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import sharp from 'sharp';
const files = new Map(), dirs = new Set();
const key = p => resolve(p);
const missing = p => Object.assign(new Error(`ENOENT: ${p}`), { code: 'ENOENT' });
let serial = 0;
function directory(p) { for (let d = key(p); !dirs.has(d); d = dirname(d)) { dirs.add(d); if (d === dirname(d)) break; } }
const fs = {
  async access(p) { if (!files.has(key(p)) && !dirs.has(key(p))) throw missing(p); },
  async realpath(p) { await fs.access(p); return key(p); },
  async mkdir(p) { directory(p); },
  async mkdtemp(prefix) { const p = `${prefix}${++serial}`; directory(p); return key(p); },
  async writeFile(p, value, options) { p = key(p); if (options?.flag === 'wx' && files.has(p)) throw Object.assign(new Error('EEXIST'), { code: 'EEXIST' }); files.set(p, Buffer.from(value)); },
  async readFile(p, encoding) { const bytes = files.get(key(p)); if (!bytes) throw missing(p); return encoding ? bytes.toString(encoding) : Buffer.from(bytes); },
  async readdir(p, options) { p = key(p); const names = [...new Set([...dirs, ...files.keys()].filter(x => dirname(x) === p && x !== p).map(x => basename(x)))]; return options?.withFileTypes ? names.map(name => ({ name, isFile: () => files.has(join(p, name)), isDirectory: () => dirs.has(join(p, name)) })) : names; },
  async rm(p) { p = key(p); for (const x of files.keys()) if (x === p || x.startsWith(p + sep)) files.delete(x); for (const x of dirs) if (x === p || x.startsWith(p + sep)) dirs.delete(x); },
};
const cache = new Map();
async function load(specifier, ref) {
  const url = specifier.startsWith('.') ? new URL(specifier, ref.identifier).href : specifier;
  if (cache.has(url)) return cache.get(url);
  if (!url.startsWith('file:')) {
    const exports = url === 'node:fs/promises' ? fs : await import(url);
    const mod = new SyntheticModule(Object.keys(exports), function () { for (const [name, value] of Object.entries(exports)) this.setExport(name, value); }, { identifier: url });
    cache.set(url, mod); await mod.link(() => {}); await mod.evaluate(); return mod;
  }
  let source = await readFile(fileURLToPath(url), 'utf8');
  if (url.endsWith('/campaign-production-gate.test.mjs')) source = source.slice(0, source.indexOf('function waiting(')) + '\nexport { fixture };';
  const mod = new SourceTextModule(source, { identifier: url, initializeImportMeta: meta => { meta.url = url; }, importModuleDynamically: async (s, m) => { const dep = await load(s, m); if (dep.status === 'linked') await dep.evaluate(); return dep; } });
  cache.set(url, mod); await mod.link(load); await mod.evaluate(); return mod;
}
const tests = await load(pathToFileURL(resolve('tests/tools/campaign-production-gate.test.mjs')).href);
const fixture = () => tests.namespace.fixture({ after() {} });
const summary = r => ({ production: r.production, issues: r.issues, technical: r.technical.status });
const baseline = await fixture();
console.log('BASELINE', JSON.stringify(summary(await baseline.evaluate())));
const groupDoc = await baseline.load(baseline.p.mask.groups);
const mask = await sharp(await fs.readFile(join(baseline.root, baseline.p.mask.image.path))).raw().toBuffer({ resolveWithObject: true });
let white = 0, unassigned = 0, multiplyAssigned = 0;
for (let y = 0; y < mask.info.height; y++) for (let x = 0; x < mask.info.width; x++) {
  if (mask.data[(y * mask.info.width + x) * mask.info.channels] !== 255) continue;
  white++; const owners = groupDoc.groups.filter(g => x >= g.pixelBounds.x && x < g.pixelBounds.x + g.pixelBounds.width && y >= g.pixelBounds.y && y < g.pixelBounds.y + g.pixelBounds.height).length;
  if (owners === 0) unassigned++; if (owners > 1) multiplyAssigned++;
}
console.log('MASK', JSON.stringify({white, unassigned, multiplyAssigned, declared: (await baseline.load(baseline.p.mask.provenance)).unassignedWhitePixels}));
for (const entrypoint of ['http://127.0.0.1:4179/?campaignTileLab=1', 'http://127.0.0.1:4179/?%63ampaignTileLab=1', 'http://127.0.0.1:4179/?%63ampaignLab=1']) {
  const f = await fixture(); await f.update(f.p.runtime.reports[0], d => { d.scene.entrypoint = entrypoint; });
  console.log('URL', JSON.stringify({entrypoint, decoded: [...new URL(entrypoint).searchParams], ...summary(await f.evaluate())}));
}
const approval = await fixture();
await approval.update(approval.p.runtime.plan, d => { d.note = 'nonvisual coverage clarification'; });
await approval.update(approval.p.runtime.reports[0], d => { d.binding.runtimePlanSha256 = approval.p.runtime.plan.sha256; });
console.log('PLAN_EDIT', JSON.stringify(summary(await approval.evaluate())));
const oneApproval = await fixture(); delete oneApproval.manifest.reviews[0].approvals.art;
console.log('ONE_APPROVAL', JSON.stringify(summary(await oneApproval.evaluate())));
const shifted = await fixture(); const newRoot = resolve('D:/Another PC/no-return-fixture'); directory(newRoot);
for (const [path, bytes] of [...files]) if (path.startsWith(shifted.root + sep)) { const target = join(newRoot, path.slice(shifted.root.length + 1)); directory(dirname(target)); files.set(target, bytes); }
const gate = await load(pathToFileURL(resolve('tools/campaign-production-gate.mjs')).href);
console.log('RELOCATED', JSON.stringify(summary(await gate.namespace.evaluateProductionGate(shifted.manifest, { root: newRoot, now: Date.parse('2026-11-28T12:00:00Z') }))));
const newline = await fixture();
const tileFile = join(newline.root, newline.p.tiles.manifest.path);
files.set(tileFile, Buffer.from((await fs.readFile(tileFile, 'utf8')).replaceAll('\n', '\r\n')));
console.log('CRLF', JSON.stringify(summary(await newline.evaluate())));
console.log('FILESYSTEM', 'All fixture writes/reads/deletes stayed in an in-memory Map; original gate, exporter, verifier and sharp pixel code executed. No browser or actual fixture files.');
```

最终 stdout（逐字保留）：

```text
BASELINE {"production":{"status":"passed","passed":true},"issues":[],"technical":"passed"}
MASK {"white":22,"unassigned":18,"multiplyAssigned":2,"declared":0}
URL {"entrypoint":"http://127.0.0.1:4179/?campaignTileLab=1","decoded":[["campaignTileLab","1"]],"production":{"status":"waiting","passed":false},"issues":[{"stage":"M04","code":"RUNTIME_REPORT","path":"pilot.runtime.reports[0]","message":"Experimental/dev/graybox/candidate reports cannot certify production"},{"stage":"M04","code":"RUNTIME_COVERAGE","path":"pilot.runtime","message":"Incomplete production runtime coverage: traversal:horizontal, traversal:vertical, dual-actor:front-to-back, dual-actor:back-to-front, render:seams, render:unoccluded, render:mask-ownership, occlusion:roof:front-to-back, occlusion:roof:back-to-front, occlusion:canopy:front-to-back, occlusion:canopy:back-to-front, occlusion:wall-edge:front-to-back, occlusion:wall-edge:back-to-front, route:main, route:branch-return, route:building, route:exit, route:checkpoint, collision:wall-and-door, dynamic:gate:transition, dynamic:gate:retry"}],"technical":"passed"}
URL {"entrypoint":"http://127.0.0.1:4179/?%63ampaignTileLab=1","decoded":[["campaignTileLab","1"]],"production":{"status":"passed","passed":true},"issues":[],"technical":"passed"}
URL {"entrypoint":"http://127.0.0.1:4179/?%63ampaignLab=1","decoded":[["campaignLab","1"]],"production":{"status":"passed","passed":true},"issues":[],"technical":"passed"}
PLAN_EDIT {"production":{"status":"waiting","passed":false},"issues":[{"stage":"M03","code":"PRODUCTION_APPROVAL","path":"pilot.approvals.user","message":"Stale or mismatched binding.runtimePlanSha256"},{"stage":"M03","code":"PRODUCTION_APPROVAL","path":"pilot.approvals.art","message":"Stale or mismatched binding.runtimePlanSha256"}],"technical":"passed"}
ONE_APPROVAL {"production":{"status":"waiting","passed":false},"issues":[{"stage":"M01","code":"REVIEW_APPROVAL","path":"reviews[0].approvals.art","message":"Missing artifact reference or lowercase SHA-256 (pending is not evidence)"}],"technical":"passed"}
RELOCATED {"production":{"status":"passed","passed":true},"issues":[],"technical":"passed"}
CRLF {"production":{"status":"waiting","passed":false},"issues":[{"stage":"M03","code":"TILE_VERIFY","path":"pilot.tiles.manifest","message":"SHA-256 mismatch: tiles/manifest.json"},{"stage":"M03","code":"TILE_BINDING","path":"pilot.tiles","message":"No verified tile manifest"}],"technical":"failed"}
FILESYSTEM All fixture writes/reads/deletes stayed in an in-memory Map; original gate, exporter, verifier and sharp pixel code executed. No browser or actual fixture files.
```

最终 stderr：

```text
(node:19132) ExperimentalWarning: VM Modules is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
```

首次内存 runner 有一个自身错误，未获得 gate 结果、未写夹具文件：把 `.map(basename)` 当作单参调用，Array.map 的索引实际传入 basename 的 suffix 参数。改为 `.map(x => basename(x))` 后完成上述复现；该失败不是被审 gate 的缺陷。原 stderr 保留如下，首次 Node 子命令退出码 1（外层 PowerShell 随后的只读命令返回 0，不将它算作 Node 成功）：

```text
(node:23548) ExperimentalWarning: VM Modules is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
node:path:901
      validateString(suffix, 'suffix');
      ^

TypeError [ERR_INVALID_ARG_TYPE]: The "suffix" argument must be of type string. Received type number (0)
    at basename (node:path:901:7)
    at Array.map (<anonymous>)
    at readdir (file:///C:/Code/no-return/[eval1]:18:137)
    at verifyMap (file:///C:/Code/no-return/tools/map-pipeline.mjs:148:29)
    at async exportMap (file:///C:/Code/no-return/tools/map-pipeline.mjs:120:5)
    at async Module.fixture (file:///C:/Code/no-return/tests/tools/campaign-production-gate.test.mjs:86:3)
    at async file:///C:/Code/no-return/[eval1]:38:18 {
  code: 'ERR_INVALID_ARG_TYPE'
}

Node.js v24.21.0
```

最初文件搜索中 `rg --files -uu -g AGENTS.md tools tests tasks/campaign-refactor` 没有匹配，返回 1；它是无匹配状态，不是 gate 验证失败。所有本轮有意义的错误和控制结果均保留在本文件，未覆盖既有主线程/其他执行者的日志。


## 2026-11-28 修复后定点复核（追加；原问题与失败记录不变）

结论：**原第 1、2 项 false PASS 已关闭；原第 3 项 runtimePlan／非视觉 build 导致人工审批重新签批的问题已关闭。** 本次只复核这三项，不扩大审查范围，不修改实现、测试或 helper，不运行浏览器。

复核方法：读取修复后源码和新增行为测试，读取现有 review-green.stdout.txt / stderr.txt / execution.json；逐字节计算当前两份源码 SHA-256，确认与 green 执行记录完全相同。因此采用已有真实的 **68 tests / 68 pass / 0 fail、退出码 0、stderr 为空** 的结果，没有把“读取日志”写成独立重新执行 68 项单测。该执行记录时间为 2026-11-28T02:54:39.155Z 至 02:54:56.836Z，Node v24.21.0。

| 复核项 | 当前实现与行为测试 | 关闭判断 |
| --- | --- | --- |
| 编码实验入口误过 | gate 第 309–312 行新增 new URL(entrypoint) 与 searchParams.get，按游戏的解码规则检查 campaignTileLab / campaignLab。test 第 279–284 行直接使用原两个 %63 复现并要求 RUNTIME_REPORT 拒绝；第 324–334 行另测参数名和值均编码、非法 URL。green 对这些用例均为通过。 | **关闭**。原两个入口不能再因编码而成为 production PASS。 |
| 白像素未归属却声明 0 | gate 第 112–130 行真实计算白像素矩形归属；第 247–261 行解码实际 mask，拒绝框外白像素及矩形语义下的重复归属。test 第 287–312 行保留原三个 2×2 框，独立算得 22 白／18 未归属／2 多框，刷新全部下游 binding 排除“只是旧哈希失败”，再断言 MASK_PROVENANCE 拒绝且 technical 仍 passed。 | **关闭**。原反例已作为真实几何回归保留；正向 fixture 已改为覆盖整幅的互不重叠水平条带，不再把原错误夹具当正例。 |
| runtimePlan／非视觉 build 审批加码 | gate 第 192–194 行拆出 assetBinding，排除 runtimeBuildSha256 / runtimePlanSha256；第 274–275 行人工审批采用 assetBinding，去掉 runtime-coverage scope；运行 plan/report 仍使用完整 bundle。test 第 375–385 行检查计划说明修改只使旧报告失效、M03 仍 passed、更新报告后恢复且审批文件字节不变；第 388–413 行确认新增测试用例必须补覆盖、非视觉 build 改动必须更新运行报告，均无 PRODUCTION_APPROVAL 问题。 | **关闭**。解绑人工审批没有放松旧运行报告哈希与新增覆盖检查。 |

遮罩修复的准确边界：当前仅对明确声明 ownership.kind=mask-intersect-pixel-bounds 的半开矩形与白像素交集给出完整归属结论。test 第 337–372 行验证白像素多重归属拒绝、共享边界/仅黑像素重叠不误拒、缺失或 polygon 语义返回 waiting。它没有将多边形包围框当作多边形精确归属证明；尚未实现的 polygon/fragment 所有权不被标成通过。这符合本次修复范围。

审批边界：碰撞、出生变化仍使资产审批与运行绑定过期（test 第 415–423 行）；同一人可提供 user 与 art 两种角色记录的行为被第 425–430 行明确覆盖。此次关闭的是 runtimePlan／非视觉 build 触发重签问题，不额外宣布取消原有两种角色记录要求，也不将此复核视作任何真实人工批准。

固定版本及日志摘要：

| 文件 | SHA-256 |
| --- | --- |
| tools/campaign-production-gate.mjs | 28327ee5b8beb70474d77515378de1323421e0ba6c604e0f429748297155bc85 |
| tests/tools/campaign-production-gate.test.mjs | 3d960c90a09590a52998e18d9fc30051880c8a30a91815eba70b10c3c6303228 |
| review-green.stdout.txt | 0803b67c65f5790f31a1ec82d6de17262f14bc6d41e0437816d0ec04f0a00644 |
| review-green.stderr.txt | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |
| review-green.execution.json | 60580eb2866abf961c467fd76c396e0c82fe252b842e132b8cf5526f67cd8ecc |

本次读取日志的结尾（原文件未改）：

```text
ℹ tests 68
ℹ suites 0
ℹ pass 68
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 17627.5879
```

追加前本文件原始 20293 字节的 SHA-256 为 dc1ce429d319a9b5de7bff5f30ac49fbdcc8f12b4056da58d672ce669c0e90fd；追加完成后核对前缀字节完全相同。原发现、旧复现结果及失败记录均未覆盖。以上是工具修复闭环，不能推出真实候选、美术、M01–M04 或浏览器生产验收已通过。
