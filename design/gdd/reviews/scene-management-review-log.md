# 设计评审日志 — 场景管理系统 (`scene-management.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** XL
- **Specialists:** systems-designer, gameplay-programmer, qa-lead
- **Blocking:** 9 | **Recommended:** 10
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 — 全部 8 个必需节均 present（Overview / Player Fantasy / Detailed Rules / Formulas / Edge Cases / Dependencies / Tuning Knobs / Acceptance Criteria），另有 Visual/Audio、UI、Open Questions 三节增补。唯一偏差：§3 标题写作 "Detailed Design"（含"核心规则"子节）而非标准要求的 "Detailed Rules"（design-docs.md / coding-standards.md:20）——内容齐备，仅命名偏差，且为项目通例（combat/HUD 同样如此），归为极小项。无缺失节。

### Blocking(须在实现前解决)
1. 依赖节的通知表(§7)与依赖方向失真——三处须修（已逐行核实，勿误删真实契约）：(a) 幻影 CombatSystem.clearActiveHitboxes() —— combat-system.md 从未声明该方法，战斗自管判定区(combat:213 攻击者死亡即取消、:217 suspend 自冻)，真实契约是事件式：combat 发布 PLAYER_DIED/胜利(combat:127,242,363)、场景管理须订阅；(b) 幻影 UIManager.clearOverlays() on『UI 系统』—— UI 系统是 systems-index #16(Vertical Slice/Not Started)非 MVP，MVP 表现层是 HUD，HUD 靠自身 shutdown() off() 自拆(hud:254,AC-39)、不暴露 clearOverlays；(c) 反向缺口：场景管理依赖表未列 combat 为上游、也未记『订阅 combat 死亡/胜利事件触发转场』——而这正是承载 gameplay→death/victory 的真实契约。修复:删两处幻影调用、改记 combat 事件订阅、把 UI 通知改指 HUD 生命周期。注:unloadWeapon()/PlayerController.suspend·resume()/CameraController.init() 是真实双向契约(weapon:261,264;combat:252)——保留。

2. 缺失 HUD 生命周期通知(上条的镜像缺口)。hud-system.md:115,220,243 硬依赖场景管理提供 suspend()/resume()/shutdown()(暂停期 HUD 冻结、F2 危急脉冲的 t 须按场景 delta 累计否则长暂停后相位跳变、shutdown 须驱动 HUD off() 防重复订阅)，但 §7 通知表只列 PlayerController.suspend/resume，漏掉 HUD 的 suspend/resume/shutdown。修复:将 HUD 补进生命周期通知集。

3. 输入重置依赖性质硬/软三处自相矛盾，且『✓双向一致』(scene:411)为假。scene:395 标 resetInputState()『硬依赖—必须重置』，input-system.md:246 标同一条『软依赖—非阻塞』，而 Edge Case 7(scene:378)用 try-catch 吞掉失败通知并照常完成切换=软行为。公平性后果:若重置抛错被吞，缓冲/按住输入泄漏过场景边界；叠加单键即时重试(scene:68)与连点保护(Edge 1b)，一个『按住攻击』可能在死亡画面被泄漏输入自动触发重试或瞬间跳过死亡画面，直接击穿『死亡不是需要解析的叙事暂停』核心设计。修复:钉死失败语义(硬=失败则阻塞切换 / 软=失败则继续)，三处统一并为失败路径补 AC(现 AC 仅断言成功路径)。

4. 保暖重生(§3.1)混淆『资产缓存 vs gameplay 状态』，T_preload=0 归因错误，且与 unloadWeapon() 契约及武器系统规则冲突。事实:T_preload=0 源于 Phaser 全局 TextureManager 跨 scene.start() 保留纹理(资产)，与武器状态正交；weapon-system.md:232 明确武器状态不跨场景保留、新场景重分配起始武器；gameplay→death 用 scene.start()(scene:118) 必触发 shutdown()→unloadWeapon()(§7)。于是文档同时要求 unloadWeapon()(§7/AC:482) 又禁止『卸载 gameplay 资源』(§3.1)——自相矛盾。修复:重写 §3.1 区分(a)Phaser 资产缓存=保留(给出 T_preload=0)与(b)gameplay 状态=按武器系统重置为起始武器；并需设计师裁定 retry 是『恢复死亡瞬间武器/耐久快照』还是『重置到关卡起始满耐久武器』(两种重试手感截然不同)，据此改写 AC-20 及 §7 相关 AC。

5. 公式 4.3 对 6/7 非预加载场景潜在除零/规格缺口——最致命路径为死亡画面。变量表称 A_total∈[1,N](min 1)，但场景注册表(scene:36-44)中 6 个场景(title/menu/pause/death/victory/settings)标『需要预加载=否』即 A_total=0。若 ready() 门控被统一接线:ready(death)=0/0=NaN，NaN≥0.98 为假→死亡/暂停/胜利/菜单/设置永不就绪；最坏:玩家死亡触发 gameplay→death 时 ready=NaN→死亡画面永不出现→卡死在已死的 gameplay。文档从未声明非预加载场景的旁路规则，且变量表(≥1)与注册表(6 场景=0)本身矛盾。修复:显式特判 A_total==0 ⟹ ready=true，或声明 ready() 仅用于 A_total>0 场景、其余走即时切换旁路。(注:此为潜在规格缺口，触发依赖朴素接线，但变量表 vs 注册表的矛盾本身即是确定缺陷。)

6. 公式 4.2 的帧分片预加载模型在 Phaser Loader 上不可实现，而招牌『无加载条』幻想建于其上。Phaser 3 LoaderPlugin 是异步事件驱动，无任何『每帧限时切片』API；主线程最大卡顿源——大型图集 decode + filecomplete 时 WebGL gl.texImage2D 上传——是原子操作，无法被 α×budget 阈值切成 <5ms 分片(『每帧 0.1 个大资源』不可兑现)，而这恰是主导 T_preload(4.1 冷启动 650ms)的资源类别。修复:将 4.2 改写为事件驱动、粗粒度模型(在 title/menu 空闲场景整资源预加载、接受单图集上传一次性卡顿)，或把自定义流式/Worker 上传调度升级为 ADR(lead/technical-director，超出 gameplay 范围)；并按真实帧率而非公式算术验证『无加载条』承诺。三位专家皆flag，我判定为 blocking——因签名玩家幻想建于引擎不具备的能力上，实现者必然偏离规格。

7. isTransitioning 切换锁的生命周期完全未定义，却有 5+ 并发边界用例依赖它。Phaser 无内建『切换进行中』标志；文档发明 isTransitioning(Edge 1b:342、Edge 2:346、AC:504)却从未说明何时置位/清除(start() 时？旧 shutdown() 后？新 create() 后？首帧渲染后？)，也未说明竞争的 switchTo() 请求是排队还是丢弃。死亡连点去抖、切换中拒绝、死亡期按暂停均严格依赖此窗口的精确定义。修复:显式画出该锁的状态机(set/clear 时机 + 排队/丢弃策略)。

8. 同帧胜负仲裁:场景管理无机制兑现所声明的优先级，且与 combat 既有仲裁器重复。Edge Case 8(scene:382,384)断言『胜利>死亡』，但场景管理只被动响应 switchTo()、自身不检测生死；在 isTransitioning『首请求胜出』下，结果实际由事件到达顺序而非优先级决定。然而 combat-system.md:178-185 的 resolve_frame 已仲裁『玩家杀最后一敌 AND 同帧被命中→VICTORY』并只发一个胜出事件——故真正缺陷是归属/重复:combat 是同帧仲裁者(有数据也有规则)，场景管理应消费单一结果事件而非再仲裁。修复:声明 combat 拥有同帧胜负仲裁、发布唯一权威事件；删除场景管理的冗余再仲裁；并落定悬而未决的 PLAYER_DIED 唯一发布者(cross-review + HUD Open Q 已记)。

9. 可测性:时间类 AC 违反项目自身确定性测试规则且无测量基准；多条 BLOCKING 级边界规则无 AC。(a) 全部时间断言(<1000ms scene:472、≤300ms scene:512/516/518)违反 coding-standards.md『Determinism: no time-dependent assertions』，且未定义硬件/浏览器/冷热缓存基准→作为 Done 判据不可信、CI 必 flaky。改:拆为(i)确定性单测断言可判定部分(命中保暖分支、loader.load 未被调用⇒T_preload=0、硬切且无 camera fade、无菜单场景介入、生命周期调用顺序)+(ii)独立性能测试钉死基准环境 + N 次 p95。(b) 预加载失败 Edge 3a/3b/3c(352-356)、死亡×暂停优先 Edge 5a/5b(366-368)、胜利切换中死亡 Edge 8a(382)全部无 AC——一击必杀游戏中死亡判定正确性是核心。补:每条注入并发事件、断言被选中目标场景与被忽略/延迟事件的可独立测试 AC。

### Recommended
1. 公式 4.3 的 0.98 阈值在真实资源数下退化为要求 100%:(N−1)/N≥0.98 仅当 N≥50 成立(算例恰用 N=50),任何 <50 资源的场景次满比例都 <0.98,『允许 2% 非关键延迟』(scene:297)落空；且 ready 把总量%与关键%相与,关键 100% 但非关键 90% 时 ready=false→反被非关键卡住,与 Edge 3b 懒加载意图冲突。改:关键资源为唯一硬门、非关键切换后懒加载,或用绝对计数容错(允许 k 个非关键挂起)/max(比例阈值,(N−k)/N)。

2. 公式 4.4 内存模型非物理且运行时不可测:retention 乘错操作数(算例把活跃叠加层×0.8,但活跃叠加层应满额驻留,真正部分保留的是被压在下面的 base),『保留 80% 资源』无物理意义(纹理要么驻留要么被逐出),且浏览器无可靠 GPU/VRAM API(performance.memory 只含 JS 堆、仅 Chrome)。对专为防 512MB 崩页而设的系统,低估内存是安全隐患。改:重写为静态字节记账估算或去掉运行时强制;M_base/M_overlay/retention 入配置 + Tuning Knobs。

3. 帧时钟:4.2 把 T_budget 硬编码 16.67ms,但 Phaser RAF 默认跑显示器刷新率(144Hz→6.94ms/帧)除非锁帧,高刷屏下预加载门控恒算错,违反 delta-everywhere。改:声明 fps.target=60 硬锁或让预算由实际 delta 推导(并入项目已 flag 的 Frame-Clock ADR)。

4. 预加载饥饿反馈环:T_frame≥阈值时 should_preload 恒假,而激战恰占满帧;玩家逼近下一区块边界时多在战斗→预加载被持续饿死→战斗中被迫走冷启动阻塞加载(1000ms),line 251『战斗时自动暂停预加载』加剧。改:加保底推进(每 K 帧强制推进一最小分片,或用距离余量提前触发边界预加载),确保边界前必达 READY。

5. 预加载状态机(scene:129)IDLE→LOADING→READY→IDLE 缺 FAILED 与 INTERRUPTED/PAUSED 态,却要支撑 Edge 3(超时/损坏→阻塞/回退/后台重试)与 line 251(战斗中中断)。补 FAILED(→回退上一稳定场景)与 INTERRUPTED(战斗暂停↔恢复)转移。

6. 设置菜单无法从暂停打开:转场表只有 menu→settings 无 pause→settings,且 scene_stack_max_depth=2 结构性禁止 gameplay→pause→settings(需深度 3),旋钮说明(scene:422)自认此限制。绝大多数游戏允许暂停中改设置。决策:深度提到 3 / settings 改携 returnTo 的替换式转场 / 文档化限制。(并解决改键三方不一致:settings 声称含输入配置 vs input-system『不支持运行时重绑定』vs HUD 假设可改键即时重渲。)

7. Edge Case 4(内存超限时暂停中强卸 base 非必要资源,scene:360)与暂停→恢复保暖硬切(scene:442『pause→resume 绝不显示加载指示器』)冲突:暂停期卸掉 base 纹理,恢复必重载→弹出/卡顿,违背保暖恢复保证。二选一或分级(内存压力下改为拒绝叠加而非卸 base)。

8. Edge Case 5(scene:366)暗示暂停非原子(存在多帧开启窗口且其间 gameplay 仍可致死),对一击必杀公平性危险——玩家可能在自己按下的暂停开启中被杀。明确『暂停当帧原子冻结 gameplay』(与 combat suspend 自冻、HUD 已定暂停冻结一致),该边界用例随之基本消解。

9. 关卡系统依赖重新分级:switchTo(levelId) 只把 levelId 作不透明字符串透传(松耦合,现可用占位符实现)→应标软/前向,非硬依赖(scene:401);而 GameplayScene『接近边界预加载下一地图』(scene:74)与 victory→continue 的 nextLevelId 才真依赖尚未设计的关卡系统(#15,非 MVP,Open Questions 已 defer)——同步依赖表。

10. 数值/边界一致性小项:(a) AC『<1000ms』严格小于 vs 公式 4.1『≤1000ms、>1000 才告警』在恰好 1000ms 处结论相反;(b) α 范围 0.2–0.3(公式)vs 0.15–0.30(Tuning Knob)不一致;(c) 公式 ideal 200ms 与 AC『已预加载≤300ms』关系未说明;(d) 补 T_frame==12.5ms 恰好边界 AC(→false);(e) T_create 冷启动示例 180ms 超变量表上限 150ms——修;(f) 声明 T_total 各分量为硬钳还是典型值(四项上限之和恰=1000,若硬钳则『>1000 触发告警』永不可达,若软域则变量表撒谎);(g) transition_time_budget 超限只告警不阻断,定义超预算是否记为 bug。(附:§3 标题 Detailed Design vs 标准 Detailed Rules,极小且为项目通例,低优先。)

### Specialist Disagreements
1) 同帧胜负仲裁——我部分修正 gameplay-programmer:其称『无同帧转换优先级仲裁器→招牌时刻落空』,但 combat-system.md:178-185 的 resolve_frame 已仲裁 victory>death 并只发一个事件。故机制存在(在 combat),真正缺陷是归属/重复:场景管理不该再仲裁,应消费 combat 的单一事件。这降低了『机制缺失』的定性,但仍作 blocking(归属+去重修复)。2) 公式 4.2 blocking vs recommended——gameplay-programmer 标 blocking,systems-designer 与 qa-lead 标 recommended。我采 blocking:『无加载条』签名幻想建于 Phaser 不具备的帧分片能力上,实现者必然偏离规格,须改事件驱动模型+ADR。3) 公式 4.3 严重度——systems-designer 定性为必然致命『卡死在已死 gameplay』;我温和化为『潜在规格缺口,触发依赖朴素接线』,但变量表(A_total≥1)与注册表(6 场景=0)的矛盾本身即确定缺陷,故保留 blocking,以死亡路径的赌注证成。4) §7 通知表幻影范围——我修正三位专家可能造成的过度删除:逐行核实后只有 2/5 行是幻影(clearActiveHitboxes、clearOverlays),unloadWeapon/suspend·resume/camera.init 是真实双向契约(weapon:261,264;combat:252),修复时勿一并删除。5) 前序对齐状态——我同意 qa-lead 对本 GDD 头部『CD-GDD-ALIGN CONCERNS(resolved) 2026-07-13』的异议,并补强:2026-07-18 的跨 GDD 评审同样漏掉这些场景管理矛盾,且自承因超时/429 不完整(『re-run consistency + scenario passes』);更关键的是——2026-07-13 那次 CD 新增的『保暖重生规则』本身正是 blocking#4 资产/状态混淆的来源(一次修复引入了新的潜在冲突)。故两次对齐评审均欠核,『resolved』状态应重开。

### Senior Verdict — creative-director
骨架扎实、设计愿景连贯——8/8 节齐,四公式格式合规(具名式+变量表+域+算例),保暖重生/即时切换/后台预加载意图正确,且 weapon/camera/player-control 依赖经双向核对无误,整体设计在跨评审中被评为 STRONGLY COHERENT。但作为可实现规格不合格:作为 Foundation 协调枢纽,其依赖契约面在 3+ 处失真(2 处幻影调用 clearActiveHitboxes/clearOverlays、combat 事件方向反向且缺订阅、HUD 生命周期通知缺失),输入硬/软三处矛盾且自称『双向一致』为假并带公平性泄漏,保暖重生混淆资产/状态并与武器系统规则冲突需设计师裁定,公式 4.3 可使死亡路径永不就绪,而招牌『无加载条』机制(公式 4.2)建于 Phaser 无法实现的帧分片模型上。须先解 8 类 blocking 并落 2 个 ADR(预加载/流式模型、帧时钟-暂停冻结权威)再进实现——这不是快速补丁,是一轮实质修订+架构决策;但系统身份与愿景无须重做,故为 NEEDS REVISION(偏重)而非结构性重构。scopeSignal 定 XL:9 个下游依赖、4 条公式、触及 input/combat/weapon/HUD/level 多系统契约重谈、需 2+ 新 ADR,producer 排期勿低估。附:本 GDD 头部『CONCERNS(resolved)』对齐状态应重开——前序两次对齐评审均未捕获上述矛盾。
