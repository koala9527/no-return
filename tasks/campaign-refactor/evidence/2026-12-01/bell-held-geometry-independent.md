# M01 held v4：独立实体采样与旧四 RED 回归

日期：2026-12-01（Asia/Shanghai）。状态：`proposal-not-approved`；`userReview: pending`、`artReview: pending`、`productionApproved: false`。本次只实现 geometry sampler 和有限单测，未做整段连续净空审计、物理、人体动作或剧情通过判定。

**结果：新增单测最终 23/23 PASS；v3 四处真实穿入均成功复现。** 测试通过表示采样契约及历史反例测试成立，不表示 v3 或 v4 无碰撞。v4 只检查了四个对应反例位置，以及送钟段 guide/cradle、brace/NPC 的有限快照；全序列留给主代理独立审计。

## 冻结输入与交付

| 文件 | SHA-256 |
| --- | --- |
| `tools/lib/bell-held-geometry.mjs` | `96b54ae526e18b276c96bc0fa2334aa9192604b47959c4cc59670e4e673c44b9` |
| `tests/tools/bell-held-geometry.test.mjs` | `d4292bfa876b05fe075d06e0755af7b9d48885a870ad596813a4e5a46f1623ab` |
| `bell-held-strike-v4.json` | `59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c` |
| `bell-mechanism-v2.json` | `7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425` |
| `bell-held-strike-v3-evidence/01-proposal.json` | `a10798c3f84e1c865bd0211212aeb673bfde58372805ddfc34af0510bd2c373e` |
| `bell-held-strike-v3-evidence/02-proposal.json` | `0e2ce04483fdd410b41c29e7c3e710cdb4aff2d0cf579db2a31726b0c108b76b` |

上述 JSON 均在本日期 evidence 目录内。实际依赖的 core、assembly、impact-law 哈希见 [02-run.json](bell-held-geometry-01/02-run.json)；交付时再读校验及本次证据哈希见 [manifest.json](bell-held-geometry-01/manifest.json)。本次未修改任何输入计划或已有库。

## 冻结接口

```js
import {
  compileBellHeldGeometry,
  sampleBellHeldGeometry,
} from './tools/lib/bell-held-geometry.mjs';

const geometry = compileBellHeldGeometry(v4Plan, originalV2Plan);
const frame = sampleBellHeldGeometry(geometry, 'post', 8400, {
  // 可选；只在主流程确有实际 root 时提供。省略则使用有明确诊断的编排默认值。
  npcRoot: [975, 584.4],
  npcLayerId: 'half',
  playerRoot: [936, 580],
  playerLayerId: 'half',
  beamPressWorld: 0,
});
```

`clipId` 为 `pre | core | post`；时间是该 clip 本地毫秒，有限超界值钳到起止点。编译输入必须为有限数值的普通无环 JSON 数据，禁止 getter/function；所有 formula 字符串均为非执行资料。模块不读文件、不运行 `eval`、不校验文件原始字节；`sourceBinding.rawByteHashVerification` 明确为 `required-at-caller-not-performed-here`，页面构建器应自己绑定原始文件哈希。

返回：

```js
{
  timeMs, clipId,
  motion, roots,
  components, staticComponents, supportComponents,
  fixedComponents, handles, bodies, arms, armDiagnostics,
  impact, diagnostics, units,
  geometryOnly: true,
  continuousClearanceVerified: false,
  physicsVerified: false,
  productionApproved: false,
}
```

`units.xy = 'source-image-pixels'`，`z = 'world'`，`time = 'clip-local-ms'`。`bounds.min/max` 均为 `[x原图px, y原图px, z世界]`；`lines` 点为 `{x,y,z}`。XY 基准为1254原图，`S = 6144/1254 = 4.899521531100478 world/px`。所有半径、肢体长度、高度为 world；不能把混合坐标直接作三维欧氏距离，XY 需乘 S。

| 字段 / ID | 契约 |
| --- | --- |
| `components` | 原 assembly 的108个 moving 实体；原 ID/shape 保留。 |
| `staticComponents` | 原 assembly 的135个 static 实体，保持固定。 |
| `supportComponents` | 72个参考支持体；删除旧 `foot-beam-neutral-reference` 描述并换为 `low-beam-v4-support`，其XY为 `[966,583,14,10]`，z为 `[244-press,248-press]`。这是候选几何替换，不是生产地板变更。 |
| `fixedComponents` | 新钟体/钟架/托架10个实体，独立于原静态框。 |
| `bell-lower-band` | `hollow-cylinder`；中心XY、`zWorld`、内外半径，钟腔必须保持空心。 |
| `bell-shoulder` | `hollow-frustum`；内外半径数组按z线性插值。 |
| `bell-crown` | 平端实心 `cylinder`。 |
| `bell-yoke-west-post/east-post`、`cradle-leg-west/east` | v4为平端 `cylinder`；历史v3未声明平端的资料按原capsule保留，不能偷偷消除其底部侵入。 |
| `bell-yoke-crossbar`、`bell-short-hanger` | `capsule`；`from/to`、`radiusWorld`、`lines`。 |
| `cradle-plate` | `box`；XY `[961,587,6,2]`，z `[277.27326653810036,281.27326653810036]`。旧4px深托板在v3 fixture保持不变。 |
| `permanent-handle-0/1` | 随同一头采样的capsule；切向17→29world、侧向±8world、半径2world；`grip` 在切向26world。贯穿pre/core/post，不临时消失。 |
| `npc-full40`、`player-full44` | 完整40/44world脚框；当前body高度88world。坡面取全脚框的最低/最高底面，低板投影相交时上沿计入248/246/244；`supportVerified:false`。 |
| `hand-0/1`、`upper-arm-0/1`、`forearm-0/1` | 手为sphere，臂为capsule；24+24有限IK。超出可达域时返回手标记和 `reachable:false`，不拉长臂骨；arms数量可能小于6，消费端不能按固定索引取。 |

每组常规数量：moving108 / static135 / support72 / fixed10 / handles2 / bodies2 / arms6（可达时）。单测检查组合ID无重复。`box` 的 `boundsMeaning:'exact-box'`；新增曲面实体的 bounds 为 `conservative-AABB-not-material`。原assembly中的 `arc-cell-bound` 等仍按原语义，不能把cell外接框当实际弧带材料，更不能把外接框相交报告成精确穿入。

## impact 与 root 消费规则

- post `[7600,9400]` 使用 Dewey `bell-impact-law.mjs`：取7600的整套moving几何，按 law 的 `-displacementWorld/S` 同步平移所有moving bounds/center/lines及pivot/head/ropeEnd，再从实际head生成handles。固定钟架、托架、static、support不随动。
- 8400到达钟外表面：head `[964.1420289760387,584.4,309.27326653810036]`，钟心XY `[964.1420289760387,573.78671875]`。横向中心距52world = 头半径20 + 钟外半径32，属于侧面相切。接触前速度趋于30world/s；接触时法则右连续回弹速度为−7.5world/s。该值是法则采样，不是已求解碰撞冲量或钟声。
- law在9200完成归返，9200–9400保持Y588，消除旧关键帧在此段的回程漂移。9400后继续原post降落曲线。pre5700/core0及core13300/post0的motion实体位置逐项一致；原core在所测7个时刻保持原采样。
- 默认送钟NPC在跟随窗口以同一head.y移动，保持完整40脚框；调用者传入的 `npcRoot` 优先，绝不会被编排值覆盖。
- `npcPreparation.active:false` 的旧路径不执行。默认post operating-root `[975,588]` 是未连接的预览假设，并返回诊断；不证明从扶柱返回。core玩家默认下层等待点同样带诊断，不冒充已走完路线。`roots` 给出npc/player值、layer及来源标记。
- `beamPressWorld` 有限范围0..4，可连续变化；body包络上沿随低板变化。肩高308/rest手高286按计划采样，**未**求解随压板的骨盆/肩部真实站姿。因此身体包络与手臂仅为假设实体，不能据此宣布脚支持或负重成立。

## 旧四 RED：真实形状见证

完整字面坐标、边界和计算值在 [witnesses.json](bell-held-geometry-01/witnesses.json)。单测独立写点在线段距离、空心钟材料归属、smoothstep坐标与长度公式，不导入/执行旧auditor。

| 历史反例 | 独立见证 | v4对应局部结果 |
| --- | --- | --- |
| RED1，01-proposal post8400 | side-brace中心线点 `[976,589.8,320]` 严格在旧NPC40内；XYZ距最近体框面分别15.100478、11.180861、16world。 | NPC随head北移后，brace与完整body沿Y分离4.457416world。 |
| RED2，01-proposal post8400 | guide半径161、角24°材料点 `[962.3655090848218,589.8,280.9191813195413]` 严格进入旧 `[961,586,6,4]` 托板；最近z面仍有0.354085world穿入。 | 托板深度改2px后，与含厚度guide的Y间距1.919617world，余量仍小。 |
| RED3，02-proposal pre0 | `[957.4174295314817,588,354]` 同时在绳及旧西钟横梁有限中心线上；绳长参数77.825775<120world，半径和5.5world。 | 北钟横梁与绳在该时刻AABB沿Y已分离64.138278world。 |
| RED4，02-proposal pre1550 | guide半径171、角0°点 `[949,593.4,283.09438775510205]` 到旧钟轴29.806014world，实际壁为28..32且z280..316，属于钟壁实体。 | 同一点距北钟轴121.401586world，已不在此钟壁；没有推导整条路径都清。 |

另在post7600..9400每20ms共91个快照，仅检查guide/cradle和brace/NPC的Y分离。此采样没有导数界、连续扫掠或全配对检验，**不是连续audit**，其结果不得沿用为整机构/全流程通过。

## 字面测试记录与范围

唯一执行的测试命令：`node --test tests/tools/bell-held-geometry.test.mjs`。未跑全套、游戏运行时或浏览器。

1. [01.stdout.txt](bell-held-geometry-01/01.stdout.txt)：22/23，退出码1。失败是本人单测错误断言“相切时外接框严格重叠”；保留原输出、当时模块/测试hash和stderr。并非实际几何穿入被修掉。
2. 修正单测为核对球面切点确在实际钟外壁、球心到切点20world、外壁半径32world、外接框相切。另把模块未执行的字节hash校验声明改为调用者待做，并增加17/15与24/24 rig pending限制；几何数值、impact运动未改。
3. [02.stdout.txt](bell-held-geometry-01/02.stdout.txt)：23/23，退出码0。覆盖空心钟/平端支脚、永久握把、40/44全体框、248低板/压下、坡面单位、inactive与root override、全部moving的impact平移、有限臂长、首尾接续、四RED及对应v4局部见证、有限输入拒绝、公式不可执行和无自动审批。

## 留给主连续审计的明确限制

- 全配对连续净空、固定框/支持体/人体/手臂/握把接触及真实负重均未完成；sampler只提供实体。头/握把固接、手握柄等预期接触也没有在此偷偷豁免。
- slot-v3的receiver、永久留鞘shaft等外部实体不在本模块 `fixedComponents`；主审计需按其冻结资料另行加入。不能因本模块未返回它们就当它们不存在。
- 主代理转述的Parfit扶柱17/15与本持槌24/24 rig不连贯，已在 `geometry.limits` 标为pending；未缩小NPC、未连接路线、未认可换rig。post operating-root不是已完成返程，actual root覆盖后可能直接不可达。
- 支脚平端、浅托板、低板高度、钟体及运动法则都是v4候选。没有验证楼板承载、绳张力、导槽摩擦、抱持姿态、击钟声学、NPC平衡或玩家可操作性；无production接线/审批。

本侧任务在以上源码hash冻结。主代理可直接消费既有接口继续三视图与连续审计，不需要重复geometry实现。
