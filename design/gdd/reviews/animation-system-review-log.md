# 设计评审日志 — 动画系统 (`animation-system.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** XL
- **Specialists:** game-designer, gameplay-programmer
- **Blocking:** 7 | **Recommended:** 9
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 — 8 项必需节全部到位且质量在项目中属最强之一：Overview / Player Fantasy / Detailed Design(=Detailed Rules) / Formulas(F1–F4) / Edge Cases / Dependencies / Tuning Knobs / Acceptance Criteria。另含 3 个加分节（Visual/Audio Requirements、UI Requirements、Open Questions Q1–Q14）。无缺失节。注：结构完整不等于可实现——见 blocking。

### Blocking(须在实现前解决)
1. [架构闸门·GDD 自标 Q2🔴·跨评审🔴] Frame-Clock & Hit-Stop Authority ADR 须先于实现落地，须一并钉死四处：① 顿帧触发权矛盾——F4(:222)说动画自调 HitStopService.freeze()，依赖表(:139)说 requestHitStop() 由战斗调用，二者互斥且 combat 通篇无帧钟概念；② 缺 f5「冻结释放」具名事件——AC-HD-3 要 shake 恰在 f5，但只定义了 KILL_FREEZE_ENTER(f0)，须补 KILL_FREEZE_EXIT；③ 单位统一——combat/animation 用帧、camera 用 ms(5f 仅压在 camera 80–120ms 下沿)，定帧@60fps 为规范并回改 camera；④ 逐实体「冻结我的帧计数器 N 帧」契约(player-control 现仅场景级 suspend/resume)。Owner: technical-director + combat。[game-designer + gameplay-programmer]

2. [接口闸门·GDD 自标 Q1🔴·已核验] 上游 getActionStateView() + 帧计数器冻结契约未交付。已核 player-control(:116/:228/:235)仅公布 getCurrentAction/getFacing/isInActiveFrames 且「签名不得更改」；enemy-ai 缺对等只读快照。动画 F2/F3 帧下标、活跃象限冻结、全部 [GAP] 类 AC(FS-1/FS-6/CS-1/FA-3/TR-1/HD-2/HD-5)依赖它——交付前只能对 mock 单测、集成判定长期 RED，勿据 stub 单测判 Done。缓解(见分歧)：getActionStateView() 属新增方法、不改现有签名，可加性交付，比「接口冻结无法动」的框定更可解。Owner: player-control + enemy-ai。

3. [最强新发现·未被任何 Open Question 覆盖] 击杀顿帧锁死玩家闪避 → 多敌「廉价死亡」。pairwise 顿帧在玩家斩杀 A 时冻结玩家自身 5f(83ms)，Edge Case(:249)规定冻结期 dodge 输入只缓存、release 才执行；而第二攻击者 B 在 pairwise 下不被冻结、继续推进，其活跃帧若落入该 83ms 窗口，玩家「读对 B 却被自己的击杀奖励锁住」而必死、无法回溯——直接违背一击必杀「每次死亡可回溯」支柱与 combat「看不懂的死=廉价的死」禁令。须 game-designer 三选一：①玩家击杀顿帧期给 i-frame；②有第二攻击者活跃时抑制/缩短玩家侧顿帧；③只冻结受击尸壳+世界视觉、玩家保持 live(亦更贴「背景静止、只有你高速」幻想)。与 dodge-cancel(下条)耦合。Owner: game-designer + combat。[game-designer]

4. [跨系统矛盾·已核验·2026-07-18 跨评审漏项] crack_tier_thresholds=[66%,33%] 与权威「三处齐声」severity 模型[30%,10%]互斥。已核 weapon-system(:365-368 健康100-31%/磨损≤30%/近断≤10%，且明写「每武器3磨损状态sprite·阈值切换叠加裂痕层」由武器拥有)、hud-system(:60)、entities.yaml(:343「刀身裂纹/刀鸣/HUD 三处齐声须共用同一阈值」)。动画自建 66/33 且自持阈值，使刀身在 66% 已裂而 HUD/刀鸣在 30% 才变档、「三处齐声」崩溃；违反动画自身 Rule 1(不拥有权威数值)；AC-WD-4(66/33) 与 HUD AC(30/10) 不可同时满足。须删 crack_tier_thresholds、改消费武器 severity 枚举(healthy/worn/critical)，并修 Interactions 表(:132 轮询用错字段「durability_tier」——那是耐久上限倍率非磨损比，应为 durability_current/max→severity；动画 Tuning :326 自己也提醒此区别)。Owner: animation(消费) + weapon(公布 getDurabilityTier/severity)。[gameplay-programmer]

5. [跨系统矛盾·已核验·跨评审漏项] dodge-cancel 时序：动画 +1 帧 vs player-control「立即取消」。已核 player-control(:184「活跃帧中按闪避=立即取消进入闪避」，无延迟，理由=闪避是唯一逃生手段)；动画 Edge Case(:248)却定「该帧 hitbox 先结算、dodge f0 延后 1 逻辑帧」并把 dodge_cancel_latency_frames=1 列为动画拥有。二者对「取消是否即时」互斥，且该值决定 hitbox 是否结算(=combat/player-control 权威，非动画所有，违反 Rule 1)。动画自标「⚑ game-designer 拍板」。须移除动画侧该规则，交 game-designer + player-control/combat 定唯一语义；与击杀顿帧锁死条耦合(若 hitbox 结算→触发击杀顿帧→锁死)。Owner: game-designer + player-control/combat。[gameplay-programmer]

6. [跨系统矛盾+内部矛盾·已核验] 死亡序列的 shake 与时序。(a) 玩家死是否 shake：动画(Rule7 + AC-HD-10 对称锁 BLOCKING) + combat(:309「敌我共用」含 shake)要求玩家死与敌死逐项对称含 shake，但 camera(:86)明文「死亡镜头不使用震动(用凝止不晃动)」——AC-HD-10 必对 camera 规格判 FAIL。这是守护「你不会成长得越来越强」反支柱的创作级裁决：字面时间线对称(动画/combat) vs 分量对称+施加/承受诗意区分(camera：敌死=shake/施加、玩家死=凝止/承受)。camera 是 3 份文档中的孤例但理由最具体，我的倾向见分歧(偏 camera)。(b) Rule7 步骤② 内部自相矛盾：把「音乐硬切+刀鸣+shake」打包标「(冻结释放帧)」=f5，但 VA-4(:393)/VA-5(:405,416)/AC-HD-8(:493) 均定音乐硬切+刀鸣在 f0(KILL_FREEZE_ENTER)、仅 shake 在 f5；照 Detailed Rules 实现会把「刀落即静默」晚 5 帧(83ms)、毁掉签名同时性(第三支柱命门)。combat(:309「同帧 shake」)有同款打包 bug。须在 ADR 的死亡序列批准中一并裁定 (a) 玩家死 shake 归属 + 重写 Rule7 步骤② 拆 f0/f5 + 回改 combat。Owner: creative-director + combat + animation + camera。[gameplay-programmer + game-designer]

7. [由 Q7🟡 升级为 ADR 决策] 预告「软逻辑节流」语义须在 Frame-Clock ADR 内钉死。Rule3/F2/F3 采「固定 60fps 逻辑 + 渲染采样」，卡顿时按 keyPose 抽样预告姿态；精英 telegraph 8–12f(133–200ms)已处人类反应下限，公平性只在「learn-by-death 记住固定视觉签名」下成立。须明确 telegraph 阶段是逻辑节流(每姿态确定性可见)还是逻辑自由跑+渲染采样——二者是根本不同实现，直接决定核心难度内容是否公平。Moderation：F3 已给渲染侧底线(min_telegraph_render_frames)，故 telegraph 非「已坏」，但该确定性分叉须 ADR 级先定方可实现。Owner: enemy-ai + animation(并入 Q2 ADR)。[game-designer，我下调其「独立运行时阻塞」框定]

### Recommended
1. [MVP 幻想分区] 显式声明 MVP 只交付帧锁管线 + 2/3 可读性通道(精灵内烘焙的②墨密度阶跃 + ③剪影轮廓)，而 VFX 拖尾(通道①)、刀鸣/音乐硬切/化墨归白/斩杀红/去饱和 均属 Vertical Slice(VFX #13 / 音频 #14，MVP 缺席)。须：新增一条不依赖 VFX/音频的 MVP 可读性验收闸；重界定 AC-TR-4 为测「动画拥有的拖尾层开关+相位真值」布尔(MVP 可单测)，可见拖尾外观标注 VS 层；声明「动画在 MVP 只算管线完成、非幻想完成」。[game-designer + gameplay-programmer 合并]

2. [幻想诚实] 承认 pairwise 顿帧使「凝固成一幅水墨」签名只在 1v1/终结一击真正成立——群战斩杀 A 时其余 1–10 敌在留白里继续滑动、定格沦为局部。Player Fantasy 全程按 1v1 tableau 描述，须补一句「签名定格为决斗/收尾节拍设计，群战主动降级以保他敌预告」，并给关卡/遭遇设计提示(把最具记忆点的击杀安排为 1v1 对峙或收尾一击)。[game-designer]

3. [瞄准保真玩测] 8 象限 + 迟滞(最大 27.5° 偏差，已核 F1) 在无锁定/挥空即死下的瞄准反馈与死姿几何诚实性须玩测：①玩家视觉朝向可与机械朝向差近半个正面锥，或催生「我明明对着他」的死；②契约澄清死姿几何以 combat 实际命中角为准、而非动画迟滞象限。并入 Q13 最高优先玩测。[game-designer]

4. [格挡可读性] 为「攻击被格挡」补一个攻击方可读的动画反馈拍(哪怕轻微收势受阻)。现 Rule7 只定义防御方反应，攻击方读「我被挡了(而非杀了他)」全靠敌人格挡姿态 + VS 层 VFX/音频；MVP(无 VFX/音频)下无法即时区分「挡下/杀死」，削弱格挡本已脆弱的生态位(跨评审 :35 警告格挡或被 0 耗闪避/弹反挤为劣势动作，威胁武器「明知刀撑不过几次仍举刀」赌命幻想)。[game-designer]

5. [下游契约互认] scene-management 未认领 DEATH_ANIM_COMPLETE 消费与 husk 强制 despawn——AC-HD-7(转场不被死亡剪辑阻塞) + AC-PF-4(30 分钟 soak 显存回落，否则 husk 泄漏)无对端。须在实体生命周期 ADR(Q3)让 scene-management 认领。[gameplay-programmer]

6. [文档陈旧·已核验] block_hitstop 已于 entities.yaml(:313)注册为具名常量=3(source=combat，referenced_by 含 animation)，但动画 F4(:219)/Q5(:527) 仍写「待命名+注册」、AC-HD-1(:486) 用「2-3」区间。更新动画：引用注册常量 block_hitstop=3，删「待注册」表述与 2-3 歧义。[gameplay-programmer]

7. [事件所有权·已核验] PLAYER_DIED 双发布者：combat(:129) 与 player-control(:122) 都发布，动画订阅它驱动死亡路径(:288/:291)。须定唯一权威发布者(跨评审 :22 已列)；动画 double-kill 边界(:251)是掩盖非解决。[gameplay-programmer]

8. [可测性] AC-HD-10 对称锁用 ms 区间/不定值，无法断言「逐项相等」：化墨归白「~300–500ms」、去饱和→回色时长未定、combat 侧静默「~400-600ms」而动画侧「持续到化墨归白结束」。须把死亡时间线每步定为确定帧数(@60fps)方可自动化对称判定(与死亡序列条 co-resolve：若为 shake 放宽 AC-HD-10，其余节拍仍须确定时长)。[gameplay-programmer]

9. [契约·已核验，解法在本地] 动画(:290)期望 WEAPON_BROKEN「含断裂位置」以定位碎裂叠加锚点，但已核 weapon-system(:70/:135/:265)的 WEAPON_BROKEN 无位置载荷。惟动画自己已暴露 getAttachPoint(weaponTip/weaponBase)(:143)——更简解法是动画在断裂帧本地派生锚点、无需武器改事件载荷。须澄清 AC-WD-2 shatter 锚点来源，避免无谓的跨系统契约变更。[gameplay-programmer，我下调「武器须改」框定]

### Specialist Disagreements
1) [跨 GDD 矛盾·须创作裁决，不静默选边] 玩家死亡是否 shake：动画(AC-HD-10)+combat(:309) 主张字面对称含 shake；camera(:86) 主张玩家死用「凝止」无震(施加/承受之别)。我的倾向偏 camera——Player Fantasy 明写「那一刻你不欢呼，你在呼吸」，对自己之死施加强 shake 读作「胜利/施加」，凝止更贴「呼吸/承受」，且 camera 版本仍守反支柱(分量对称)。故建议将 AC-HD-10 放宽为「除 shake 外全节拍(顿帧/停留/静默/刀鸣/化墨归白/去饱和)逐项对称」、Rule7 步骤② 区分玩家/敌人 shake。但这是 me+combat+animation+camera 的联合创作决定，须用户/联署确认，不由我单方拍板。\n2) [我 vs gameplay-programmer·严重度] B2 接口闸门：gameplay-programmer 把 getActionStateView 框定为受 player-control「签名不得更改」约束的协调式硬改。我评估——getActionStateView() 是新增方法、不触碰那 3 个被冻结的现有签名(冻结只约束「现有签名不得更改」)，故可加性交付；粗粒度 suspend/resume 冻结已存在、只需扩逐实体微冻结。B2 确实阻塞，但比「接口冻结动不了」更可解，是常规契约传播 + 一处冻结粒度扩展。\n3) [game-designer vs gameplay-programmer·可调和] AC-TR-4：game-designer 称其为「假信心」(测的拖尾 MVP 不渲染)；gameplay-programmer 称若动画拥有相位真值布尔则可单测。二者各对一层——调和方案：动画拥有「拖尾层开关+相位真值」(AC-TR-4 测此布尔，MVP 有效)，VFX 只画墨的可见外观(VS 层)。把所有权接缝写明即两者皆成立。\n4) [我对 game-designer B3 的下调] 预告软节流：我把它从「独立运行时阻塞」降为「Frame-Clock ADR 内的必需决策」，因 F3 已给渲染侧底线，telegraph 非「已坏」；确定性语义分叉仍须 ADR 级先定，但不是独立缺陷。\n5) [核验局限] 我逐条源文件核验了 camera/weapon/hud/player-control/combat/entities.yaml 的被引用行(三处矛盾+三处齐声+block_hitstop+WEAPON_BROKEN 载荷 全部证实)；未深读 enemy-ai.md，故敌方对等快照/telegraph 所有权的细节以动画侧 Q1/Dependencies 的自述为准，是本次唯一未独立核验的依赖侧深度。

### Senior Verdict — creative-director
动画系统 GDD 的结构与支柱对齐属项目最强之一(8/8 节完备、纯表现消费者定位、帧钟纯函数、生死对称锁、AC 高度可测)，但它把两大幻想(读懂即活、签名击杀)的兑现压在 MVP 缺席的 VFX/音频与两道尚未落地的架构基建(Frame-Clock & Hit-Stop Authority ADR、上游 getActionStateView()+帧计数器冻结契约)之上；经逐条源文件核验，确认三处被 2026-07-18 跨评审漏掉的实质跨系统矛盾(刀身裂纹 66/33 vs 权威三处齐声 30/10、玩家死亡 shake vs 相机「凝止不震」、dodge-cancel +1 帧 vs 玩家控制「立即取消」)、一处最强且未被任何 Open Question 覆盖的多敌击杀顿帧锁死闪避公平漏洞、以及 Rule7 顿帧时序自相矛盾——其中击杀顿帧锁死、裂纹阈值、玩家死 shake、Rule7 时序、dodge-cancel 五项为本次对抗评审新surfaced。设计本身稳固、非结构性缺陷，故判 NEEDS REVISION 而非 MAJOR：须先落两道架构闸门、修三处矛盾、补击杀顿帧公平决策、并显式做 MVP 幻想分区，「读对就能活」方能在核心里程碑真正成立。scopeSignal=XL(9 系统触及、4 公式、需 2–3 新 ADR、并要 player-control/enemy-ai 两处上游接口扩展)。
