# 血夜室内结构候选：独立几何、正文与预览代码审阅

日期：2026-11-29（Asia/Shanghai）。审阅者：Agent。对象：Hubble 的五处局部结构提案及主代理的独立试走预览。

`status: candidate-local-checks-pass-with-open-narrative-design-gaps`；`userReview: pending`；`artReview: pending`；`productionApproved: false`。本报告没有批准 M01、世界范围、碰撞／出生、全章路线或美术。

**结论：当前五单元／六层的静态矩形方案自洽，可以继续作为局部试走候选。独立检查全部 bounds、64 段往返路线、9 处低槛及两条钟楼连接，没有发现当前 44×44 AABB 穿障碍或离开本层地面的几何错误。预览核心及失焦／F 边沿的 CLI 模拟检查通过；主代理的源图外边界修正经 10 个针对性边界案例及全部 64 段路线复核通过。原 C01 输入别名重复计权也已修复，当前 builder 的 256 种按键组合及 4 帧释放序列通过独立 CLI 核对，见最后追加节；重建页面与 runtime-02 不在本轮验证内。正文的四场空间约束没有被文字改到院里，但门扇、炭盆、连续梯段／槌摆、殿内双人动作尚未装入，静态通过不证明这些交手成立。**

## 实际读取与图像依据

本轮实际用 `view_image` 打开 [v14 PNG](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v14.png)，读取并复算字节哈希／PNG 尺寸。读取了[首章正文](C:/Code/no-return/design/narrative/01-blood-night.md)、[十关规格](C:/Code/no-return/design/gdd/campaign-ten-chapters.md)、[既有室内审计](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/interior-grounding-review.md)、[v14 图面报告](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/visual-review-01-v14-independent.md)。在提案实际落盘后，读取完整 [JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json) 与 [MD](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.md)，并只读审阅两个预览源码与主代理已生成的 HTML。

| 输入／审阅快照 | SHA-256 |
| --- | --- |
| v14 PNG，实际 1254×1254 | `390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8` |
| interior-structure-proposal.json | `9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17` |
| interior-structure-proposal.md | `3f92f60ffae87cbd4242941ef2c54e006793a8cb0ba7e6eddb5a29ad5ff46efa` |
| 首章正文 | `775cae6fbe2ee2f2843a3419f00c38878c1601c2315a276a7bf1c88a008403e9` |
| 十关规格 | `adf8e3badc5ffa0972064cc617de6f831566e51deadd4ac0d6c318ff36b35db7` |
| tools/lib/interior-study.mjs，首次审阅快照 | `13e1eb17a159ad376ec8bcf0368822ec614746aea6e99da9bc894a6c33f9b189` |
| tools/lib/interior-study.mjs，含源图边界修正的追加快照 | `cc11b7dbd5e8eb263857923894534681e3c35a6a78024e7a0d253d4fb41c47d6` |
| tools/build-campaign-interior-study.mjs，首次审阅快照 | `3c2f87c011d2526165e4f8b08175d57a616789a94cd9a558bcafec0a16e05102` |
| tools/build-campaign-interior-study.mjs，含 C01 修正的追加快照 | `d3e02831e417939928aaee3e315b2e60a483e8e2b00e214e6c28863517452196` |
| src/gameplay/collision/move-resolver.ts | `3683922e92f661e42eca2313dd9ec349ad862f5c1fe01c127165294b1d0c6602` |
| src/gameplay/collision/overlap.ts | `917d480269d367aa57d1b34128ac42ac3a216c145e08bd5b50b0fc3ac36b7bce` |
| 已生成 interior-study.html（只读） | `52d070da30ea98d636d8fdfa68ac9e411844390ccc1db8b3701b644ef454546c` |

这些结论绑定上述快照。首次检查 HTML 内的 9 项 `sourceBindings` 逐项与当时文件哈希相符；随后主代理修改了库文件，保留首次结果并在末节追加新库核验，不将旧 HTML 事件模拟自动记成重建后产物的验证。本轮没有执行 builder，也没有写预览产物。

## 量尺与全量几何检查

`battle-scene.ts` 使用 `PLAYER_RADIUS = 22` 并调用 `makeMoveResolver({ x: PLAYER_RADIUS, y: PLAYER_RADIUS }, ...)`，因此当前玩家移动包络确为 **44×44 世界单位**。`player-config.ts` 的基础移动速度是 **200 世界单位／秒**。精灵显示尺寸不替代该脚框。

提案所有位置是 **1254 原图像素**；6144 只是 `worldWidthHypothesis`。本次使用统一比例 `6144 / 1254 = 4.899521531100478`，得到图像半体宽 `4.490234375`、完整体宽 `8.98046875`。预览画布的 960×800、单元适配缩放、临时精灵大小均不参与地面几何。此计算不批准 6144，也没有使用旧灰盒或 r2 的坐标作碰撞。

独立 CLI 内存计算逐项检查了 5 个 `viewBounds`、21 个 floor、71 个 obstacle、9 个 threshold 的有限性、正尺寸、原图及视窗边界；检查路线起点／闭环、每段轴向连续扫掠矩形被本层 floor **并集完整覆盖**，且不与障碍正重叠。检查整个 transition.from 区域向外扩展半体宽后的包络，以及目标完整脚框。没有以端点、四角或脚点代替全框覆盖，也没有以门槛覆盖墙柱。

| 单元／层 | 路段 | 本次静态检查 | 最小额外半宽余量，原图 px |
| --- | ---: | --- | ---: |
| gate-south / ground | 10 | 通过 | 3.509766 |
| gate-north / ground | 10 | 通过 | 3.509766 |
| archive / ground | 17 | 通过 | 1.509766 |
| bell / ground | 10 | 通过 | 3.509766 |
| bell / half | 7 | 通过 | 9.509766 |
| temple / ground | 10 | 通过 | 3.509766 |

余量是对**既定路线**扩大 AABB 得到的候选几何数值，不是角色舒适度、双人或战斗验收阈值。half 的梯顶起终点与东侧路线均可限制该余量，不能仅据一个段号推断限制来自北侧。没有引入图宽百分比或新的开产条件。

原解析器采用先 X 后 Y 的轴分离和严格正重叠；两框刚好贴边允许，正重叠即阻挡。它没有楼层或高度机制。因此“可跨低槛”只能是明确标出的平面通口设计，不能声称已经验证物理台阶高度，也不应为了本候选凭空引入一套未有依据的跨槛高度常数。

## 五单元的具体图面与叙事缺口

| 单元 | 图面、bounds 与 route 核对 | 仍需落实的内容及验收边界 |
| --- | --- | --- |
| 南山门 | 四柱、东西墙脚、南北墙肩与 v14 大体对应。北开口 `x607–641 / y991–997` 为 34px，南开口 `x598–648 / y1057–1064` 为 50px；完整脚框能随路线从 `(623,1105)` 到 `(623,982)` 再返回，侧移点不穿当前柱框。 | 两条贯通横线的“低”仍是待审解释；图像没有证实其高度。罗回必须留在门洞。当前没有门扇长度、铰轴、摆角、托门位或右肋进身区，不能以静态侧移代替“退回阶上—贴石柱—铰侧进身”。应在同一门洞补门扇各状态及两人包络，保留阶上退路；不能把相遇或破招移到院心。 |
| 北山门 | 门下、北阶与南侧落地为连续 ground；四柱和北口墙肩没有被低槛擦除。`(624,914) → (624,829) → 原点` 的全框路径自洽。 | 仅是第二处通行门道，没有新增第二战。北阶止于局部 `y820`，没有接去藏经楼；南端也没有接到南门。不能关闭历史 gap 或声明全院通行。 |
| 藏经楼 | 架体、书桌、五柱及南北附属结构保留为障碍。新增东室墙 `x224–231`、门洞 `y570–612` 明确是 `new-design`；v14 实际并未画该墙门。外院东口和新室门是不同入口，路线实际进入西室。门内中柱 `[210,587,13,13]` 保留，路线在 `y579` 从北侧绕过，未用删柱制造通过。 | 名义门高 42px 不代表整条穿门路径都有 42px 净宽：门上沿 `y570` 与中柱上沿 `y587` 之间局部只剩 17px（约 83.29 世界单位），44 脚框可过，双人／灰带未验证。两盆、灰带和无灰退位没有具体占地；段素必须在西室、书案及两盆关系中交手。窗和 `[232,622,12,32]` 小沟均为新设计，不能冒充 v14 现成结构或疏散沟。正文“隔一堵墙听到药圃咳声”的邻接矛盾仍在；夹层／侧间及遗闻支路未落位。 |
| 钟楼 ground / half | ground 的平台下地面、落地支撑是新设计；half 的 `74×68` 楼板与 `33×14` 梯顶片形成独立并集，栏外没有 half 地面。两层同 XY 可以各自合法，但没有合并走区。外侧长阶未被偷偷绑定。 | **连续楼梯交手仍是明确缺口。** `(949,625)` 在两层均无地面；F 把 `(949,652)` 与 `(949,602)` 相连，跳过约 50 图像 px／244.98 世界单位的梯段。这适合端点拓扑试走，尚不能演绎正文“槌扫楼梯—上到末级—末摆退净—跨进阿阙脚边”。后续须在该位置设计可站立梯段／等待位、两高一低扫掠、横木卡槽和阿阙半层落点；不能把三摆改在下层庭院，也不能用 F 瞬移当作躲过槌摆的证明。 |
| 正殿 | `213×140` 室内矩形保留供桌台座、四柱和南墙肩；63px 槛口接 51px 南阶。路线进入殿内，在柱内侧和桌前往返，没有沿用殿前院作为战场。 | 沈既明仍须在殿内，灯需对应“供桌→阶前→柱脚”，两刀与转半步须由两人及攻击包络验证。静态空场未证明灯／角色加入后的净空。阿阙铜钥具体控制哪一道可见侧门仍未决定；不得把南门、外院东口或图中未见的墙统一当成已锁／已开的同一道门。 |

v14 的新增室地范围、山门院心纹理、档案架伪字观感和密网格仍承接既有待审状态。矩形与图像可见特征大体相符只是定位证据；圆柱顶不等于实测柱脚，所有手工框均不升级为生产碰撞。archive 起点 `(348,589)` 靠局部地面右边缘较近，其额外半宽余量约 1.51 图像 px；应保留这个事实，不能为获得通过缩脚框或截短书架。

## 钟楼连接、出生与门槛验收

| 连接 | 来源／目标 | 本次实际结果 |
| --- | --- | --- |
| ground → half | from `[938,646,22,14]`，to `(949,602)` | 整个来源区域的完整脚框及目标脚框均合法；进入区域本身不自动切层。 |
| half → ground | from `[939,596,20,12]`，to `(949,652)` | 同样合法，可返回；落点在反向区域内，因此必须依赖新按键边沿防连跳。 |

本轮复核 `(949,560)` 在两层均可站，但不是切层入口；`ground (949,602)` 不会误触 half 的下行；`(949,673)` 与 `(1008,560)` 仅 ground 合法；`(949,625)` 两层均非法。持续向 half 栏外推进保持本层且受阻。

9 个低槛矩形本身都在 floor 并集内且不与墙柱正重叠；预览没有通过 threshold 删除 collider 或生成额外地面。通口两肩、柱基和楼板边界仍由障碍／floor 补集控制。高度与视觉表达仍需实际结构审阅。

`start` 是临时量尺起点，尤其 half.start 正好位于返程 F 区，**不得直接转为 Boss 出生或检查点**。本轮没有 Boss、遭遇触发、攻击或生产出生代码，故不存在可据此签认的“跨层攻击／出生已通过”。后续这些对象与重试状态须显式携带层身份，在当前层合法地面上、面向合法入口、避开门槛／梯端和检查点；不得凭同 XY、脚底 Y 排序或楼下合法就生成到半层。四场顺序、前战提交、对白冻结及重试仍依正文／十关规格，不在本预览伪造完成证据。

## 预览源码只读审阅

审阅 [interior-study.mjs](C:/Code/no-return/tools/lib/interior-study.mjs) 与 [builder](C:/Code/no-return/tools/build-campaign-interior-study.mjs)。这两个文件由主代理编写，本轮没有修改。

确认的实现及实际检查：

- `floorComplement` 按全部 floor 边界分块，保留内部孔洞，也允许身体跨相邻 floor 接缝。当前障碍只来自当前层的 obstacle 与 floor 补集。独立用 1×1 孔洞、接缝、刚好贴边／越界 0.000001px 复核，不是四角采样。
- 使用真实源码转译的 `resolveMove`；模型在图像坐标等比例运行，完整脚框换算始终为 44 世界单位。标准化方向，200 世界单位／秒，时间钳至 250ms，子步向量长度不超过 4 世界单位。当前方案的运动／撞栏检查没有跨越薄障碍或离开本层。
- `interact()` 根据当前 `layer.id` 查来源区并重新验证目标完整脚框；每次调用最多一次连接。F 的按键边沿由 builder 的 `keys`、`was`、`e.repeat` 共同负责，库 API 自身不持有键盘状态，未来调用者不能连续每帧调用它当作长按。
- stage blur、window blur、visibilitychange 都清除按键；visibilitychange 同时重置帧时钟。reset 按钮和切换单元清键；当前所有单元首层均为 ground，因此复位到 ground。切换单元是重新预览，不是世界旅行。
- 左侧只遍历当前层 floor／obstacle／threshold／route／F 区；右侧 v14 独立对照，不参与碰撞。旧精灵只是临时表现。CLI 检查了层筛选数据及事件分支，没有验证浏览器实际画面、焦点或键盘设备。

**C01 / P3，首次快照已复现，现已源码修复并独立复核。** 以下保留原发现：首次 [builder 的 frame 输入汇总](C:/Code/no-return/tools/build-campaign-interior-study.mjs:102) 对每个按键分别累加，故同时按 `W + ArrowUp + D` 得到 `(dx,dy)=(1,-2)`，而非通常按逻辑方向合并后的 `(1,-1)`。CLI 事件模拟测得向北／向东位移比 `1.9999999999998055`。总速仍被标准化，不是加速、穿墙或错层；仅在两套同方向键混按时偏转，原建议为先按逻辑上／下／左／右布尔值合并别名，再组合及标准化。**不阻止候选几何审阅，不构成新增生产门槛。** 修正后的来源哈希、执行结果及运行边界见最后追加节，不覆盖此历史复现。

其他边界：`buildInteriorModel` 是局部预览构造器，没有逐条验 route／threshold／整个 transition.from 的合法性；本次独立全量几何计算补充了这些检查，当前数据通过。以后编辑提案不能仅以 builder 成功或状态栏“当前脚框合法”代替重审整条路线。全章连通、动态道具、双人物、层内攻击／触发和生产出生仍不在这两个文件的实现范围内。

## 实际执行记录

全部通过 PowerShell 将内联 Node 脚本送入 `node --input-type=module`，计算和 TypeScript 转译仅在内存进行。未落盘脚本／日志／派生图片，必要输出保存在本报告。没有运行 builder，没有使用浏览器、桌面或 Computer Use。

1. **独立连续几何计算＋原移动解析器**：对本方案全量扫掠框作 floor 并集分块覆盖检查，另以最多 2 世界单位的小步调用原解析器，验证路线运动。命令退出码 0，输出如下。

```text
units=5 layers=6 floors=21 obstacles=71 thresholds=9
segments=64 transitions=2 resolverSteps=6335
scale=4.899521531100478 actorHalfImage=4.490234375
errorCount=0
```

2. **实际预览库 API**：从当前 JSON 构建模型，走完全部 64 段、真实调用两条层连接；复核错层 F、同 XY 层区别、持续推栏、reset／切单元、速度／对角线／时间钳、非有限输入、地面接缝／小孔与边界。命令退出码 0。

```text
result=PASS
routeSegments=64 originalResolverCalls=4869 maxWorldStep=4
groups=4
writeCount=0 browserUsed=false
```

3. **主代理已生成 HTML 的事件分支模拟**：读取真实嵌入脚本，在 Node VM 中用事件、Image 和 canvas 的空操作替身执行，不访问 UI、不加载／生成图片。覆盖三类失焦清键、F 区外、一次／重复／松开重按、失焦期间 F 重复事件、reset／切单元及当前层 floor IDs；另复现 C01。9 个来源绑定全部符合当前字节。命令退出码 0。

```text
result=PASS  [失焦、F边沿、重置／层筛选三组断言]
verifiedSourceBindings=9 writeCount=0
minorFinding=W+ArrowUp+D, north/east=1.9999999999998055
scope=Node VM event/canvas/image stubs; not real keyboard/browser
```

`PASS` 限于各条所述断言；不抹去 C01，也不表示浏览器人工验证已完成。真实键盘、焦点及显示验证由主代理负责，本报告不替其签认。没有重跑整仓测试，也没有把本次候选试走记作游戏 Boss 或 M04 运行通过。

本轮只新增此报告，未改方案、代码、资产、审批或其他文件；未生成图片、未提交、未派生 agent。后续最小工作是保留 pending 状态，用具体物件／层内动作包络解决上表叙事缺口，再由真实用户／美术审阅对应候选。现有未知外部路线、两处历史 gap、侧钥门与疏散关系继续未关闭；1254² 也不是高清通过。

## 追加：源图外边界修正只读复核

报告首次落盘后，发现主代理并发更新 `tools/lib/interior-study.mjs`，主代理随后说明这是对 Hubble 独立审阅所发现“临源图边界会提交非法 position”的修复。当前真实提案的局部地面不临源图外边，故前述原提案路线测试未触发该通用问题；保留首次结果，不把它改写成此前已覆盖源图外边界。

实际重读的新库 SHA-256 为 `cc11b7dbd5e8eb263857923894534681e3c35a6a78024e7a0d253d4fb41c47d6`。修改有两点：每个子步先将中心坐标的允许位移钳到 `[half, width-half] × [half, height-half]`，再交给真实 `resolveMove`；计算 `next` 后先做 `legalPosition`，合法才提交 `position`。这两个顺序正确：源图补集不覆盖图外时仍有完整脚框边界；异常解算结果也不会先污染位置再抛错。边界钳制没有改变 44 世界单位脚框，也没有删除本层障碍。

本轮仅在内存构造覆盖全源图的合成 floor，专门使角色贴近四边及四角，验证持续向外运动仍合法且位置不外移；另测沿左边斜向滑动，以及注入返回图外位移的异常 resolver 后抛错、原合法 position 保留。这里的合成数据只用于测试边界，不是实际方案补地，没有写入 JSON。再用新库走完真实提案全部 64 段及钟楼往返。

```text
result=PASS
actualRouteSegments=64
edgeAndCornerCases=8
edgeSlideCases=1
illegalResolverNoPositionCommitCases=1
totalBoundaryCases=10
originalResolverCalls=4344
maxWorldStep=4
writes=0 browser=false
```

命令退出码 0。针对所述边界缺陷，**修正已独立复核通过**；验证的是非法位置不提交，未额外声称计时／受阻统计也作事务回滚。新增结果不覆盖旧 RED、旧 HTML 或首次日志。该次边界复核时 builder 源码哈希与首次审阅一致，C01 当时仍未修复；随后发生的 C01 修改另记于下节。

主代理另报告其键盘运行验证 `runtime-01` 已 12/12 并已查看截图；这是主代理报告的运行结果，不是人类用户参与或批准的证据。本轮未读取该日志或截图，也未重复操作浏览器，不混入上述独立 CLI 断言数量。旧 12/12 继续绑定旧页面，不转绑给修正后的 builder 或后续重建页面。所有生产、用户／美术及全章连通状态继续保持原边界。

## 追加：C01 逻辑方向别名修复核对

只读核对当前 builder SHA-256：`d3e02831e417939928aaee3e315b2e60a483e8e2b00e214e6c28863517452196`。`frame` 现将每个逻辑方向的 WASD／方向键别名用 OR 合并，再做右减左、下减上，交由原 study.move 标准化。`W + ArrowUp + D` 因而恢复为 `(1,-1)`；两个向上别名不会压过单个向下键，水平方向同理。库文件仍为已审过的 `cc11b7dbd5e8eb263857923894534681e3c35a6a78024e7a0d253d4fb41c47d6`。

通过 PowerShell 内联 Node 脚本，直接从当前 builder 提取真实 `frame` 函数，在 Node VM 中连接当前预览库与真实 `resolveMove`。穷举八个物理方向键的全部 256 种组合，独立按“去重后的逻辑方向集合”计算预期方向，检查实际位移、相反方向抵消、无输入静止和 200 世界单位／秒的标准化速度。另执行四帧连续序列：`W + ArrowUp + D` → 松开 W → 松开 ArrowUp → 清空按键，验证剩余别名保持方向、随后向右、最后停止。命令退出码 0。

```text
result=PASS
keyCombinations=256
releaseSequenceFrames=4
originalC01NorthEastRatio=1
worldDistanceAt16ms=3.2000000000000286
speedWorld=200
writes=0
scope=current builder frame + Node VM + real study/resolver
```

**C01 在当前源码层面关闭。** 本轮没有执行 builder、重建页面、访问 DOM／浏览器或进行真实混按；首次读取时磁盘 HTML 仍为旧哈希 `52d070da30ea98d636d8fdfa68ac9e411844390ccc1db8b3701b644ef454546c`，未把它记作本次修正的产物。主代理计划的重建与 `runtime-02` 混按回归需绑定其实际新页面另记，本报告不提前签认。旧复现、旧页面验证及 `runtime-01` 12/12 的原绑定保留。

本次同时将前节两处错误的消息来源“用户”更正为“主代理”。这些转述属于代理间审阅协调，不构成人类用户／美术审阅或生产批准；相应 pending 状态保持。仅更新本独立报告，没有修改 builder、库、方案或任何运行证据。
