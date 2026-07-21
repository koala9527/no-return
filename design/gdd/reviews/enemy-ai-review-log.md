# 设计评审日志 — 敌人 AI 系统 (`enemy-ai.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** L
- **Specialists:** ai-programmer, game-designer, qa-lead
- **Blocking:** 9 | **Recommended:** 12
- **Method:** 独立对抗性评审（补跑——首轮 3 专家全卡死致 creative-director 无专家独立裁决 APPROVED；本轮 ai-programmer / game-designer / qa-lead 对抗 + CD 综合）
- **Prior verdict resolved:** ⚠️ 翻转首轮 CD-only APPROVED → NEEDS REVISION（专家对抗后 surfaced 9 阻塞）

### Completeness
8/8 节结构齐全,无缺失节。映射:Overview(:10)/Player Fantasy(:26)/Detailed Design=Detailed Rules(:36)/Formulas(:120,4 个公式)/Edge Cases(:173,14 条,覆盖异常扎实)/Dependencies(:203)/Tuning Knobs(:233)/Acceptance Criteria(:297),另含 Visual/Audio、UI Requirements、Open Questions 三节加分项。但「节齐全」不等于「内容完整」——三节存在实质空洞,是本次阻塞的根源:Formulas 缺方向性视锥项(Formula 1 纯径向);Tuning Knobs 缺 vision_cone_angle / turn_rate / defend_reaction_frames / perception_tick 四个已被正文/AC 依赖的旋钮;Acceptance Criteria 未按 sibling animation-system 模板分类(Logic/Integration/Visual-Feel、BLOCKING/ADVISORY、[GAP]),且部分非确定性、引用未定义量。

### Blocking（须在实现前解决）
1. B1 感知公式缺视锥 — 与自身散文自相矛盾(3/3 专家最强、最高优先级,intra-doc 矛盾)。已核实:Formula 1(:124)`is_aware=(d≤Ra) AND checkLineOfSight` 纯径向,无朝向项;但正文(:49)、Edge Case(:177)、Visual/Audio(:269-271) 整套背刀公平性(背后感知延迟)全押在方向性视锥上。按公式=360° 全向即时感知,背刀盲区不存在;按散文=缺一个未定义的视锥半角。修复:(a) 入 Tuning Knobs 新增 vision_cone_angle(视锥半角)+ close_awareness_radius(近身全向察觉,防玩家永久贴正背不被发现);(b) Formula 1 重写为 d≤Ra AND LoS AND(在视锥内 OR d≤近身半径);(c) 量化「背后感知延迟」(帧数或缩半径)。这是感知层第一块砖,无它无法写代码。

2. B2 敌人朝向模型未定义:蓄墨期瞄准锁定时点 + turn_rate 旋钮(与玩家规则对称缺失,无锁定核心反制成败点)。已核实:player-control.md:48 明确玩家「活跃帧朝向锁定,不能中途转向」,敌人侧无对应规则;Tuning Knobs(:237-247) 无 turn_rate。若蓄墨中敌人持续重新瞄准闪避,「侧身闪、绕到侧后」幻想(:32)彻底失效(而战斗背刀裁决依赖攻击瞬间相对朝向);若蓄墨起始锁定朝向,绕侧可靠生效。Edge Case:181(蓄墨中闪出→WHIFF)暗示不回追但从未点明锁定时点。修复:显式规定敌人瞄准锁定时点(建议 telegraph 起始帧锁定,可给极小前追踪容差)+ 新增 turn_rate_deg_per_s(可按类型覆盖)。

3. B3 攻击令牌生命周期不完整 + 群体站位缺失(群体确定性/支柱核心)。已核实:Formula 3 仅 `can_attack=current<max AND cooldown`。「以一敌多可解」承诺依赖三条全缺规则:(a) 获取仲裁——>max 时谁拿令牌(最近?等最久?);(b) 释放时点——令牌在 蓄墨→活跃→后摇→冷却 哪一点释放(:100 图未标);(c) 令牌池归属(每遭遇/房间/全局)与回收(敌人死于蓄墨中,:191 只处理玩家死)。另建议规定两持令牌者蓄墨是否需错峰(否则 max=2 仍可两刀同帧落下)。含群体物理站位:碰撞矩阵 Enemy-Body 阻挡 Enemy-Body(已核实 collision-detection.md:50),GDD 无局部避让/分离,3+ 敌向玩家汇聚会在门口挤堆抖动;令牌只限「同时攻击数」不解决挤堆。须为非令牌敌人定义互不重叠的环绕扇区/钳形站位意图(避让算法本身可留寻路 ADR,Open Q#3)。

4. B4 状态转换求值顺序/优先级未定义(单体确定性,直接摧毁 learn-by-death 可预测性)。已核实:States 表(:86-95)只给各转换触发条件,无同一 tick 多条件同真时的优先级;而 combat 有明确裁决优先级(无敌>背刀>弹反>格挡>致死,combat:162)、player-control 有输入优先级。例:同 tick「进攻击圈+持令牌」与「视线丢失」同真→去 Attack 还是 Search?顺序依赖会让相同游戏态产出不同敌人行为。修复:给出每 tick 的转换优先级列表。

5. B5 蓄墨公平下限自相矛盾且无可实现数值 + 量程不一致。已核实:(:171) 断言 telegraph 须 ≥ 玩家反应窗口(~200ms=12帧)才公平,却又批准精英 8–12 帧(:170,例「精英=10帧=166ms」<200ms);Edge Case:195 要求钳到「闪避可覆盖的最小帧数」但该数全文无值(对比 base_move_speed 明确钳到 50)。且 Formula 4 写 8–30(:167) 而 Tuning/registry 写 8–40(:239,entities.yaml:287,已核实)。修复:(a) 量程统一 8–40(registry 为准);(b) 用可测不变式取代模糊 200ms,依 dodge_startup(3)+iframe(10) 或 parry_window(6)+输入缓冲 推导并定义常量 telegraph_min_frames;(c) 就精英是否走确定性预告/learn-by-death 模型豁免下限给出裁决(Open Q#7 已部分承认确定性方向,须升格为显式规则)——注:此项含一个设计模型决定,见 disagreements。

6. B6 对外攻击-裁决/动画接口未定义(阻塞 combat 与 animation 两个 epic)。已核实:combat resolve_hit(:153-158)需攻击方 facing/活跃帧状态,敌人侧等价接口两文档均未定义;animation-system Q1(:523)已把 enemy-ai 须交付 getActionStateView()(state/phase/framesInPhase/facing/invincible 原子快照)+帧计数冻结契约列为 🔴 最高 BLOCKING「动画实现前必须」,且 animation:517 的 [GAP] 帧同步/死亡测试全卡在此。而 enemy-ai 接口承诺(:223-225)只固定 ENEMY_ATTACK_TELEGRAPH。修复:在本 GDD 增补对外接口契约,枚举向 combat(facing/isInActiveFrames/phase/攻击方身份)与向 animation(原子状态视图+telegraph 相位)提供的方法。

7. B7 敌人配置数据 schema 缺失(阻断数据驱动实现与测试夹具)。已核实:硬依赖关卡系统(:213)提供 类型/数量/位置/巡逻路径,但关卡系统(#15)是 Vertical Slice、未设计(systems-index);「暂用测试配置」从未定义字段 schema。coding-standards 禁硬编码平衡值→无 schema 则无法数据驱动,QA 无法为 AC-G1(4敌)、类型差异、巡逻 写夹具。修复:由 enemy-ai(消费方契约所有者)自持定义敌人配置 schema(type/weapon/canDefend/per-attack telegraph_frames/patrol/attack_cooldown/move_speed…)。采纳 qa-lead 精确化:对 AI 逻辑的前向引用可接受,阻塞的只是字段 schema,不必等关卡系统。

8. B8 敌人防御反应时机未定义 + 敌人弹反无公式/旋钮支撑。已核实:combat(:156-157)只在敌人命中时已处 Defending/Parrying 态才结算 BLOCK/PARRY,即 AI 须在玩家攻击命中前主动进防御态;触发「玩家攻击逼近+canDefend」(:59)中「逼近」无定义(读玩家 startup 帧?反应延迟几帧?);无 defend_reaction_frames、无敌人侧 parry_window(parry_window=6 是玩家侧)、无 parry_rate。而 AC(:327)断言精英弹反成功却无公式/旋钮。帧完美反应=盾卫/精英正面永远打不穿的墙,太慢=从不格挡。修复:定义 defend_reaction_frames 与敌人弹反时序(公式+旋钮)及安全范围;或若 MVP 阵容剔除盾卫/精英则做显式里程碑分层决策暂缓(当前 roster:77-82 与 AC 均含盾卫/精英,故现状为阻塞)。

9. B9 perception_tick 未定义 → 感知/行为 Logic AC 不可确定性测试 + 性能 AC 失效(小改动但阻塞可验收性)。已核实:perception_tick 在 :16/:41/:347 被引用且是性能预算基础,却不在 Tuning Knobs 表,是 Open Q#4。多条 AC 写「WHEN 感知/决策周期执行」针对未定义节拍,无法逐帧确定性断言;性能 AC(:347,10敌<2ms)明确依赖「LOS 按 perception_tick 分摊」。修复:把决策节拍定义为具值+范围的 tuning knob(或明确「决策每逻辑帧、LOS 每 perception_tick 分摊」并给默认值),并为性能 AC 补 95 分位统计口径(对齐 animation AC-PF-1)。

### Recommended
1. R1 Alert/Chase 双圈「察觉却发呆」死区 + 无滞回抖动 + leash 语义混用 + 无渐进警觉。已核实:alert(400)>chase(300),Approach 要求玩家进 chase 圈(:57),玩家停 300–400 环且有视线→Alert 停顿后 States 表无出口分支,敌人永久转身发呆;alert/chase 无滞回(attack 圈有 +20 缓冲,:143),边界横移每帧抖动;qa-lead 另指 leash 语义 alert(:48 作脱战)vs chase(:241 当 leash)混用。且 is_aware 硬布尔做不出「守卫缓缓转身」渐进警觉,只会 400px 处瞬切满仇恨。建议:加滞回/令「已察觉且未在攻击圈即 Approach」取消死区/厘清 leash 归属/加一层怀疑→查探→警觉。

2. R2 敌人移动速度结构性追不上玩家 → 无法逼战/合围、可被风筝(与「三个人围上来」幻想矛盾)。已核实:enemy_move_speed 默认 180(:246)< 玩家 base_move_speed 200(player-control.md:132/252)。玩家永远跑得赢/能风筝任何近战敌人;叠加 max_attackers=2,skilled 玩家可风筝 2 个持令牌者、其余被禁攻,把以一敌多打成无压 1v2。建议:追击时 chase 速度 ≥ 玩家,或明确把「逼战」责任委派给关卡几何并写明依赖;补「风筝持令牌者」退化策略分析与缓解(令牌轮转节奏/非令牌敌人钳形站位)。

3. R3 Alert 停顿的双重身份:远距公平预警 vs 近距免费斩。alert_pause(24f≈400ms)在远距是公平预警(好),但玩家潜近到攻击范围内才触发检测时,对无 canDefend 敌人(刀客/长枪兵=过半阵容)等于保底免费斩,抹平背刀战术价值。建议:补近距检测规则(近距触发立即防御性后撤/缩短停顿/canDefend 敌人可在停顿中反应)。

4. R4 Search/包抄/Reposition 有名无实。(a) Search(:48/:175)未定义搜索期移动模式(站桩?巡视?查掩体?)→玩家靠墙断视线可白嫖;(b)「包抄」出现 3 次(:72/:159/:179)但零机制(侧翼求什么角度?群体分工环绕?)——正是「我该看见他绕到我背后」威胁来源;(c) Reposition 触发距离「玩家过近」无定义,群体倒退可能撞墙/退入(未来)hazard。建议:定义最小搜索行为、侧翼目标角度+非令牌敌人互不重叠环绕扇区、限制同时退避人数并禁退避入墙/险。

5. R5 后摇易伤窗口与 attack_cooldown 混为一谈。States 图(:100)把 后摇(Stagger)与 冷却 串起,但「后摇硬直=可打的易伤窗口」与「attack_cooldown=不能再攻击但能移动」是两回事,时长/边界未分;玩家诱敌挥空的全部回报取决于该窗口多长。建议:拆 attack_recovery_frames(易伤)与 attack_cooldown(攻击门控)两旋钮。

6. R6 敌人 i-frame/闪避对称性未表态。GDD 反复宣称「绝对对称」,但从未说敌人是否进 Invincible;combat resolve_hit(:154)已泛化检查 is_invincible,引擎侧已支持敌人 i-frame,AI 从未使用/否认。精英「会退避」(:82)是无敌闪避还是纯位移?建议:显式声明敌人是否用带 i-frame 的闪避,坐实或收回「对称」措辞。

7. R7 AC 未按 sibling animation-system 模板分类/标注(story type + gate 级别 + 测试位置)+ 非确定性 AC 重写(QA 就绪)。enemy-ai 的 AC 是裸 GIVEN/WHEN/THEN,无 Logic/Integration/Visual-Feel、无 BLOCKING/ADVISORY、无 [GAP];多条实为 Integration(攻击裁决通道/背刀/暂停/多敌)与性能须标明。AC-D1/D2(敌人格挡/弹反)结果依赖 AI 反应时机、不可确定性验证,「玩家需背刀或破盾」是设计叙述非后置条件。建议:前置「盾卫/精英已在 Defend/Parry 姿态于第 X 帧」再断言;补约 10 项「已规定未测」行为的 AC(背后感知延迟+视野外标记、Reposition、alert_pause 先手、max_attackers=0→钳1、缺巡逻→待机+警告、玩家蓄墨中死→取消、ENEMY_ALERTED/STAGGERED 发布)。

8. R8【高—逼近阻塞】背后威胁 MVP 兜底缺口 + 调和「无 UI」立场。已核实:全套背刀公平押在「背后听觉预兆」,但音频系统(#14)是 Vertical Slice、不在 MVP 10 系统、也未列为依赖;UI Requirements(:293)又拒绝方向指示/警告箭头。俯视角下背后+镜头外敌人,MVP 多敌战斗按 GDD 自己标准即不公平;且立体声天生难辨正前/正后。建议:首选与相机系统协调保证活跃攻击者在屏内(不破坏无 UI),或为 MVP 提供最小化边缘/听觉兜底;把音频补入依赖图指定 owner;摊开与无 UI 的矛盾裁决(Open Q#2 已登记但低估 MVP 严重度)。

9. R9 行为树 vs 状态机始终未定 + 缺双层(小队协调层)结构。正文反复写「行为树或状态机」(:17,:52)却给了明确 FSM 表(states+transitions);令牌系统隐含一个「小队协调层」,但只描述了每敌单体状态机,未定义令牌仲裁位于个体状态选择之前还是之后。建议:MVP 落地为分层 FSM,明确协调层与个体层关系(承接 B3 令牌生命周期)。

10. R10 各原型「可解性」依赖攻击「形状/弧线」差异化,但无系统定义之 + 盾卫破盾通路。「出刀快但直」vs「突刺」是可解性根据却无处定义。建议:指向攻击形状/弧线定义位置(武器系统?)并确保每原型蓄墨可见指示「往哪闪」;确认玩家对盾卫有背刀通路或破盾武器(重刀 shield_break,entities.yaml 只有引用无规则),否则特定武器下盾卫死锁,须与关卡/掉落对齐。

11. R11 武器损坏对称对近战杂兵近乎空转 + 招牌 Boss「刀鬼」依赖未定义规则。战斗耐久只在命中致死/格挡消耗;刀客/长枪兵几乎不格挡、命中即杀死玩家(战斗结束),武器实际几乎永不损坏,「对称适用」被夸大(非全然空文,但触发极罕见)。更关键:game-concept「刀鬼——不断逼他挥刀直到断刀」要求敌人挥空也耗耐久,当前无 GDD 定义此规则→该 Boss 概念不可实现。建议:明确裁决「敌人挥空是否耗耐久」(Boss 系统属 VS 可分层,但须登记为刀鬼的前置设计依赖)。

12. R12 一致性与测试就绪清理(doc hygiene,合并同类)。(a) can_block(正文)vs can_block(entities.yaml)命名统一;(b) parry_counter_stun 在 :101/AC 硬编码「30帧」应引用 combat 旋钮(15–60,combat 拥有)非字面量;(c) ENEMY_ATTACK_TELEGRAPH 载荷三处不一致(:118 无字段/:265 攻击方位·武器·telegraph_frames/:271 要求「玩家视野外」标记)→定义唯一权威载荷 schema;(d) combat-system.md:255 仍写「敌人 AI 尚未设计」而 enemy-ai 已 Designed→更新反向文档确认契约闭环(已核实);(e) 性能 AC 标注「依赖 perception_tick 与寻路 ADR 落地后方可验收」;(f) 暂停冻结 AC-PA1 与 animation Q2(:524)共享 Frame-Clock/HitStopService 对齐,避免 AI 冻结与顿帧/暂停语义分叉。

### Specialist Disagreements
【1｜专家 vs 先前 CD 门禁裁定(我裁决:实质支持专家)】game-designer 两次明确反对本 GDD 头部 CD-GDD-ALIGN 记录(:6)把这些关注点定性为「跨系统玩测数值」,称「B1/B2/B3 是设计缺口与幻想矛盾,不是调参」。经源级核实,我实质站 game-designer 一侧:视锥项(B1)、敌人朝向锁定/turn_rate(B2)、包抄/绕背行为(R4)、公平模型选择(B5)都是设计/规格缺口——你无法「玩测调优」一个公式里不存在的项或一个未定义的行为。先前门禁把结构性设计缺口误分类为「只是调参」,这是它的错。但我在一个狭窄意义上部分维持先前记录:telegraph_frames 的数值甜点、frontal/backstab 角度阈值,确实仍是真实的跨系统玩测项(combat-system 与 animation-system Q13 亦同样登记)。准确框架是——两者都真,须分离,不可像先前记录那样合并成「只是数值」。此项亦印证:本次逐系统评审有资格推翻先前「CONCERNS(accepted)/APPROVED」——因逐系统评审正是为捕捉 intra-doc 矛盾(Formula 1 vs 自身散文、200ms 下限 vs 精英 8–12 帧)而设,这类矛盾结构上不在跨系统评审射程内。

【2｜专家 vs 专家:精英蓄墨公平的性质/严重度(我不选边,交用户裁决)】ai-programmer 把精英 <200ms 预告主要当作规格修复(定义 telegraph_min_frames 常量 + 把 learn-by-death 并入公平规则)。game-designer 把它当作更大的设计决定,可能需新机制(首次遭遇更长的「流派预读」起手/独立首击预兆类别),让第一次死也公平,并明确反对「只调数值」。我不静默选边:这是真正的设计岔路,须用户/CD 拍板——模型 A(确定性预告+learn-by-death,魂系先例,Open Q#7 已半采纳,更省成本,但接受首遇精英之死为「一堂课」)vs 模型 B(建首遇/首击更长预兆,更忠于 GDD 明写的「实时读招」幻想,但属净新增机制成本)。game-designer 最强的一点站得住:按现规格,第一次遇到每个精英都会触发幻想承诺要避免的「这什么破 AI 乱杀我」。建议以 AskUserQuestion 呈现 A/B 两模型由用户决策。

【3｜专家 vs 专家:配置依赖的严重度(我采纳 qa-lead 更精确框架)】game-designer 把整个「关卡系统提供敌人配置」依赖当阻塞;qa-lead 精确区分「对 AI 逻辑的前向引用可接受、阻塞的只是字段 schema」。我采纳 qa-lead:B7 阻塞项是字段 schema(须 enemy-ai 自持),实例布置数据可延迟到关卡系统。

【置信度限制】我独立核实了全部被引用的跨系统契约与数值(player-control:48 朝向锁定、combat:154-158 防御需先入态、combat:255 过期反向自查、animation Q1:523/Q2:524、collision:50/53 Enemy-Body 阻挡+Hazard 致命、entities.yaml:287 量程 8–40、玩家 200 > 敌人 180),全部成立。唯一未由我深度建模的是具体寻路算法的运行时成本/退化——但该项已恰当延迟到寻路 ADR(Open Q#3),且由正确领域的 ai-programmer 现场评审覆盖,故非置信缺口。

### Senior Verdict — creative-director
《敌人 AI》GDD 8/8 节齐全、三大支柱对齐深、14 条边缘案例异常扎实,骨架稳固,三位专家一致认可其为「对称杀手/蓄墨公平契约/攻击令牌安全阀」的落地方向。但作为可实现的无锁定 AI 规格,约 9 项阻塞缺口恰好压在无锁定地基上:感知公式(Formula 1)与自身散文自相矛盾(纯径向、无视锥,背刀盲区不存在)、敌人朝向模型(蓄墨瞄准锁定时点+turn_rate)未定义、攻击令牌生命周期不完整、状态转换确定性缺失、蓄墨公平下限自相矛盾且无可实现数值,外加对战斗/动画的对外攻击接口未定义(已被 animation-system Q1 列为 🔴 最高、阻塞两个 epic)与敌人配置 schema 缺失——这些是裁定「我为什么死」的机制,属设计/规格缺口而非调参,须实现前钉死。但全部为对健全骨架的定向契约层修订而非重构(与项目级「骨架稳固、契约层定向修订」一致),且多项(getActionStateView、Frame-Clock、perception_tick)本就是已排入架构阶段的跨系统契约——故 NEEDS REVISION 而非 MAJOR。scopeSignal 定 L(靠近 XL 边界:5 个硬上游依赖 + 寻路/决策频率两个 enemy-ai 专属 ADR + 参与 Frame-Clock/接口契约,producer 应据此排期)。
