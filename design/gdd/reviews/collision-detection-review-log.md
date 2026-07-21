# 设计评审日志 — 碰撞检测系统 (`collision-detection.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** L
- **Specialists:** systems-designer, qa-lead
- **Blocking:** 7 | **Recommended:** 12
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 必需小节齐备：Overview / Player Fantasy / Detailed Rules(标题写作 "Detailed Design",内容达标) / Formulas / Edge Cases / Dependencies / Tuning Knobs / Acceptance Criteria — 无缺失节。但结构完整性受损,"完整"是表面的:3 处小节重复且内容自相矛盾(两个 Open Questions,第268行"所有问题已解决" vs 第272行"[To be designed]";两个 Visual/Audio Requirements,第226 vs 256行;两个 UI Requirements,第230 vs 264行),且 Status='Designed' 被 3 处 "[To be designed]" 占位符及一个真实的跨系统未决问题(combat-system.md:430)直接证伪。

### Blocking(须在实现前解决)
1. 【死亡裁决被错误写进碰撞 AC——已核实与 combat 冲突】AC1/AC3(第236、240行)断言'重叠→立即死亡',但已核实 combat-system.md:48 由战斗系统裁决生死、:77 无敌帧内'攻击穿过,不触发死亡'、AC :396 同场景返回 WHIFF(玩家存活)——'重叠为真、死亡为假'是合法状态。碰撞属 Logic 故事(阻塞级单元测试),AC 断言他系统输出即为错误测试。修正:碰撞 AC 只断言本系统输出(如'活跃帧内重叠≥1px → onHit(attacker,target) 每次挥砍恰好触发一次;致死/无敌判定归 combat 的 AC')。把矩阵中的裁决性动词(致命/命中致死)移出检测层契约——矩阵标签仅表示交互'类型'(用于碰撞组连线)。此项污染 4/10 条 AC,是最高优先级。

2. 【旗舰级'像素/帧精度'承诺零测试覆盖】Overview(:12)与 Player Fantasy(:20)把整款游戏押在像素/帧精度上('1像素误判即摧毁体验'),但 10 条 AC 无一测边界。AABB 用严格 </> ,故贴边(gap=0)须定义为'不命中'、贴入1px 须为'命中'——现文未述;核心公平规则'每次攻击只命中一次'(:62-63)无 AC。修正:补边界 AC(gap=0→不触发;overlap=1px→触发)、'一次挥砍跨 N 个物理步持续重叠同一目标 → onHit 恰好一次'、以及确定性 AC(相同输入每次在同一物理步触发)。否则一击必杀卖点无任何测试证据,文档自陈的幻想未经验证。

3. 【Formula 3 量纲无效,必须替换;AC8 不可确定性复现】第142-160行:target_fps × frame_budget_ms 是恒等式(frame_budget_ms≡1000/fps,积恒为~1000、与帧率无关);声明的 active_colliders 从未进入公式;声明输出[10-200]不可达(实际只产[20-50]);单位是 ms/秒而非'次/帧';且未指定任何宽相策略。依赖它的 AC8(:250,<0.5ms/帧)是墙钟断言,违反 coding-standards'禁止时间相关断言'、CI 必 flake。修正:替换为真实代价模型(available_ms=frame_budget_ms×ccf;max_checks=available_ms/cost_per_check),指定宽相(空间网格/四叉树)使 ac=100 最坏情况入预算,据此重推输出范围与 AC8,并把 AC8 重定级为 tests/performance/ 基准(注明参考机型、最坏布局、帧窗、分位)。宽相策略很可能需要新 ADR。

4. 【命中裁决依赖非确定性顺序 + 距离度量未定义——违反确定性标准】边界情况:164 以'按碰撞检测顺序'裁决同帧多命中(Arcade 顺序实现定义、不可复现);单目标'最近'规则(:178/AC:248)既未定义距离度量(中心到中心 vs 最近边缘)也未定义等距决胜。coding-standards 要求测试确定性,公平前提要求可复现裁决。修正:指定确定性度量+决胜(如中心到中心距离,等距取最小实体 ID),替换'按碰撞检测顺序',并与 combat 对齐——combat 已以优先级规则处理同帧结果(combat:402-404,胜利优先于死亡)且给出可测距离(combat:400,30/45/50px→仅30px死),碰撞 AC7 须引用该范本。

5. 【Hazard 交互与 AC4/AC10 依赖 Not Started 系统、断言未定义行为——须降级到 Vertical Slice】已核实环境机关系统为 systems-index #11、Vertical Slice、Not Started(:23)。碰撞的 Hazard 组、collision_layer_priority 最高槽、AC4/AC10(:242、254)全依赖它,且其断言的'玩家死亡'本身是 combat 未决问题(combat:430 机关能否被无敌帧闪过)。裁决(综合两位专家分歧):(a)保留 Hazard 碰撞'组'作为稳定接口桩,但显式把 Hazard 行为/AC 延后至 Vertical Slice 与机关系统同步;(b)碰撞自身 AC 只测'注册重叠→onHazardTriggered(entity) 每重叠恰好一次'(test-double,不断言死亡);(c)机关致死裁决路由至已拥有致死权的 combat-system(combat:48),而非不存在的机关系统。此举保持 MVP 范围诚实并解锁 Foundation 契约。

6. 【核心交互矩阵与边界情况直接矛盾:Static×Static】矩阵(:52)标 Static×Static'✅阻挡',边界情况(:172)称静态物之间从不碰撞('允许重叠,不触发碰撞')。矩阵直接映射 Phaser 碰撞组装配,实现者无法同时编码两者。修正:统一为单一规则(建议 Static×Static=❌,即不检测)。

7. 【圆形碰撞用途与单目标规则的措辞矛盾——须按已定意图校正】Core Rule/:33 与 Formula 2(:116)称圆形碰撞'用于范围攻击、爆炸效果',但:178+AC:248 强制'只命中最近一个'。关键:combat-system.md:56 已定案——单目标最近、无玩家群攻(明言'防群杀破坏平衡'),故这不是开放设计题而是措辞失配。修正:删除/校正碰撞层'范围攻击'表述以匹配已定的单目标意图(圆形碰撞体供触发区/机关形状,而非玩家多命中 AoE),并明确 Hazard 组多杀(:53)是否为唯一多目标路径。让 weapon/combat 实现者无歧义得知一次挥砍能否命中 2+ 敌人。

### Recommended
1. AC2'位置不改变'不精确甚至错误(:238):Arcade Collider 会把身体分离到接触点(位置确实改变)并保留切向运动(贴墙滑行);按现文测试员会把正确的贴墙滑行误报为 bug。改写为'解算后 AABB 不重叠(穿透=0)、法向速度归零、切向保留(可沿墙滑)'。

2. 推挤/分离规则(:176)含糊无公式:'较快者推开较慢者/各退半步'无数值分离量、无质量模型、'半步'像素未定义,违反'边界须陈述确切行为'规则。补分离公式(基于 Arcade 质量/重叠)或显式沿用 Arcade 默认。内含一个支柱级创意决策:既然'环境即武器…包括你自己',须明确身体推挤能否把实体推入 Hazard 致死(有意的击杀向量 vs 禁止)——建议提交用户裁定。

3. checkLineOfSight 无算法/公式(:84、193,AC:246):Formulas 只覆盖 AABB/圆形重叠,而视线是线段-对-AABB 射线检测,属不同算法。须指定射线测试、哪些组遮挡视线(AC:246 仅说 Static,确认 Hazard/Enemy Body 是否也阻挡)、及擦角边界输出。(注:qa-lead 评 AC6 为全文唯一合格 AC——AC 本身可测,但底层算法仍缺,二者并存,见 disagreements。)

4. collision_layer_priority 是悬空参数(:214-219):作为调优旋钮声明却无规则/公式消费它,且与边界情况:168(玩家+敌人同触 hazard'无优先级')同优先级表(Hazard 最高)冲突。接入一条显式同帧裁决规则或删除,并与各条边界情况对齐。

5. pickup_range 不变式在其自身安全范围内不可满足(:224):要求 pickup_range > 1.5×player_body_width,但默认恰好相等(48=1.5×32),且 player_body_width 取上限 64 时 1.5×=96、pickup_range 上限也仅 96(相等)。把'>'改为'≥',或加宽 pickup_range 范围/默认值使不变式在整个调优空间成立。

6. 跨系统单位不一致(ms vs 帧):attack_collider_duration 以 ms 计(:209)且建议为动画攻击时长 30-50%(:223),但 combat/animation/enemy-ai 时序均以帧计(telegraph_frames、hitstop、parry_window≤6帧)。60fps 下混用引入换算 off-by(100ms=6帧)。建议攻击活跃窗口改用帧表达并取自 animation-system 活跃帧数据。

7. 变量表范围与边界情况的收尾不一致:x,y 声明∈[0,场景](:98-103)但:174 允许越界;宽高声明∈[1,200](:100-105)但:170 处理 0/负值。让变量表与边界情况自洽(边界包含性的 AC 侧已并入 blocking 第2项)。

8. AC5/AC9 缺负例与边界值:AC5(:244)只测'按键→拾取',漏边界:180 负例(与 Pickable 重叠但未按键→显示提示、不触发 onPickup),并解耦为'重叠期间收到拾取请求才触发一次';AC9(:252)只覆盖尺寸=0,漏负数——按边界:170 补'-1 与 0 均 clamp 到 1×1 并告警,最小有效值 1 不变'。

9. 文档卫生/虚假完成度:清理三处重复且矛盾的小节(两个 Open Questions/Visual-Audio/UI Requirements),校正 Status;在机关-无敌帧未决问题(combat:430)解决或明确指派 owner 延后前,不应宣称'所有问题已解决'——被依赖方已对本系统登记未决问题。

10. 武器环境撞击耐久无碰撞信号源(已核实):'武器会损坏'支柱含'撞击机关让武器出现裂痕',且 weapon-system.md 已定义 consumeDurability('hazard')(:66、132、156,用于'攻击命中环境机关或硬质障碍')——但碰撞矩阵禁用了 Player Attack×Static(:49)与 Player Attack×Hazard,故碰撞不产生任何'兵器撞环境'重叠来触发它,两份文档已相互不一致。非 MVP 阻塞(机关属 VS),Hazard 组落地时补 Attack×Static/Hazard 的 Overlap(非阻挡)信号,或在文档写明该耐久由他系统触发;请与 weapon/combat owner 确认。

11. Formula 1 尺寸上限(200px)可能静默截断长兵器判定箱:已核实长兵器存在'超远范围'意图(weapon-system:99 长刀 attackRange 最大;:104 竹竿超远范围),而 Formula 1 把物体/攻击体宽高上限记为 1-200(:100-105)。对照 weapon-system 的 attackRange 数据(外部 JSON)核对该上限,否则 clamp 会静默截断长兵器命中箱。

12. 分组碰撞无法表达'自身 vs 友方':Enemy Attack×Enemy Body=❌(:51)意味任何敌人都无法伤害任何敌人,排除了敌人间环境互杀与走位博弈,而'环境即武器'支柱与 Boss 设计(机关师)可能想要。承认此局限,或在未来需要友伤/敌对互伤时增加按实例的攻击者归属过滤。

### Specialist Disagreements
D1【checkLineOfSight——表面张力,实为互补,不是冲突】qa-lead 称 AC6(checkLineOfSight)为全文唯一合格范本(确定性布尔、可测);systems-designer 称 checkLineOfSight 完全无算法/公式。二者并不矛盾:AC 本身写得好,但 Formulas 节仍缺底层线段-对-AABB 算法。结论:两者都要——保留该 AC,补上公式。特此点明以免被误读为专家对立。 D2【Hazard 孤儿的补救——我在两位专家的分歧间作出裁决,不静默选边】systems-designer 主张'现在就指派环境致死归属'(补写机关 GDD 或显式路由 onHazardTriggered 至 combat);qa-lead 愿意'延后'(把 Hazard 组+AC4+AC10 降级到 VS,或改为 test-double)。我的裁决(见 blocking 第5项)取两者各一半:行为/AC 延后至 Vertical Slice(qa-lead 的范围直觉正确,机关本就是 VS 系统,MVP 不应声称交付它)+ 立刻厘清归属,即致死裁决路由至已拥有致死权的 combat-system(combat:48)而非不存在的机关系统(systems-designer 的归属关切正确)。这是化解张力,而非二选一。 D3【推挤规则严重度——我比 systems-designer 更严】systems-designer 将含糊的推挤规则列为 recommended;鉴于项目'边界须陈述确切行为/不得含糊'的硬规则,它本可算阻塞。我仍保留 recommended(一击必杀下身体长期共存罕见、玩法面小),但强调它内嵌一个支柱级创意决策(推入 Hazard 是否为有意击杀向量),应上交用户裁定——因此是'含创意决策的 recommended',而非纯打磨项。

### Senior Verdict — creative-director
结构完整(8/8)、Formula 1/2 数学稳健、接口方向基本正确;但作为 7 个系统依赖的 Foundation 瓶颈,本设计把'致死'裁决写进了本不属于它的验收标准(已核实与 combat-system:77/396 的无敌帧规则直接冲突,污染 4/10 条 AC),旗舰级'像素/帧精度'承诺零边界测试覆盖(自陈幻想未经验证),Formula 3 量纲无效且 AC8 不可确定性复现,另有矩阵自相矛盾与非确定性命中裁决。核心检测逻辑(AABB/圆形重叠)无需重做,但 7 项阻塞(其中 AC 段需大幅重写、Formula 3 须替换并可能需新 ADR)必须在实现前修正,否则错误会沿 7 个下游系统传播。scopeSignal 定为 L 且贴近 L/XL 边界——建议 producer 把'契约稳定化'作为独立工作流处理。裁决:NEEDS REVISION。
