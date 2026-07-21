# 设计评审日志 — 输入系统 (`input-system.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** L
- **Specialists:** systems-designer, ux-designer, qa-lead
- **Blocking:** 6 | **Recommended:** 9
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 — 八节全部存在:Overview(行8) / Player Fantasy(行23) / Detailed Design≙Detailed Rules(行31,含 Core Rules+States/Transitions+Interactions) / Formulas(行123,4 条) / Edge Cases(行205) / Dependencies(行233) / Tuning Knobs(行253) / Acceptance Criteria(行273)。备注三点:①第 3 节标题写作「Detailed Design」,建议对齐标准命名「Detailed Rules」(内容齐全,仅命名问题);②Player Fantasy 按纯基础设施层刻意留白(以「感受它的缺席」框定),对基础设施系统可接受、非缺失;③另含 Visual/Audio、UI Requirements、Open Questions 三个附加节,但 Open Questions「无——所有设计问题已解决」(行327)与事实不符(见 blocking B4),须据实改列未决契约。

### Blocking(须在实现前解决)
1. B1【致命·公平性,三专家中两家独立同证】死区公式负半轴数学错误(Formula 1,行127)。`filtered=(raw-dz)/(1-dz)` 仅对 raw>0 正确;判定条件用了 |raw| 但公式体没用。代入 raw=-0.8/dz=0.15 → -1.117(超出声明的 [-1,1]、方向与幅值全错,正确值应为 -0.7647);在负死区边界输出从 0 跳变到 -2dz/(1-dz)=-0.353(不连续);等幅偏移下『上/左』幅值可达『下/右』的约 1.35 倍。对无锁定、走位即生死的俯视一击必杀游戏,这是移动/瞄准不公平的致命错误,直接违背『无锁定』『一刀生一刀死』两支柱。修复:`filtered=sign(raw)·(|raw|-dz)/(1-dz)`,并补一条负半轴 AC(raw=-0.8 → -0.7647±1e-4);dz→1 除零守卫可顺带补上但非现实风险(安全域 0.05–0.25)。

2. B2 输入缓冲模型自相矛盾且下游接口已分叉,无法直接实现。Core Rules 3(行69)『每个逻辑动作独立缓冲』与 Edge Case(行215)『硬直中连按多个不同动作键→只缓冲最后一次』互斥(每动作各一槽 vs 全局单槽),后果攸关生死:硬直末先缓冲 Dodge 求生、又慌按 Attack——独立缓冲二者都排队,全局单槽只保留 Attack(=没闪成=死)。术语亦冲突:『消费最早输入』(FIFO,行68) vs 『新输入覆盖旧缓冲』(LIFO,行211);『最大长度 1 的队列』(行70)本质是单槽。签名分叉:input-system `consumeBufferedAction(action)`(行81) vs player-control 无参 `consumeBufferedAction()`(行83)。实现前必须裁定单一模型、统一签名并回传播至 player-control;时间源须为可注入的单调全局时钟(如 game.loop.time)以保证确定性单测且避免场景本地时钟导致过期输入被判有效。

3. B3 弹反/格挡归属与 parry_window 单一来源冲突(跨 3 份 MVP GDD + 注册表)。输入系统把 Parry 列为独立动作(行49,与 Block 行48 并列),违背 player-control 的『只有一个 Block、弹反是派生结果』模型——注册表已确认 parry_window_check 归 player-control 拥有、以帧计(6 帧),combat 引用;更讽刺:输入系统自身的冲突规则(行223『同键映射多动作→取第一个』)会静默禁用 Space 的 Parry 映射(qa-lead 的内部一致性锐评)。输入系统又以毫秒重定义 parry_window=100ms(行259,违反注册表单一来源+帧/毫秒单位冲突),并在行219 让输入层按『按住>200ms=持续格挡』分类弹反——输入层看不到敌人攻击落点,无权裁定弹反。修复(三专家一致):输入层只暴露 Block 的 justDown/按住时长,删除独立 Parry 动作、删除 200ms 分类边界、删除输入侧 parry_window 旋钮;弹反窗口统一由 player-control 以帧拥有;AC9-11 改写为输入自有可观测量或移交 player-control/combat。采纳此修复后,qa-lead 所提 100–200ms 判定空档亦自动消解。(注:ux-designer 称『200ms 会翻转弹反活判定』的运行时冲突框架被我校正为夸大——见 disagreements D3——但契约/单一来源/权责缺陷成立,故仍阻塞。)

4. B4 设备身份契约缺失,而已批准的 MVP HUD 硬依赖它。HUD(AC-25、§7、行110/244/258)要求 getActiveDevice() + INPUT_DEVICE_CHANGED + 按设备的 'Pickup' 当前绑定查询、『绝不硬编码 E』;但输入系统接口(行76-82)是纯 pull、零事件,不暴露设备查询或绑定查询,『固定映射表』(行14)读作硬编码(违反技术偏好数据驱动)。须补:(a) getActiveDevice()(含手柄品牌 Xbox/PS/Nintendo + 设置手动覆盖 + 缺失字形回退,因 Web Gamepad 品牌检测不可靠);(b) INPUT_DEVICE_CHANGED 事件;(c) 明确何种输入触发/不触发切换(摇杆漂移低于死区不得触发)、键盘重激活规则(现仅断连才切回)、断连须发可供 UI/HUD『大声』反馈的事件;(d) 绑定外置为配置 + 暴露 getBinding(action,device),与『是否提供重绑定 UI』解耦。并须撤销 Open Questions『所有设计问题已解决』(行327)——该结论与本项、与 2026-07-18 跨评审、与 HUD 契约直接冲突。(严重度:跨评审定为非阻塞,我部分裁定——契约面阻塞、细节逻辑可留架构阶段,见 D1。)

5. B5 上下文前向引用非 MVP 系统 + 死亡→重开核心循环死锁。(a) Dependencies 把『UI 系统』列为硬依赖(行245),但它是 systems-index #16 Vertical-Slice/未开始,双向依赖无法满足;Paused/Menu/Dialogue 三上下文在 MVP 无调用者,Dialogue 更依赖 #17 剧情系统(Alpha 层)。(b) Dead 状态『仅暂停键』(行99) + 状态图 Dead──[Restart]──>Gameplay(行107),但 Restart 既无按键映射(不在行39-52 动作表)、又被 Dead 禁用的 UI 导航挡住 → MVP 中玩家死后无路重开,直接切断『你只是越来越熟悉死亡』支柱的死→立即重来核心循环。修复:①按里程碑分级上下文(MVP=Gameplay+Dead+至多极简暂停;VS=Paused/Menu;Alpha=Dialogue),非 MVP 的 AC 一并降级标注;②把暂停/菜单归属从幽灵『UI 系统』改派(MVP 暂停可归 scene-management 或显式延后,MVP 里唯一近似 UI 归属者是 hud-system 但其已明确不担此责);③为 Dead 上下文定义 Restart/Confirm 动作+映射,或进入启用相应输入的死亡菜单上下文(与 scene-management/game-designer 协调 respawn 归属)。(死锁严重度专家有分歧,我裁定阻塞,见 D2。)

6. B6 可测性缺口违反 coding-standards 的 Logic BLOCKING 门。约 13 条已写明的 Logic 行为零 AC:缓冲过期 false 分支(Formula 2 有例无 AC,AC13 只测有效)、缓冲上限/覆盖(行70/211)、A+D 水平互斥(AC7 只测 W+S 垂直)、死区=0→夹到 0.05(行225)、缓冲窗口=0→禁用(行227)、手柄+键盘并发→手柄优先(行209)、断连→复位静止+切键盘(行217)、重复映射→取第一个+告警(行223)、上下文切换不保留按住键(行231)、Esc 退出暂停→Gameplay(行229,AC5 只测进入)。且文档头号承诺『输入延迟<1 帧』(Overview 行19、Formula 3)完全无对应 AC——AC15(行303)测的是每帧 CPU 耗时(<0.3ms),而非端到端按键→响应延迟,一击必杀最要命的属性无验收判据。修复:每条未覆盖 Logic 行为补一条可独立执行的 AC;补一条端到端延迟 AC(注入时钟/输入探针、N 帧 p99),或显式声明由目标硬件延迟台验证——但不能留空。

### Recommended
1. RC1 移除或迁走 Formula 4(手柄振动衰减,行188)——振动是触觉『输出』而非输入职责,且衰减数学荒谬(0.98^5=0.90,『衰减』5 秒仍 90% 强度;realistic 的 200ms 脉冲几乎不衰减)。移交未来的触觉/反馈系统,或移入『未来扩展』附录,勿与 MVP 验收项混读。(systems-designer + qa-lead)

2. RC2 补瞄准/朝向输入契约。俯视、无锁定,鼠标绑定 Attack/HeavySlash、概念文档含飞刀/投掷武器,但接口只有移动轴+布尔动作、无 getAimDirection()/光标查询。请确认攻击方向锁定于移动朝向(那么鼠标绑定与飞刀瞄准在 MVP 形同虚设,应显式声明『MVP 动作集不含投掷类』而非静默省略),或补瞄准输入契约(可能归 player-control),并为投掷类回归预留无冲突键位。(systems-designer + ux-designer)

3. RC3 修正备用绑定歧义:Dodge=Shift、DashSlash=Shift+J、Attack=J → Shift+J 归属不明(冲刺斩?还是 Dodge+Attack 同发?),边界规则只覆盖单键、未覆盖组合键,且无 chord 检测时窗。一击必杀下『想冲闪却触发攻击』=死。给出 chord 判定时窗+优先级,或改用无歧义键替代 Shift 组合。(systems-designer + ux-designer)

4. RC4 明确移动矢量归一化归属并考虑径向死区。键盘 W+D 与手柄对角输入需归一化(player-control 公式 2 已承担,请在接口契约里点明由其归一化);逐轴(方形)死区会放行对角漂移并扭曲角度精度,建议改径向(按合成幅度)死区以服务『寻找角度』无锁定支柱。(systems-designer + ux-designer)

5. RC5 150ms 缓冲会自动触发玩家已改主意的致命攻击(硬直结束自动消费,挥空=自己死),GDD 无取消/覆盖路径。建议:高投入攻击用更短缓冲、或以移动输入作为『意图改变』信号清空攻击缓冲、或提供显式取消规则;与 combat/game-designer 裁定,而非默默 150ms 全动作一刀切。(ux-designer)

6. RC6 统一零散数值/规则不一致:死区下界在变量表为 0.1、在旋钮/边界地板为 0.05、默认 0.15(三处不一致);AC『<0.3ms/帧』来源未注明;SOCD『同时抬起→无输入』未定义『松开覆盖键但仍按住较早键』该回退哪个方向;『input_buffer_window 应大于 parry_window,否则混乱』(行265)属手挥无机制说明。逐一给出明确取值/规则(违反『不得含糊』)。(systems-designer + ux-designer)

7. RC7 补检测公式或删除悬空旋钮 hold_threshold(200ms)/double_tap_threshold(200ms)——Detailed Rules 无任何长按/双击检测规则或公式,却出现在旋钮表(hold_threshold 还被 Space 200ms 边界用到),违反编码标准『数值须链接到公式/依据』。(systems-designer)

8. RC8 AC 精度与可测性微改:AC2『返回约 0.76』→精确 0.7647±1e-4;AC9 getAxisValue 缺轴参数,应为 getAxisValue('horizontal');AC3 补第二帧断言(按住第二帧 isActionJustPressed=false);AC5/AC6 枚举『所有 gameplay 输入』与『仅 UI 导航』的具体动作集及确切轴值(W→-1.0、S→+1.0);消费方 AC(AC13)改写为输入自有可观测量(consumeBufferedAction('Attack')==true)。(qa-lead)

9. RC9 澄清生命周期与架构约束:『启动初始化一次的持久单例』(行17)与『每场景 create() 重注册监听 + resetInputState』(行59/121)的张力需明确(全局服务 vs 场景内实例及其复位契约);确认全局 InputManager 单例不触犯技术偏好『禁止用全局状态承载 gameplay 逻辑』(输入作为基础设施服务大概率合规,但建议以 ADR 记录)。(systems-designer + qa-lead)

### Specialist Disagreements
D1【设备接口严重度——2026-07-18 跨评审 vs ux/qa,我部分裁定】:跨评审把 getActiveDevice/INPUT_DEVICE_CHANGED 定为 ⚠️ 警告、『架构阶段解决、非阻塞(附加式未回契约)』;ux-designer 明确不同意、qa-lead 亦按阻塞处理。我的裁定:接口契约面(方法+事件的签名/形状,以及撤销『所有设计问题已解决』的错误 Open-Q)须在实现前锁定——已批准的 MVP HUD 没有它就无法实现、AC-25 无法满足;但设备仲裁的细节逻辑与调参可留到架构阶段。即:契约=阻塞(B4),细节实现=架构阶段。两阵营各对一半,不静默选边。

D2【Dead→重开严重度——systems-designer 阻塞 vs ux-designer 建议】:我裁定为阻塞并入 B5——没有它 MVP 无法成环(死一次即卡死),且直接触及『越来越熟悉死亡』支柱的死→重来核心循环;但修复很小(定义 Restart 动作+映射,或死亡菜单上下文)。

D3【我不同意 ux-designer 的一处夸大】:ux-designer 称输入层 200ms 长按规则会『翻转一条弹反活判定、在生死机制上产生行为矛盾』,并举例『按住 250ms、攻击第 4 帧落下本应弹反却被 200ms 判为格挡』。此例不成立:弹反在攻击落点那一刻(第 4 帧≈67ms)裁定,而 parry_window(≤200ms)始终 ≤ 200ms 长按阈值,二者不会对同一次命中给出相反的弹反/格挡结论(67ms 时长按规则尚未触发)。B3 的真正阻塞理由是契约/单一来源/权责(输入层无权裁定弹反、parry_window 双源双单位、行223 自身规则会禁用 Parry),而非运行时判定冲突;我据此校正框架,以免高估一个其实无法复现的 bug。

D4【轻微】:systems-designer 提议给死区公式加 dz→1 除零守卫。鉴于旋钮安全域 0.05–0.25、变量域 0.1–0.25,dz→1 超出取值域、实战不会发生;守卫是廉价的防御性加固(可并入 B1),但非现实风险,勿高估。

### Senior Verdict — creative-director
输入系统 GDD 结构齐备(8/8,仅『Detailed Design』标题宜对齐标准『Detailed Rules』),Player Fantasy 的『感受它的缺席』框定精准,上下文 FSM 与缓冲/死区骨架合理;但作为一击必杀的输入底座尚不可进入实现——死区公式负半轴算错(移动/瞄准不公平,直接违背『无锁定』+『走位即生死』支柱)、缓冲模型自相矛盾且接口已在下游分叉、弹反归属与 parry_window 跨 3 份 GDD+注册表冲突、死亡→重开在 MVP 死锁(切断『熟悉死亡』核心循环)、HUD 硬依赖的设备契约缺失、约 13 条 Logic 行为与『延迟<1 帧』承诺无 AC。这些多为支柱级公平性缺陷而非打磨项,须先修再实现;但系统架构与多数内容稳固,属定向修订而非重构。裁决:NEEDS REVISION(6 项阻塞须先解决,scope 落在 L 且贴近 L/XL 边界——契约修订波及 player-control/combat/HUD 并可能新增 1–2 条 ADR,建议 producer 复核)。
