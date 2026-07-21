# 设计评审日志 — 玩家控制系统 (`player-control.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** XL
- **Specialists:** game-designer, gameplay-programmer, qa-lead
- **Blocking:** 8 | **Recommended:** 8
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 章节齐全（Overview / Player Fantasy / Detailed Rules[以「Detailed Design」为题，内容满足] / Formulas / Edge Cases / Dependencies / Tuning Knobs / Acceptance Criteria），另含 Visual/Audio、UI、Open Questions 三节增补，无缺失章节。但必须强调：8/8 仅指结构齐全 —— Formulas 与 Tuning Knobs 的内容并不完整（缺全部动作的 active/recovery 帧、闪避位移规格，而这些正是本文自身 AC 所引用的量），且多条 AC 不可测。结构完整 ≠ 内容就绪，这正是本轮阻塞项集中之处。

### Blocking(须在实现前解决)
1. B1 [三专家一致·已核] 动作帧数不全 → isInActiveFrames() 无法实现/测试。Tuning 缺：普攻 active；重斩 active+recovery；冲刺斩 startup+recovery；格挡 block_startup+block_recovery；闪避 dodge_active_frames+dodge_recovery。combat 整条一击必杀命中管线以 isInActiveFrames()==true 触发(combat:44)，活跃窗口长度未定=无法确定『刀能杀人的那几帧』，AC(player-control:342)引用未定义的 active 段。→ 为每个动作补齐 startup/active/recovery 三段(数据驱动旋钮)，重写活跃窗口 AC 断言精确帧界。

2. B2 [三专家一致·已核] getFacing() 朝向表示法未定义且跨设备不一致 —— 直接动摇『没有锁定』与『一击必杀公平』两大支柱。正文称八方向(40,46)、Formula 2 连续归一化、接口标返回『向量』(228)，而 combat 背刀裁决用连续夹角 60°/120°(combat:144-146，combat 自称全项目最高优先级公平旋钮:276)。键盘 WASD 天然 8 向、手柄摇杆连续 360° → 同一裁决在两设备精度不同=核心机制设备级不公平。此接口列为『签名不得更改』(235)，须在实现前钉死：8 向枚举 vs 连续向量、键鼠/手柄是否统一量化。附：朝向可读性目前只靠 1-2 帧(~33ms)侧锋墨扫、mis-aim=死，需补一个玩测门控的低干扰常驻朝向线索兜底；并显式记录『鼠标不瞄准=用身法瞄准』这一取舍。

3. B3 [gameplay-programmer+qa-lead·经 combat 核实] 对外接口过窄，战斗与动画两个硬下游无法运作/联调。冻结接口仅承诺 getCurrentAction()/getFacing()/isInActiveFrames()(235)，但 combat 的 resolve_hit 每次结算查询 is_invincible/is_parrying/is_blocking(combat:154-157,229)，动画需每帧原子快照 getActionStateView(){state,action,phase,framesInPhase,phaseFrameCount,facing,invincible}。→ (a) 补 is_invincible/is_parrying/is_blocking 查询，且把 is_parrying/is_blocking 定义为『持防御+在窗口内』的可查询谓词、由 combat 在命中时裁定弹反成败(删除 player-control 自行 Blocking→Parrying 转换与自发 PLAYER_PARRIED —— player-control 无法自知『挡下了攻击』，combat 的 PARRY_SUCCESS 才是权威)；(b) 补 getActionStateView() 原子快照。

4. B4 [game-designer+gameplay-programmer·已核] 闪避无任何空间规格 —— 核心保命+绕后机制在空间上完全未定义。冲刺斩有完整位移公式(Formula 5)，闪避只有 dodge_startup/iframe/cooldown，无距离/速度/dodge_active_frames/dodge_recovery。而 Player Fantasy 的核心正是『闪避穿过攻击、绕到侧后一刀毙命』(33)。→ 补闪避位移距离/速度、活跃位移帧、恢复帧(数据驱动)，并明确无敌帧内是否忽略敌人身体碰撞(能否穿过)。

5. B5 [gameplay-programmer+qa-lead·核心已核，需新 ADR] 帧钟/固定步长 + 顿帧冻结权威未定义 → 帧精确 AC 不可确定性测试。全系统以『帧@60fps』表达(248)，却从未声明固定步长模拟 tick vs 变长 delta；输入缓冲又用毫秒钟(input:155)。PC 浏览器普遍 120/144Hz，若按裸 tick，6 帧弹反窗在 144Hz 只 ~42ms(意图 100ms 的不到一半)，摧毁一击必杀公平性。且 combat 顿帧(hitstop_kill=5/parry=8,combat:266-267)必须冻结 player-control 拥有的动作/iframe/cooldown 帧计数器，而本 GDD 无任何 hit-stop 概念(唯一冻结是 suspend/resume:204)。→ 立『Frame-Clock & Hit-Stop Authority ADR』：①控制状态机采固定步长(或可注入帧计数器供测试)②统一规范时间单位(建议帧，仅在相机/输入边界转 ms)③定义顿帧冻结语义(iframe/cooldown 是否在顿帧中计数)。player-control 是 Logic 系统、自动化测试证据为 BLOCKING，此项不落地则无 AC 可写成确定性单测。

6. B6 [gameplay-programmer+qa-lead·已核] consumeBufferedAction() 消费方契约矛盾。player-control(83)称由自己在硬直结束消费；input-system(119,244,281)称由战斗系统消费；combat 自身依赖表对缓冲只字未提。缓冲单槽(max=1)，两个声称的消费者在同一时刻(recovery 结束)消费 → 第二消费者拿到空 / 动作被双触发 → 连招衔接丢帧或误发(格斗手感可感 bug)。→ 指派唯一权威消费者(动作状态机 player-control 是自然归属)，回改另一侧 GDD 使三方一致。

7. B7 [qa-lead·经 registry 核实] 两处已核实的时序正确性缺陷。(a) Formula 4 无敌帧差一：dodge_startup≤f≤dodge_startup+iframe_duration 得 [3,13]=11 帧，但参数与 Visual 均称『10 无敌帧』，且错误的包含式边界已写入 entities.yaml:211(据此写的单测会固化错误的 11)→ 改严格上界 f<dodge_startup+iframe_duration([3,12]=10)，同步改公式+注册表+AC 示例，补 f=2/3 与 f=12/13/14 边界 AC。(b) AC10 闪避缓冲-冷却自相矛盾：AC10(354)称冷却(20 帧≈333ms)中按闪避会缓冲并在冷却后执行，但输入缓冲仅 150ms(~9 帧,input:66,258)且按毫秒过期，远在 20 帧前失效 → AC10 无法满足。→ 要么给受冷却门控的动作一个冷却长度的缓冲(定值+归属)，要么按 150ms 现实重写 AC10。

8. B8 [我-CD 裁定；game-designer 提出] 设计↔幻想矛盾：闪避取消『硬直』与『承诺』幻想及 combat 挥空惩罚相冲突，必须显式决断。Player Fantasy 通篇立在『每个动作是不可撤销的承诺、出刀即暴露硬直』(21,29,33)，规则却让闪避取消 startup/active/recovery(72)，而 combat 建模 ATTACK_WHIFFED 且挥空=0 顿帧=『暴露硬直即惩罚』(combat:339)。若闪避随时可取消 recovery，whiff 惩罚被架空、承诺幻想被掏空。我的裁定：这不是纯矛盾(dodge_cooldown=20 的稀缺 + 前 3 帧不无敌的暴露可维持张力)，但当前文档同时断言二者却不承认张力 —— 必须显式决定闪避是否取消 recovery；若取消，写出维持『承诺』张力的帧关系并与 combat 挥空惩罚显式对齐。此为支柱(一刀生一刀死=每个动作都是生死抉择)完整性决策，属 CD 裁决域。

### Recommended
1. R1 [三专家；qa 曾列 blocking —— 见 disagreements] parry_window 双所有者+双单位+双输入模型。player-control 6 帧(registry-canonical, entities.yaml:186) vs input-system 100ms(input:259)；且 input 暴露独立 'Parry' 逻辑动作+isActionJustPressed('Parry')(input:49,242)与『长按>200ms=持续格挡』(input:219)，而 player-control 从 frames_since_block_pressed 经 Formula 3 派生弹反、只查 isActionDown('Block')。→ 定唯一配置所有者+单位(建议随 B5 统一为帧，input 改为引用注册表值)，并二选一确定弹反输入模型。附：弹反被包装成『高风险高回报』但误时会优雅退化为普通格挡(掉耐久不死)，赌感被兜底稀释 —— 要么停止称其高风险、要么给『弹反落空』一个真实代价以兑现赌命幻想。

2. R2 [gameplay-programmer+qa-lead·经 combat 核实] 事件契约清理。①PLAYER_DIED 被 player-control(122)与 combat(129)双发布 —— combat 是生死裁决者(生死结算,combat:18)，应独占，删 player-control 的发布；②PLAYER_PARRIED(player-control)与 PARRY_SUCCESS(combat)同一时刻重复 —— 收敛到 combat 的；③补 player-control 必须订阅的入站事件：combat 回传 PARRY/BLOCK 结果(据此进 Parrying/应用 0 vs 2× 耐久)、ATTACK_WHIFFED(据此开始 recovery)。

3. R3 [gameplay-programmer+qa-lead·已核] 依赖/一致性节过时且缺项。line 244『战斗系统尚未设计』为假(combat-system.md 已存在并于 combat:250 确认双向使用)，这条陈旧注记恰好掩盖了 B3(combat 追加的 is_invincible/is_parrying/is_blocking 从未回填)。→ 刷新双向一致性检查；并把敌人 AI 补入依赖表 —— Tuning(265,270)已声明对敌人攻击节奏的硬联调依赖、enemy-ai.md 亦读玩家朝向/动作，但 Dependencies 表遗漏敌人 AI。

4. R4 [qa-lead·已核] 重写性能 AC。『无输入延迟(同帧响应)』(388)与设计自身的 attack_startup=4/dodge_startup=3/150ms 缓冲直接矛盾；『60 FPS 稳定』无负载/时长/阈值，不可判定。→ 拆为(i)输入→状态转换 ≤1 帧(可测，对齐 input 的 1 帧预算)；(ii)最大实体数下连续 ≥600 帧、player-control 每帧更新不超其帧预算份额。删除『同帧响应』这一与刻意 startup 帧自相矛盾的说法(把引擎层输入延迟与动作 startup 可见延迟分开表述)。

5. R5 [gameplay-programmer+qa-lead·已核] 移动加减速与公式冲突，且有硬编码魔数。Formula 1(effective_speed=base×modifier)是瞬时启停，但 Visual(309)与 Open Q(396)要求 2-3 帧加减速缓动『笔转』。→ 把 accel_frames 作为数据驱动旋钮纳入 Formulas/Tuning，钉稳态 AC(斜坡后 200±1)。另：边界 base_move_speed≤0 钳制为『50』(212)是脱离 Tuning 的魔数，移入配置(数据驱动强制项)。

6. R6 [三专家·已核] 状态机确定性缺口。①同帧输入优先级(194)仅给 闪避>重斩>冲刺斩>普攻，遗漏 Block/Parry/Pickup 位次(Block+Attack、Attack+Pickup 同帧如何)；②转换表(92-100)缺 Attacking→Attacking(缓冲连段仅在正文 106 出现)、无 Pickup 状态(拾取能否在 recovery 中触发/能否被闪避取消未定)、无 Blocking→Attacking(格挡直接反击是否允许)；③无 WEAPON_BROKEN 反应 —— 武器在 Blocking/Attacking 中断裂时状态机无『强制退出/禁用攻击』转换，仅靠 pull 查询空手态，这一点直接服务『武器损坏→抢刀』支柱时刻。→ 逐项补齐收紧。

7. R7 [qa-lead+game-designer·已核] 补缺失 AC：重斩时序(有 heavy_startup=14 却零 AC)、闪避方向(当前输入方向/无输入向后)、缓冲消费核心(硬直结束→执行缓冲动作，规则 7 无 AC)、完整输入优先级链、『背向移动瞬间出刀→先转向下一帧再砍』(210)；并补两个时序窗口的边界值 AC(无敌帧进出 f=2/3、12/13/14；弹反末位 f=6 vs 首个普通格挡 f=7)。

8. R8 [gameplay-programmer+qa-lead·已核] 闪避取消的空档语义未定。Formula 4 前 3 帧(0-2)不无敌；闪避取消攻击时 frames_since_dodge 归零 → 又现 3 帧脆弱窗。→ 显式规定这 3 帧内玩家可被 combat 查询的状态(仍 Attacking？Neutral？Dodging-非无敌？)、被取消攻击的 hitbox 是否已关闭(combat is_invincible 此时须返回 false)；并定义『在自己活跃帧中闪避取消 —— 已生效的 hitbox 是否仍致死』(edge case 184 暗示移除，一击必杀下此为决定性)，补 dodge_cancel_latency 旋钮。

### Specialist Disagreements
1) parry_window 归类分歧：qa-lead 列为 blocking，game-designer 与 gameplay-programmer 列为 recommended。我的裁定 → recommended：注册表已把 6 帧版本定为权威(entities.yaml:186)且 combat 已据此实现(combat:388)，系统可先建；但它与 B5 帧钟决策强耦合(帧/毫秒在高刷新率下会发散)，须与 B5 一并解决 —— 故降为 recommended 但标注『随 B5 处理』(见 R1)。

2) 三专家 vs 2026-07-18 跨评审『player-control 无阻塞』结论：三位专家(及我)均不背书该结论。但需澄清 —— 跨评审的职责是跨 GDD 一致性，它在这一点上大体正确；本轮阻塞项是『能不能建、能不能测』(buildability/testability)，不在跨评审扫描范围内。所以不是跨评审判错，而是『无跨 GDD 阻塞 ≠ 可实现』。另跨评审时代的假设(player-control 称 combat 未设计)现已过时。

3) 我 vs gameplay-programmer(纠正夸大)：gameplay-programmer B1 称『coding-standards 强制 delta-time everywhere / 帧率无关』。我核对了 coding-standards.md 与 technical-preferences.md，未找到该强制条款(仅有 16.67ms 帧预算，无帧率无关的明文强制)。此引用被夸大 —— 但 B5 帧钟缺口本身可由两份 GDD(帧 vs 毫秒混用、无固定步长声明)独立证成，故 B5 成立，仅更正其所引权威。

4) 我 vs 文档头部既有 CD-GDD-ALIGN 记录：文档头(2026-07-14)记为『CONCERNS(accepted)』，理由仅『手感帧数需跨系统玩测』。本轮综合发现问题深于『玩测手感』：存在硬性的规格/契约/算术阻塞(注册表内的差一、无法满足的 AC10、矛盾的缓冲消费契约、未定义的闪避运动学、缺失的跨切面 ADR)。故我把裁决从既有的 CONCERNS(accepted) 升级为 NEEDS REVISION。

### Senior Verdict — creative-director
设计骨架优秀、8/8 章节齐全、与『一击必杀/无锁定/武器损坏』三支柱强对齐且罕见地深入，但从『能不能建、能不能调、能不能测』看尚未就绪：核心的动作活跃帧、闪避运动学、朝向表示法三处支柱承重数据缺失或矛盾，战斗/动画两个硬下游所需的接口(is_invincible/is_parrying/is_blocking + getActionStateView)未公开，且帧钟/顿帧权威缺一个跨切面 ADR；此外注册表内固化了一处无敌帧差一(11≠10)、AC10 无法满足、缓冲消费契约三方矛盾。这些多为可加/可纠的规格与契约缺口而非设计结构性错误，故裁为 NEEDS REVISION(非 MAJOR)——先落地 Frame-Clock & Hit-Stop Authority ADR + 接口扩展 + 补齐帧数/闪避运动学，再进入编码。scopeSignal 之所以为 XL，是被跨切面帧钟 ADR 与向 combat/animation/input 的接口涟漪拉高，而非 player-control 单系统本身庞大。
