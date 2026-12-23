复核日期：2026-12-01。结论：**在冻结 v4/v2、仅 core、完整 actorEnvelope 的约定下，未发现阻止接入 slotv5 复验的实质正确性或接口缺陷。** 这是保守告警模块的只读评估，不是精确碰撞、整机构净空或生产验收。人类／美术审核仍 pending。

已等到并读取 Hubble 的 `bell-held-exposure-01/01-run.json`、实际 stdout/stderr 和冻结 manifest：`node --test tests/tools/bell-held-exposure.test.mjs` **14/14通过、退出码0、stderr为空**。复核时该次记录中的9项源码／数据哈希均匹配当前文件。本次未重新运行测试或浏览器，仅阅读新模块、测试、相关包络和 session 接口。

**连续握把界成立。** 对柄中心线上任意 `r∈[17,29]`，相对悬点的 XZ 向量是

`(140sinθ+r cosθ, −140cosθ+r sinθ)`。

其对角度的导数模长恰为 `sqrt(140²+r²)`，所以整段统一使用 `R=hypot(140,29)=142.97202523570826world` 是有效上界（模块39–44、71–83行）。两侧偏移±8在全局Y轴固定，不参与旋转。胶囊半径2已在中点采样 AABB 中按 XY `2/S`、Z `2` 包含，球形厚度不随方向增加，不需要再把2加进旋转半径。

继承的 assembly inspector 在关键帧及不超过4ms处切段，并取该段 smoothstep 的最大绝对角度／滑动／悬点高度导数。中点到任意时刻不超过半段时长 `Δ/2`；新柄按

`v_x≤R·ω/S，v_y≤slideRate/S，v_z≤heightRate+R·ω`

扩张中点 AABB，再加向外数值余量，因此覆盖端点、中段及球形端帽的连续运动。有限参数下未见遗漏140绳长、混用单位或跨关键帧沿用错误导数的情况。已有测试同时保留“两端柄体均未触及而中段实际经过”的例子；短窗采样测试是佐证，连续包含依据是上述导数界。

**冻结和接口语义一致。**

- API 为 `inspectBellHeldCoreExposure(heldGeometry, assembly, fromMs, toMs, actorEnvelope)`；参数及编译对象身份检查委托上游。仅接受非负有序且跨度不超过250ms的时间；超过 core 末尾时采样夹到13300ms。
- `fromMs===toMs` 时仍检查当前柄体、原机构和固定 props；半段时长为0，只有数值 padding，不扫过过去／未来。冻结机关时玩家仍可移动，必须传完整玩家运动包络；当前 session 正是把 `inspectBellExposure(...).actorEnvelope` 传入。`setPaused(true)` 则在 session 中同时停止走动、时钟和回调。
- 模块不拥有时钟，不重置层切换时间。core 长停键段的真实导数为0；尾端之后也保持同一末姿态。它不处理 pre/post、impact override，不能把 post 时间直接作为其 core 时间输入。
- 原 assembly 的 IDs、区间和导数记录保留，新柄与固定 props 的 IDs 做增量并集／去重。`possibleExposure`、`componentIds`、`kind` 与 session 的计数、最近24条留证及跨缝记录接口相容。
- held/core 与传入 assembly 的运动字段、keyframes、floor主要字段、source、mechanism、staticComponents 做一致性检查。单独的 `supportPatches` 差异允许由调用者的 actorEnvelope 体现；slotv5 当前绑定有顶高248补丁的 motion，并传给 session，符合此约定。源文件字节冻结校验仍在调用者／证据清单，不由这个纯内存模块完成。

**新 props 告警的误报范围已明确，不能解释为材料接触。** 增量包含2根永久握把和10件固定 props：钟壳3段、钟架柱／横梁／吊件4件、托板／腿3件。它们按闭 AABB 与整个 actorEnvelope 判交：

| 范围 | 可能告警而无实体材料接触的位置 |
| --- | --- |
| 下钟壳 | 内腔半径28以内的空处；外半径32圆截面的外接方框角部。已有空腔实例在钟心、z300仍告警，符合代码语义。 |
| 肩部截锥 | 内腔；随高度缩小的外壁之外，但仍落在最大半径32的外接框内；以及框角。 |
| 钟冠、圆柱脚及胶囊横梁／吊件／腿 | 外接框内而实际圆截面、斜段或球形端帽外的空处。不能把返回ID当精确材料碰撞。 |
| 托板与运动包络 | 托板本身是精确盒体；但玩家整步包络仍可能包含实际未占据的空间。所有组件还可能因整步 actorEnvelope 丢失时间对应关系而产生保守告警。 |

固定物与整步 actorEnvelope 的重叠ID被加入每个子区间。因此子区间上的 fixed ID **不定位接触发生时刻**；它表示该步的固定物潜在接近。握把连续 AABB 同样只是可能暴露范围。闭边界切触也会告警。`kind`、`boundsMeaning` 和 `limits` 均保留保守／非伤害表述，未见把这些结果标成精确碰撞的问题。

supportComponents（包括低板和楼板支持参考）不计入 hazard；托板虽可用于支承，仍作为本方案的固定 prop 告警。NPC身体／手臂、槽颊板、留置鞘未由本模块加入；当前 slotv5 的固定阻挡与外部碰撞职责仍独立。故“无告警”只表示给定 actorEnvelope 与本模块列出的保守包络不相交，不可扩大为全部结构安全。grip 的局部包含证明也没有在此变成对 NPC 或整骨架的豁免。

可接入建议：保持现有 core 诊断回调及“组件保守告警”用语，主代理按既定计划完成 slotv5 接入后的运行复验；本次无必须先修的模块缺陷，也未要求追加全套测试。

绑定记录：

- 新模块 SHA256：`7758ec5ad9a3d20c0ee4cf142e0f67a435c8a99c08b49609c48b0d1eed847ae7`。
- 新测试 SHA256：`23bbd96efdf6ffe4f0eb7caf247af5daf4f2f9374a5be2eaa1cf69404ac87580`。
- Hubble 测试记录 `bell-held-exposure-01/01-run.json` SHA256：`0a49523c7b0ce0f7bc406ee3140189ac601678cac4a60231218782df3697f744`。
- 冻结 held geometry SHA256：`96b54ae526e18b276c96bc0fa2334aa9192604b47959c4cc59670e4e673c44b9`。
- 冻结 grip 报告 `bell-grip-contact-v5-review.md` SHA256仍为 `294291a3cbd4b17cf66ef8d87f37d1368d877a4aa9ca078de3fcb6c54e5c9dd8`。

本次只新增本报告；未改源码、数据、旧审核或 grip 证据。
