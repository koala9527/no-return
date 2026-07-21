# 设计评审日志 — 战斗系统 (`combat-system.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** XL
- **Specialists:** game-designer, systems-designer, gameplay-programmer, qa-lead
- **Blocking:** 8 | **Recommended:** 9
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 —— 八节齐备。Overview(:10)/Player Fantasy(:26)/Detailed Design 即 Detailed Rules(:38,含 Core Rules + States/Transitions + Interactions)/Formulas(:131,共 4 条)/Edge Cases(:189)/Dependencies(:223)/Tuning Knobs(:258)/Acceptance Criteria(:368) 全部存在;另有 Visual/Audio(:278)、UI(:356)、Open Questions(:426) 三节增补。无缺失节。关键提示:完整 ≠ 一致——八节齐备,但节与节之间存在实质矛盾(Formula 1 vs 其自身示例、Formula 2 即时式 vs Formula 4 批处理式、Formula 4 vs Visual/Audio §2),见 blocking B1/B2/B3。问题不在缺节,而在内部一致性。

### Blocking(须在实现前解决)
1. 【B1｜Formula 1 方位向量写反——最致命,4 位专家全指,已对源核实】combat-system.md:135/140 定义 hit_angle = angle_between(target_facing, attacker_to_target) 且 attacker_to_target=攻击者→目标;但表头(:60「目标面向 vs 受击方向」)与示例(:148「攻击从正南来→α=180°→背刀」)按正确意图应为 target→attacker(受击/来袭方向)。代入验证:照 :135 字面实现,正面迎敌算 0°、背对算 180°——把正面/背刀彻底判反(正面迎敌=判背刀秒杀不可防御,转身背对=可格挡),直接摧毁「我为什么死」的公平根基。同一错误已登记进 entities.yaml:222/226 hit_direction_check(被当作权威公式)。修正:combat Formula 1 与 entities.yaml 同步改为 target_to_attacker = normalize(attacker_pos - target_pos);表头与示例已正确、以其为基准无需改;并核对 AC(:380)。

2. 【B2｜结算执行模型自相矛盾 + 同帧平手规则未定——系统中枢控制流】即时式 resolve_hit(Formula 2,:153-159,每次 onHit 立即返回 KILL/发布死亡)与批处理式 resolve_frame(Formula 4,:179-181,收集整帧→胜利优先→同时结算)是两套互斥模型,GDD 同时要求却未说如何组合;碰撞侧是逐对即时回调、命中即禁用碰撞体(collision:62-63)。且两条 Edge Case 在精确同帧对称情形直接互斥:「同帧互中→双死」(:191)vs「攻击者活跃帧中被更快攻击杀死→其命中立即取消」(:213)——先处理谁就决定是双死还是单方存活,依赖回调迭代顺序=非确定,违反确定性测试标准与「绝对对称」支柱。须显式定义 collect→resolve→apply 三相模型、把「死者取消命中」限定为跨帧生效、并钉死同帧确定性 tie-break。大概率需新增一条 ADR。

3. 【B3｜胜利时刻「玩家生」还是「玩家死」自相矛盾,且胜利无可观测输出】Formula 4(:180)与 scene-management.md:382/384 判「胜利优先→玩家存活」;但 Visual/Audio §2(:314)对同一情形写「玩家角色晚 1-2 帧溶解(惨胜悲怆)」——溶解=化墨死亡表现,与「存活」在机械结果与情绪上双重相反。且 combat 发布事件清单(:129)无任何胜利事件,场景据何判胜利未定义(AC13 不可观测:该帧到底发不发 PLAYER_DIED?)。另 scene-management:384 仍用「玩家血量...归零」措辞——本作无血条,是幽灵变量,恐诱导实现一个无源 HP 检查。须裁决:(A)玩家完全存活、无死亡表现、直进胜利转场,或(B)播死亡溶解但关卡判通过(须定义随后续关/重生状态);并定义 combat 该帧确切可观测输出;修掉 scene 的「血量归零」措辞。

4. 【B4｜角度确定性 + 退化输入未定义→静默穿防击杀 + 边界零 AC】(a) 退化输入三条可达路径:攻击者/目标重合 d=0(argmin 可选中重合目标)、从未移动实体朝向为(0,0)(player-control:46 定义朝向=移动方向但未定初始默认)、acos(dot/|a||b|) 在正对/正背(dot≈±1,恰是最常见的正面/背刀)溢出[-1,1]→NaN;resolve_hit(:154-158)中 NaN>120°/≤60° 全 false→落 else→KILL,即正在格挡/弹反者被静默穿防杀。(b) Formula 1 未规定单位(度/弧度)、方法(dot+acos vs atan2)、边界比较 epsilon 与归属(=60 归正面?=120 归侧面?)。(c) AC 对判定分界 α∈{59.99,60,60.01,119.99,120,120.01} 零覆盖(编码规范此处要求边界值测试)。须在 Formula 1/2 显式规定 d=0 裁决、零朝向默认值、dot 先钳制[-1,1]、单位/epsilon/边界归属,并补边界 AC。直接压在「无 1 帧/1 像素误判」AC 上。

5. 【B5｜武器耐久 consumeDurability() 被 combat 与 player-control 双重认领→每次翻倍】combat:86-87(命中致死→hit=10、格挡→block=20)与 player-control:117(「攻击/格挡时触发 consumeDurability()」)都声明调用。若双方都调,格挡实扣 40 而非 20、命中扣 20 而非 10,武器寿命腰斩,推翻 weapon-system:186「长刀 100 耐久≈10 次攻击」的平衡校算。须指定唯一调用方(建议 combat 作为裁决层统一调用,player-control 不再自行扣)。并补:攻击方耐久成本对四种裁决结果 {WHIFF/PARRY/BLOCK/KILL} 各自的映射——目前仅定义 KILL→10,挥空/打在盾上(BLOCK)扣不扣未定义。

6. 【B6｜环境机关致死路径三方契约冲突且无 owner(阻塞「环境即武器」支柱路径,不阻塞实体对实体核心)】combat:123/238「机关命中经战斗系统裁决致死」vs collision:53/168「Hazard→Body 直接致命、无优先级、不查无敌帧」vs weapon:132「机关→武器 consumeDurability('hazard') 绕过战斗」;且 resolve_hit(attacker,target) 无「伤害来源类型」参数、对无朝向的滚石/火海无法裁决;环境机关系统 GDD 不存在(已 Glob 确认)且不在 MVP 十系统内。于是「机关死能否被无敌帧闪过」(combat:209 可闪 vs collision:168 无条件死)、「是否遵守胜利优先」两处直接矛盾。须先指派唯一 owner 与单一死亡契约,再谈实现。注:此项不阻塞实体对实体的核心战斗(见 disagreements D1 对严重度的拆分裁定)。

7. 【B7｜命中裁决所需「目标状态只读接口」在玩/敌两侧均未承诺】resolve_hit 需读目标 target_facing + is_parrying/is_blocking + is_invincible;但 player-control:235 稳定接口只锁 getCurrentAction/getFacing/isInActiveFrames——防御/无敌仅以注册公式(parry_window_check/dodge_iframe_check)存在,公式非可调用接口;enemy-ai:223-225 仅承诺 ENEMY_ATTACK_TELEGRAPH 事件,未发布任何供 combat 查询敌人朝向/防御/无敌的只读接口。结果:背刀检测与格挡/弹反/无敌裁决对敌方目标全部悬空(敌人 is_invincible 来源亦未定义——须明确敌人无闪避则恒 false)。须定义一套对称的「目标状态只读视图」(facing+defenseState+invincible)并由 player-control 与 enemy-ai 双向确认(动画系统撞同一墙,已作为 getActionStateView 扩展 / animation Q1 追踪)。

8. 【B8｜格挡/弹反的朝向重定向未写明→多敌下的「看不懂的死」(较专家原框定已收窄)】方位裁决以目标朝向为基准、正面≤60° 才可格挡/弹反;而 player-control:46 朝向=移动方向、:64 格挡需静止/低速,两 GDD 均无「按格挡/弹反时转向来袭/最近威胁」的规则。后果:多敌下一次「侧前方」攻击若偏离玩家上次移动方向 >60° 即判 flank→不可防御→即死。须写明:按格挡/弹反是否把玩家朝向重定向至来袭/最近威胁(此机制或归 player-control)。注:「静默即死无反馈」一半已被 combat §5(:349 视野外/背后敌人蓄势加方位化听觉预兆)部分兜底——真正待定的是「重定向」规则,故较 game-designer 原框定收窄,但仍压在公平支柱上,判为阻塞。

### Recommended
1. 【R1｜陈旧交叉引用:enemy-ai 已 Designed 并闭环 canDefend】combat:255 仍称「敌人 AI 尚未设计」、Open Question(:438)仍把「敌人是否有弹反/格挡」列为未决;但 enemy-ai:231 已明确闭环(盾卫/精英 canDefend、普通敌人无)。更新 combat:标注双向一致、删除已闭环 Open Question,并补玩家侧含义——精英可弹反玩家攻击→玩家(攻击者)吃 parry_counter_stun 硬直。

2. 【R2｜玩家能否闪避取消 parry_counter_stun 未定义——决定精英弹反是「可挣扎」还是「必死」】精英弹反玩家→30 帧硬直(combat:269),一击必杀下≈必死;player-control:72 称闪避可取消「任意动作硬直」,但 parry_counter_stun 是敌方施加的硬直,是否属可取消范畴未定义。建议:允许闪避取消但保留启动前摇(脱身需操作而非白给),并写入规则。

3. 【R3｜attacker_priority_window 是孤儿旋钮 + 命名/语义矛盾】Tuning(:268,默认 0,0-2 帧)声明,但 Formula 4 严格同帧、从不引用它=无公式绑定、不可调不可测;默认 0 更使招牌「一刀换一刀」互杀几乎永不触发。名「attacker_priority/优先」(暗示一方存活)又与 §8 内容「均死亡」(:92)及描述「互杀容差」互相打架。要么写进 Formula 4(把「同帧」放宽为 ±window 帧)并重估默认值(1-2),要么删除;建议统一改名 mutual_kill_*。

4. 【R4｜事件与载荷契约收口】(a) combat 发 ENTITY_KILLED,但 HUD KillStill 需具名 ENEMY_KILLED(跨评审:21);(b) PLAYER_DIED 由 combat(:129)与 player-control(:122)双重发布——指定唯一权威源(建议 combat);(c) 钉死 ENTITY_KILLED 完整载荷:attacker/target/result/direction + 带符号侧别(angle_between 无符号 0-180 无法区分左/右翼,而 Visual/Audio §1:293 要求「红墨从正确体侧迸出」,需带符号角或叉积符号)+ weaponWeight(红墨分档)+ 动画所需 KILL_FREEZE_ENTER/ACTIVE_ENTER 事件。

5. 【R5｜block_hitstop 具名登记 + 帧/毫秒时钟统一】block_hitstop=3 由 entities.yaml:313 首次具名(注「原为无名值」),combat 自身 Tuning 只在散文(:338「格挡 2-3 帧」)提及——combat 作为语义所有者应把它与 hitstop_kill/parry 并列正式登记。另 combat 在时序对齐处混用帧(顿帧 5/8/3)与毫秒(相机 shake 120ms,:125/:273);建议统一以帧@60fps 为规范单位、面向相机边界再转 ms(跨评审:24 / animation Q4)。

6. 【R6｜头部「Implements Pillar: 环境即武器」名不副实,降级措辞】头部(:6)声明本系统实现「环境即武器」,但相关内容仅 1 条 edge case(:209)+1 条 Open Question(:430)+一个不存在的硬依赖(:238)。建议降级为「为环境机关提供致死裁决入口」,并把机关致死路径显式标为待非 MVP 机关系统落地的 stub(与 B6 配套的文档准确性项)。

7. 【R7｜立身之本「玩家能理解我为什么死」零验收 + hit-stop 梯度/听觉预告缺 AC】(a) 全设计立足 :22/:352,但无一条 AC 测该点,末条「无 1 帧/1 像素误判」(:424)不可测——补结构化死亡复盘玩测 AC(死亡后被问死因,N% 能正确指认 背刀/该挡没挡/硬直被抓/空手 方达标)。(b) hit-stop 帧梯度(kill=5/parry=8/block=3/whiff=0,已具名注册、确定性可测)补回归 AC。(c) 视野外/背后听觉预兆(§5:349,最高优先级公平兜底)零覆盖,补基准式 AC(敌人进入攻击启动帧、命中生效前 ≥N 帧播方位化听觉预兆)。

8. 【R8｜AC 卫生 + 规范收紧(打包)】(a) AC7/AC14/AC15 把下游效果(敌人硬直/武器断裂/recovery)混入 combat 的 THEN——改写为 combat 可观测事件(PARRY_SUCCESS 载荷含 stun 帧;ENTITY_KILLED 先于 WEAPON_BROKEN 的事件顺序断言)。(b) 双刀两段连击(weapon:101)未纳入 combat「一次攻击=一活跃窗口」模型——显式声明:一次攻击=一活跃窗口=一次裁决=一次耐久结算,连击=N 次顺序攻击。(c) Formula 3「最近」用中心距离,有向挥砍弧下可能选中中心更近却在弧外的目标——指定度量。(d) suspend(可逆冻结,:217)与 shutdown(终态 clearActiveHitboxes,scene:104)须分别绑定不同生命周期事件,冻结路径走帧钟。(e) 术语消歧:resolve_hit 结果 WHIFF 与事件 ATTACK_WHIFFED 语义不同、伪代码硬编码 >120°/≤60° 应绑定 frontal_angle/backstab_angle 常量(禁硬编码平衡值)。

9. 【R9｜长刀「横扫」/锁链「缠绕」与 nearest-only 的调和(自 game-designer 的 blocking 下调,见 D4)】weapon-system:99 长刀实现说明实为「attackRange 最大」(仅范围,与 nearest-only 兼容),锁链:104「范围缠绕」为特殊能力风味名——weapon-system 并未字面要求「一刀命中多个敌人」,故不构成硬机械矛盾,combat 可照 nearest-only 实现。真实待办:宽横扫笔触视觉穿过多体却只死最近一个会读作 bug、冲撞「入体点即真相」可读性;且无 owner 裁决近战 AoE 是否对 nearest-only 破例。建议武器/战斗层显式声明长刀/锁链为「攻击范围」而非群体命中并解决视觉可读性,或在玩测中决定是否破例。

### Specialist Disagreements
【D1｜机关致死项(B6)的严重度:阻塞 vs 建议】systems-designer/gameplay-programmer/qa-lead 判其为 blocking;game-designer 判为 recommended(方向是机关→战斗,不阻塞实体对实体核心)。我的裁定:矛盾真实且已对源核实(collision:53/168 vs combat:123/238 vs weapon:132,机关 GDD 不存在)——故列入 blocking,与三位一致;但采纳 game-designer 的范围限定:它不阻塞实体对实体的核心战斗(可先照 nearest-only 单目标实现),仅阻塞「环境即武器」支柱路径与 combat↔collision 契约,应在任何机关致死代码 / 架构阶段前解决。这是一次「拆分严重度」的居中裁定,非静默选边。

【D2｜本评审 vs 2026-07-18 跨评审「无 blocking」结论】07-18 跨评审判 CONCERNS、明称「无阻塞性跨 GDD 矛盾/无阻塞设计问题」,且未 surface B1/B2/B3/B4。我与四位专家 + game-designer 的异议一致,并据两点核实结果不采信该「无 blocking」于这些项:(a) 这些是 INTRA-文档 矛盾(公式 vs 自身示例、Formula 2 vs Formula 4、Detailed Rules vs Visual/Audio §2),跨 GDD 契约评审结构上本就不为捕捉此类而设,per-system design-review 才是——属覆盖范围差异,非事实冲突;(b) 07-18 报告自述其场景 + 一致性两遍因 timeout/429 限流「未完成」(该报告 line 8/46)并建议择机重跑,故其「无 blocking」在这些维度不具权威。注:07-18 确实抓到并与本评审相互印证的项(Frame-Clock/Hit-Stop ADR、PLAYER_DIED 双发布、击杀事件命名、帧/ms 单位、getActionStateView 扩展)依然成立,已并入 B7/R4/R5。

【D3｜Formula 1「三处互斥」的精确度(不改结论,便于修订)】game-designer 称方向向量在「公式变量/示例/表头」三处互斥。核实后:表头(:60)与示例(:148)其实彼此一致、且都指向正确意图(target→attacker),仅 Formula 变量定义(:135/140)+ entities.yaml:222 写反。即 2 正 vs 2 误,而非「三处互斥」。这不改 B1 的严重度或修法,仅提示修订者:示例与表头是正确基准,把公式对齐到它们即可,不必从零重构。

【D4｜AoE 项自 blocking 下调为 recommended(R9)的理由】game-designer 将长刀横扫/锁链缠绕框定为「weapon-system 要求一刀多杀」的硬三方矛盾。核实 weapon-system:99 长刀实现说明仅为「attackRange 最大」、与 nearest-only 兼容,并未字面要求多目标致死;game-concept:421 亦只述「攻击范围大、速度慢」。故我按「剔除夸大」将其从 blocking 下调为 recommended——真实问题(横扫笔触视觉 vs nearest-only 可读性 + 近战 AoE 是否破例无 owner)仍保留,但严重度与「硬机械矛盾」不符。

【一致之处】四位专家在 B1(方位向量写反)、B2(结算模型矛盾)上高度收敛,我逐项对源核实后完全采纳;systems-designer 的 NaN/退化输入(B4)、gameplay-programmer 的耐久双扣(B5)与目标状态接口(B7)均经核实成立,非理论边界。

### Senior Verdict — creative-director
战斗系统结构完整(8/8)且是全项目与三大支柱对齐最深的一份,Visual/Audio「可读性即公平」(方位入体点、耐久调制刀鸣、hit-stop 梯度、背刀听觉兜底)为全套 GDD 最出彩处;但它携带 8 项已逐条对源核实的阻塞矛盾,且每一项都正压在「一击必杀」公平支点上——Formula 1 方位向量写反(正面/背刀判反,同错已登记进 entities.yaml)、即时 resolve_hit 与批处理 resolve_frame 两套结算模型自相矛盾且同帧平手规则未定、胜利时刻同时被写成「玩家存活」与「玩家溶解」、角度退化输入(NaN/零向量)会静默走向 KILL、耐久双重扣除、机关致死路径三方冲突无 owner、目标状态只读接口在玩敌两侧均未承诺。这些是对源核实过的真矛盾而非理论边界,2026-07-18 跨评审「无 blocking」未能覆盖它们(其场景/一致性两遍自述因限流未完成)。判定 NEEDS REVISION:设计意图与结构稳固,属强地基上的定点修复而非重写;因触及 9 个系统、4 条公式、需新增 Frame-Clock/Hit-Stop 权威 ADR 与结算模型定义,scope 为 XL。
