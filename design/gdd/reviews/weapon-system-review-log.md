# 设计评审日志 — 武器系统 (`weapon-system.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** L
- **Specialists:** game-designer, systems-designer, qa-lead
- **Blocking:** 8 | **Recommended:** 9
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 — 八节全部齐备。Overview(L9)/Player Fantasy(L25)/Detailed Rules(以「## Detailed Design」为题 L35,含「核心规则/Core Rules」子节——仅标题措辞偏离标准『Detailed Rules』,内容完全满足,不扣分)/Formulas(L137)/Edge Cases(L214)/Dependencies(L244)/Tuning Knobs(L273)/Acceptance Criteria(L395)。另含额外章节:Visual/Audio Requirements(L303)、UI Requirements(L370)、Open Questions(L455)。完整性不是问题所在——所有缺陷都在各节内部(公式矛盾、缺 AC、契约未定义),而非缺节。

### Blocking(须在实现前解决)
1. 【公式示例数值自相矛盾 — 阻断核心 Logic 单测】三位专家一致,已对源核实。GDD line 164 写双刀 wear=1.5 →「耐久-20×1.5=30 耐久/次(格挡 3-4 次即断)」,与档位表(L182 wear=1.2)、示例(L190 wear=1.2)、AC(L409 wear=1.2 消耗24)、Tuning 默认(L286 0.8-1.2)全部冲突;且 60/30=2 而非「3-4」,档位表自己也写「2-3」。耐久公式=Logic=BLOCKING 单测,测试作者无法判定 1.2 还是 1.5 权威。修:L164 统一为 wear=1.2、cost=24、约 2-3 次。

2. 【耐久数学退化 + 参数范围跨节矛盾】systems-designer + qa-lead;HUD GDD 佐证,已核实。(a) 公式1(L141)`D - c×w` 无 max(0,…),散文(L159)与 registry(entities.yaml:182)却称输出 [0,150];5% 耐久拾取(edge case L230,60×5%=3)后任一动作即负。核实:registry notes(L183)已写「floors at 0」——意图已记录,故此为『字面表达式须与既定意图一致』,须同步改 GDD L141 + registry L182,否则程序/测试按字面实现得负值。(b) 公式3(L196)除 durabilityMax:edge case(L240)只钳 tier/wear≥0.1,未钳 base;base=0 / 缺字段(L242 未给默认值)/ 空手(无当前武器)→ 除零;HUD L194 独立要求「武器系统亦应保证 max≥1」。(c) 范围跨节打架:Tuning(base 60-200 / tier 0.5-2.0 / wear 0.5-2.0) vs 变量表(tier 0.6-1.5、Dmax 60-150) vs edge-clamp 0.1 vs registry [0,150];base=200×tier=2.0=400 越界,base=60×tier=0.5=30 且单格 20×2.0=40 → 一格即断,核心循环无法完成。修:每参数定唯一权威范围、加 max(0,…)、保证 max≥1、空手抑制公式3、缺字段默认>0。

3. 【事件/接口契约相对已 APPROVED 的下游(HUD/动画)过时或缺失】qa-lead;逐行核实于 hud-system.md 与 animation-system.md,07-18 cross-review(L64)已追踪。①DURABILITY_CHANGED + WEAPON_PICKED_UP 须带 {current,max,severity(healthy/worn/critical)}——HUD L200-201 明标〔上游·阻塞〕,拾取 5% 战利品显示为「满」= HUD L202「会害死玩家的谎言」;②getCurrentDurability() 快照(含 severity)供 HUD Boot 水合(HUD L202-203);③PICKUP_TARGET_CHANGED 发布者(weaponId+displayName、进/离语义)——无任何 GDD 发布,HUD L215〔上游·阻塞〕,就近解析归武器系统(edge case L226)(吸收 game-designer 的『拾取提示无发布者』);④命名冲突 getCurrentWeapon()(武器 L264 冻结、combat L121 一致) vs getEquippedWeapon()(animation L138)——须定唯一权威名;⑤接口稳定清单(L264)遗漏 combat 依赖的 canBlock 访问器与空手态查询(combat L121/231);⑥动画需 getDurabilityTier() 公布(animation L307)+ WEAPON_BROKEN 带断裂位置(animation L290)+ durability_tier 撞名(武器 tier=上限系数 0.6-1.5 vs 动画裂纹需 current/max 比值)。注:此为『已知但传播未执行』——GDD 自 07-14 未改、HUD 07-18 才 APPROVED;须 /propagate-design-change,at/before architecture。

4. 【consumeDurability 触发语义未定义:命中时机 + 弹反路径/门控】systems-designer;registry+combat 核实。(a) 命中扣耐久时机未分:挥空/接触/命中盾/击杀四者各扣否?规则2(L60)只说「命中敌人/物体」;L186 校验称「每敌 1-2 次命中」——与一击必杀支柱冲突(一刀即杀则 10 命中=10 杀,非 3-5 敌×1-2 命中)。核实:combat 有独立 ATTACK_WHIFFED 路径(combat L219/339),故挥空『很可能』不扣,但武器 GDD 须明写。(b) source 枚举 {hit,block,hazard}(L149)不含 parry,消耗表(L67)却列「弹反=0」;registry parry_window_check(L196)仅看 frames_since_block_pressed,无 hasWeapon/canBlock 门控。核实(机制是否已在他处):combat 已有空手即死(L207)与长枪无防御致死(L73)行——故此为『优先级/归属不明』非『完全缺失』(校正 systems-designer 的『幽灵弹反』表述)。修:明写弹反不调用 consumeDurability;显式规定门控(需 hasWeapon && canBlock,或死亡优先于弹反计时)。

5. 【两条 AC 不可独立测试】qa-lead;已核实。L443「耐久条显示红色且刀鸣音效变哑」把音频断言塞进 AC——违反 coding-standards『What NOT to Automate:音频/手感』,且音频系统属 VS 非 MVP;拆为 Logic AC(耐久=8% 时 DURABILITY_CHANGED 发 current=8/max、severity=critical)+ ADVISORY 手动证据。L453「属性更新在 1 帧内完成(无卡顿)」——「无卡顿」不可测量、「1 帧内」含糊;改为可测预算(装备 ≤X ms、装备期间无帧>16.67ms)。AC 是测试门禁,两条失格即阻断门禁。

6. 【投掷:招牌情感抉择无对应机制 — 档内 Fantasy vs Rules 矛盾】game-designer + systems-designer;已核实。Player Fantasy(L31)把「把它掷入某人的咽喉」列为两个「最锋利的抉择」之一,game-concept 也列「投掷武器」(L415)/「飞刀」(L413);但 Detailed Design 无投掷机制,投掷仅作酒坛未细化「例外」(L104)+ Open Q#2(L458),且与单武器 Rule 6 自相矛盾(投出唯一武器=即刻空手)。二选一:定义投掷契约(是否消耗整把、range/击晕、投后是否空手、动词归 player-control/combat、武器提供数据)或从 Player Fantasy 删除。此类档内矛盾正是 per-system 评审能抓、cross-review 结构上抓不到的。

7. 【空手:档内 Fantasy vs Rule 矛盾 + 恢复性契约未定义】game-designer 提出(主张强制兜底)——我裁决并在 disagreements 标分歧。核实:Player Fantasy L33「只要你还活着,你的手就永远不会空」vs Rule L222 明确不设保底武器「夺刀或死」,档内自相矛盾。校正 game-designer 的『无能为力被秒/无能动性』:cross-review L56 已确认空手仍保留闪避+无敌帧(combat 结算查 iframe)——求生能动性存在,仅无进攻能动性。缺陷收窄为:①档内矛盾(须改);②无『玩家总能回到 Armed』的恢复性保证,耦合未定的敌人掉落分布(Open Q#4)与未设计的关卡/机关。修:解决档内矛盾(软化幻想文案 或 补最小恢复保证,归属武器系统);公平性求生窗口带入玩测。

8. 【格挡缺乏主动生态位 → 招牌『赌命格挡』幻想有崩塌风险】game-designer 主张升 blocking;cross-review(L35)/Open Q#5/qa-lead 定为玩测警告——我裁决并在 disagreements 标分歧。核实:格挡耗 20(2×)、仅正面、无反击;parry(registry:0 耗 + parry_counter_stun 30 帧反击窗,combat L269)与 dodge(0 耗 + 10 无敌帧,registry dodge_iframe_check)皆免费。校正 game-designer 的『数学上被支配、任何数值都救不了』:格挡并非严格被支配——parry 需 6 帧(~100ms)执行窗、dodge 需走位,格挡是『可靠但费耐久』的选项;真正缺口是它现读作『执行失败的兜底』而非『主动的英雄式赌注』。因触及核心支柱 + 本系统招牌幻想节拍,我建议升级为 GDD 级设计决策:在 GDD 写明格挡专属生态位(如多段/不可闪避的攻击、被逼墙角无闪避空间、长按覆盖更宽角度),机制调参可留玩测。

### Recommended
1. 【一击必杀下的武器身份 — 双刀/短刀恐为陷阱选项】game-designer + systems-designer。核实:combat 只结算最近单目标、防群杀(combat L17/56/197),故单目标连段无价值(第一刀已杀);双刀付最高耐久(L102/182)+ 连段中途断裂第二段不发(L238)换近乎无用的「连续攻击」。请用 1HK 里真正重要的维度重述武器差异:reach(先手)、startup、攻击弧/角度、能否格挡弹反、耐久——而非连段数;并定义双刀两段的耐久计费(算 1 次 hit 还是 2 次)。

2. 【死字段 canParry + 欠定义 weight】三位专家。核实:canParry(L52)从未被任何规则/公式/边界引用(对照 canBlock 有完整处理);weight(L54)仅『影响手感/动画』无机制规则——先手制 1HK 里若影响移速/startup 即重大杠杆,违反『no hand-waving』。修:给 canParry 规则(很可能即弹反门控,呼应 blocking-4)并逐武器赋值,或删除;明写 weight 机制效果或显式标为纯表现。

3. 【Dependencies 表遗漏 VFX + 音频系统】game-designer + systems-designer。核实:庞大的 Visual/Audio Requirements(L303-368:刀鸣退化、崩口 sprite、化墨断裂)由 VFX(#13)+ 音频(#14)实现,二者均不在依赖表(L246-261)。补入(VS-tier、软依赖)并显式标注:多通道『手腕上的倒计时/刀鸣渐哑』要 VS 才到位,MVP 只有 HUD 耐久条 → 早期玩测会系统性低估『借来的时间』体验。

4. 【『环境即武器』在 MVP 近乎无法兑现 + 头部过度声称】game-designer。核实:隐藏/环境武器仅表格 specialAbility 字符串(L104)无真机制,酒坛投掷与单武器冲突,支撑系统(#11 机关)属 VS/Not Started;Overview(L19)/Fantasy(L33)却作招牌。另:GDD 头(L7)称本系统 implements『环境即武器』,但该卖点实由机关系统拥有,武器系统只是『呼应』。修:MVP 幻想主张里降级/剥离『环境即武器』,或补 1-2 件带完整规则的隐藏武器。

5. 【注册跨边界字段 + 给 attackRange/attackSpeed 实数值 + 强化数据加载 AC】systems-designer + qa-lead。核实:attackRange/attackSpeed/weight/canParry 被 combat(L129)/动画(L131)消费却未进 registry(仅登记 durability_max/tier/wear/can_block);二者全文无实数值仅相对措辞,AC(L399)只验『非空』→ attackRange=0/attackSpeed=0 可过验收却使战斗不可实现(speed=0 节奏除零、range=0 无判定)。修:登记字段;给具体值或显式延后;AC 从『非空』升为『>0 且逐武器具体值(durabilityMax 100/90/60/100/150、长枪 canBlock=false)』并覆盖隐藏武器。

6. 【本档『双向一致性检查』给出虚假信心】systems-designer + qa-lead。核实:L268-271 只自证 input/collision/scene(容易的三项),遗漏三个硬下游 combat/HUD/动画。combat 确一致(combat L251 已回列武器),但 HUD 与动画已契约漂移(见 blocking-3)。修:补列三消费者并如实标注漂移项。

7. 【约十项已规定却无 AC 的行为 + AC 未打 story 分型】qa-lead + systems-designer。核实缺 AC:空手不能格挡/弹反(规则4,现仅『不能攻击』L425)、hazard 消耗、配置钳制(L240)、缺字段默认(L242)、就近拾取(L226)、双刀第一段断则第二段不发(L238)、DURABILITY_CHANGED 直接断言、单武器不变式(规则6)、场景 shutdown→unloadWeapon 武器侧;多为 Logic=按项目自身分型属 BLOCKING 测试。另:逐条 AC 打分型(Logic/Integration/Visual/UI/Config/Perf,HUD/动画 GDD 已做);收紧空手移动 AC(『正常执行』→『移速=持械态、闪避 iframe=持械态』)。

8. 【三项幻想风险带入 MVP 玩测并给量化通过判据 + 补体验 AC】qa-lead + game-designer。格挡 vs 闪避/弹反 生态位(高技巧下格挡使用率)、空手求生窗口公平性(空手→重武装中位时间)、敌人掉落耐久分布(Open Q#4,经济总闸——使 AC15 的『5%』成为真实点而非任取)。注:我下调 game-designer『coding-standards 要求体验 AC』的表述——标准要求『可测 AC』并提供 ADVISORY 感受证据路径,体验 AC 是好实践非硬性违规。

9. 【Breaking 时长 + 重生武器态未定义;durabilityMax 取整】systems-designer。Breaking 称瞬态(L112)但 shatter_freeze_ms=150 + VFX 400-600ms 暗示有时长——1HK 下 150ms 输入锁=可被第二敌无解秒杀的窗口(呼应 Fantasy『慌乱 250ms』与空手公平性);须定 Breaking 时长及期间可否闪避/被杀。重生/场景内死亡武器态未定义(unloadWeapon 只覆盖 shutdown;1HK=高频死亡)——耦合『起始武器』Open Q。durabilityMax=base(int)×tier(float) 可非整 → 声明 round() 且保持 int,否则百分比可能永不达 100%。

### Specialist Disagreements
1) 【格挡严重度】game-designer 主张硬 blocking 且『数学上被支配、任何数值救不了、玩测只会确认格挡已死』;07-18 cross-review(L35)+ weapon Open Q#5 + qa-lead 定为『玩测警告』。我的裁决:升级为 GDD 级设计决策(须在 GDD 写明格挡专属生态位),因触及核心支柱+招牌幻想;但我否定『被支配』的绝对表述——registry 证实 parry 需 6 帧执行窗、dodge 需走位,格挡是可靠但费耐久的选项,真正缺口是它读作『失败兜底』而非『主动赌注』。且生态位机制牵涉 VS 级 combat/enemy-ai 攻击词汇,故『先在 GDD 声明生态位、机制留玩测』是折中。是否硬门禁于实现前——交你裁决。

2) 【空手恢复】game-designer 主张强制兜底(faucet/floor 或空手主动动词);现设计(rule L222)刻意不设保底以制造『夺刀或死』压力=正是该幻想。我的裁决:现设计取向可辩护且支柱对齐;缺陷收窄为档内矛盾(fantasy L33『手永不空』vs rule L222)+ 无恢复性保证,且 cross-review L56 已确认空手保留闪避+无敌帧(非『无能为力』)。修档内矛盾为 blocking、公平性留玩测;是否加硬 faucet 交你裁决。

3) 【公式1未钳制的危险程度】systems-designer 称会『级联出负百分比喂给 HUD 渲染负填充』。我下调此 severity:registry notes(L183)已写『floors at 0』,HUD 亦已在 L196-197 钳 current<0 / current=0-未断裂态——退化基本被下游拦截。仍保留为 blocking(字面表达式须与既定意图在 GDD+registry 两处一致,以免测试/实现按字面编码),但危险程度低于其表述。

4) 【与 07-18 cross-review『no blocking』的关系 — 非冲突,须说明】该 cross-review 自标 scenario 通道未完成(L46『dedicated scenario agent did not complete』、L84『rate-limit 解除后重跑确认』),且结构上是 cross-GDD 评审,天然抓不到档内矛盾(公式示例 vs 档位表、fantasy vs rules、表达式 vs 散文、缺/不可测 AC)。三位 per-system 专家抓到的正是这些档内缺陷。故我的 NEEDS REVISION 与其 CONCERNS 处于不同维度,不构成推翻。

5) 【专家共识】三方均导向 NEEDS REVISION(game-designer 明写;systems-designer『必须在实现前解决』;qa-lead『这些修复前 BLOCKING 测试门禁无法满足』),我在独立对源核实后同意,并对上述 3 处做了降级/重构而非照单全收。

### Senior Verdict — creative-director
武器系统 GDD 结构完整(8/8),是本套 GDD 中文档质量最高者,与三大支柱强对齐、风格-机制映射(刀鸣退化/化墨断裂)出色——三位专家与 07-18 cross-review 一致认可其内核。但尚未达可实现标准:存在已核实的档内矛盾(双刀 wear 1.5 vs 1.2 阻断核心 Logic 单测;投掷与『手永不空』两个招牌幻想节拍无规则支撑)、退化的耐久数学与跨节参数范围冲突、以及相对已 APPROVED 的 HUD/动画 GDD 已过时的事件/接口契约。裁决 NEEDS REVISION——修复以校正与契约传播为主(多数已在架构清单中追踪),非重新设计;『赌命格挡』与『空手恢复』两处幻想风险需明确设计决策,我建议在 GDD 层解决而非全部推给玩测,并已标出我与 game-designer 在严重度上的分歧。scopeSignal=L(3 公式、7→9 依赖、修复触及 weapon/HUD/animation/combat/registry/player-control 5-6 系统 + /propagate-design-change 跨 5 系统);紧邻 XL,契约传播是主要 scope 风险,producer 应按『L 带 XL 风险』核实后再排期。
