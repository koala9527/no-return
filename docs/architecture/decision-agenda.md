# 架构裁决议程 — B 全架构攻坚(2026-07-21)

跨 4 组去重合并后共 31 条独立设计裁决(归入 6 份根因 ADR)与约 70 条去重机械修复。最高瓶颈是 ADR1 的 D1 Frame-Clock——几乎所有 Logic BLOCKING 单测、hit-stop 帧梯度、telegraph 公平与高刷屏帧窗都悬于此,须最先批;其次是 D7 结算模型/tie-break 与 D2 多敌顿帧公平漏洞。需人类拍板的主要是触碰创作支柱或 scope 的裁决(D5 精英预告下限、D28 死亡 shake、D20 空手 faucet、D21 格挡生态位、D9 胜利时刻、D14 闪避取消、D22 敌人防御里程碑、D8 机关致死、D25 攻击成本);其余 22 条有强技术推荐,确认即可。建议批准顺序 ADR1→ADR2→ADR3 以解锁战斗与 UI 史诗,ADR4/5/6 并行推进。

## 需人类拍板(11)

### D2 · 顿帧冻结作用域(多敌闪避公平漏洞)
- **背景**:pairwise 顿帧在玩家斩杀 A 时冻结玩家自身 5f(83ms),冻结期 dodge 只缓存;第二攻击者 B 不被冻结继续推进,其活跃帧落入该窗则玩家'读对 B 却被自己的击杀奖励锁死'必死——违背'每次死亡可回溯'支柱。
- **选项**:A: 玩家击杀顿帧期给 i-frame,或有第二攻击者活跃时抑制/缩短玩家侧顿帧 / B: 只冻结受击尸壳+世界视觉,玩家自身帧计数器保持 live
- **推荐**:B —— 既解锁死又更贴'背景静止、只有你高速'的核心幻想;玩家在他人尸壳定格时仍可闪 B。与 D14 dodge-cancel 耦合,须 game-designer + combat 同批决(公平支柱裁决)。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:animation, combat, player-control

### D5 · 精英 telegraph 是否可低于反应下限
- **背景**:散文称 telegraph 须 ≥~200ms(12f)才公平,却批准精英 8–12f(10f=166ms)。ai-programmer 视作规格修复,game-designer 视作可能需新机制的设计分叉,评审明确拒绝拍板、上交 user/CD。
- **选项**:A: 确定性 telegraph + learn-by-death(Souls 式,精英可低于下限,首遇死作为教训),定 telegraph_min_frames 为通用地板+精英显式豁免 / B: 给首遇/先手更长'read'档,首死也公平但净增机制成本
- **推荐**:倾向 A 控 MVP 成本,但 game-designer 最强论点成立:现规格下每次首遇精英都触发它承诺要避免的'垃圾 AI 秒了我'感。真正的 user/CD 裁决,直接呈两案。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:telegraph_min_frames, combat, animation, elite/boss 设计

### D7 · 结算执行模型 + 同帧平手 tie-break
- **背景**:即时式 resolve_hit 与批处理式 resolve_frame 两套互斥模型;'同帧互中→双死'与'死者命中立即取消'在精确同帧对称情形互斥,tie-break 依赖回调顺序=非确定。大概率需新 ADR。
- **选项**:A: collect→resolve→apply 三相批处理 + 严格同帧双死(删孤儿旋钮 attacker_priority_window,'死者取消命中'限跨帧) / B: 三相 + ±window 帧攻击者/更快者优先,旋钮改名 mutual_kill_window
- **推荐**:A —— 契合'绝对对称'支柱且确定性最简(默认 window=0 本就使互杀几乎不触发)。评审上交人裁决(涉及生死语义与支柱)。
- **ADR**:事件总线归属与结算权威 | **波及**:combat(Formula 4), entities.yaml, scene-management

### D8 · 环境机关致死 owner + 死亡契约(含身体推挤)
- **背景**:collision(Hazard→Body 直接致命、无视无敌帧)、combat(经战斗裁决可闪)、weapon(hazard consumeDurability 绕过战斗)三方契约冲突;机关系统 GDD 不存在且不在 MVP 十系统内。身体推挤能否把实体推入 Hazard 亦悬。
- **选项**:A: 机关死走 collision 直接致命(简单但玩家无法闪) / B: 经 combat 裁决(可被无敌帧闪、遵守胜利优先),给 resolve_hit 加'伤害来源类型'参处理无朝向滚石/火海
- **推荐**:指派单一 owner + 单一死亡契约,推荐 B(经 combat、可闪)契合公平支柱;非 MVP 可先 stub,不阻塞实体核心战斗。推挤致死于 VS 阶段随 Hazard 组落地再开。上交人裁决。
- **ADR**:事件总线归属与结算权威 | **波及**:combat, collision, weapon-system, 未来 hazard-system

### D9 · 胜利时刻:玩家存活 vs 死亡溶解
- **背景**:Formula 4 与 scene 判'玩家存活',但 Visual/Audio §2 写'玩家晚 1-2 帧溶解(惨胜悲怆)'——机械结果与情绪双重相反,且该帧无可观测胜利事件。
- **选项**:A: 玩家完全存活、无死亡表现、直进胜利转场,该帧不发 PLAYER_DIED、发独立胜利事件 / B: 播死亡溶解但关卡判通过,须定义'关卡结果解耦于角色生死'
- **推荐**:A —— 机械最简、可观测清晰、AC 可测;若坚持保留悲怆情绪则 B 需完整定义解耦。创作情绪取舍,上交人裁决。
- **ADR**:事件总线归属与结算权威 | **波及**:combat, scene-management, vfx, camera

### D14 · 闪避能否取消 recovery + 取消帧 hitbox 致死语义
- **背景**:Player Fantasy 立在'每个动作是不可撤销的承诺、出刀即暴露硬直',规则却让闪避取消 startup/active/recovery;若随时取消 recovery,whiff 惩罚被架空、承诺幻想被掏空。且动画称取消延后 1 逻辑帧、该帧 hitbox 仍结算(可致死),与'闪避=纯逃生'冲突,且该值本应 combat 权威非动画。
- **选项**:A: 闪避可取消 recovery,以 dodge_cooldown=20 稀缺+前 3 帧非无敌维持张力,取消即时、立即关闭已生效 hitbox(纯逃生) / B: recovery 不可取消(出刀承诺代价),取消延后 1 帧、该帧 hitbox 仍致死
- **推荐**:A —— 闪避是唯一逃生手段,剥夺取消能力伤害保命体验;但须显式写出维持'承诺'张力的帧关系(冷却稀缺+前 3 帧脆弱窗,is_invincible 返回 false)并与 whiff 惩罚对齐。移除动画侧 dodge_cancel_latency 所有权,语义归 player-control/combat。支柱完整性裁决,须 CD/game-designer+combat 同批决。
- **ADR**:目标动作-状态与命令接口 | **波及**:player-control(状态机/取消), combat(whiff 惩罚/hitbox 结算权威), animation(移除该规则所有权)

### D20 · 空手是否加保底武器 / faucet
- **背景**:Player Fantasy'只要还活着手就永不空'与 Rule'夺刀或死'不设保底自相矛盾;空手保留闪避+无敌帧求生能动性。
- **选项**:A: 软化幻想文案维持无保底(夺刀或死),仅解决档内矛盾,空手→重武装中位时间留玩测 / B: 补最小恢复保证(敌人保底掉武器或给空手主动动词),确保总能回 Armed
- **推荐**:A —— CD 裁定现设计支柱对齐可辩护,缺陷收窄为档内矛盾;game-designer 主张 B(硬 faucet)。是否加硬 faucet 上交人裁决。
- **ADR**:耐久与武器契约 | **波及**:weapon-system, enemy-ai(掉落分布), level-design, player-control

### D21 · 格挡专属生态位 + 弹反落空代价 + 格挡能否直接反击
- **背景**:格挡耗 2× 耐久且无反击,parry(0 耗+反击窗)与 dodge(0 耗+无敌帧)皆免费,格挡读作'执行失败的兜底'而非招牌'赌命格挡';弹反误时优雅退化为普通格挡,赌感被兜底稀释;状态机缺 Blocking→Attacking。G2/G3/G4 重复。
- **选项**:A: GDD 写明格挡专属生态位(多段/不可闪避攻击、逼墙无闪空间、长按覆盖更宽角度)+ 给弹反落空真实代价(更长 recovery/额外耐久)+ 允许格挡直接反击(Blocking→Attacking) / B: 维持现状仅玩测警告、靠数值调参救场,格挡定位纯防御过渡
- **推荐**:A —— CD 升级为 GDD 级设计决策(触及核心支柱+招牌幻想),给格挡不被 0 耗闪避/弹反挤出的生态位;但否定'数学上被支配'的绝对表述。补攻击方可读的'被格挡'反馈拍(MVP 无 VFX/音频)。是否硬门禁于实现前上交人裁决。
- **ADR**:耐久与武器契约 | **波及**:weapon-system, combat(攻击词汇/弹反成败), enemy-ai, player-control, animation

### D22 · 敌人防御/弹反 niche 是否进 MVP
- **背景**:combat 要求 AI 在玩家命中前进入防御态,但'攻击逼近'未定义,无 defend_reaction_frames/敌方 parry_window/parry_rate,而 AC 已断言精英弹反成功;现敌人名册与 AC 已含盾卫/精英。
- **选项**:A: 现在定义敌人防御(defend_reaction_frames+弹反时序/公式/旋钮+安全范围),盾卫/精英留 MVP 名册、以背刀/破盾为反制 / B: 从 MVP 名册砍盾卫/精英,把敌人防御正式分层到后续里程碑并撤依赖 AC
- **推荐**:里程碑裁决(producer+game-designer)。现名册与 AC 已含这些敌人,不作为=留活的阻塞。帧完美反应=无法破的墙、太慢=永不格挡,安全范围很关键。
- **ADR**:耐久与武器契约 | **波及**:combat(BLOCK/PARRY 结算), 敌人名册, AC(D1/D2), 武器耐久对称, 格挡生态位

### D25 · 攻击方耐久成本对 WHIFF/BLOCK 的映射
- **背景**:目前仅定义 KILL→cost 10,挥空(WHIFF)与打盾(BLOCK)时攻击方扣不扣耐久未定义——节奏/试探成本杠杆。
- **选项**:A: 仅命中致死扣攻击方耐久,挥空/打盾不扣(不惩罚试探) / B: 接触即扣(打盾也扣),挥空不扣(攻防双方都损耗、加快消耗)
- **推荐**:A 最直观且鼓励主动进攻;但打盾是否双方损耗直接影响'格挡对拼'节奏,上交人裁决。
- **ADR**:耐久与武器契约 | **波及**:combat, weapon-system, player-control

### D28 · 玩家死亡镜头是否震屏
- **背景**:动画 Rule7 + AC-HD-10 对称锁(BLOCKING)与 combat'敌我共用含 shake'要求玩家死与敌死逐项对称含 shake,但 camera 明文'死亡镜头用凝止不晃动'——AC-HD-10 必对 camera 判 FAIL。守护'你不会越来越强'反支柱的创作级裁决。
- **选项**:A: 玩家死含 shake,字面时间线与敌死逐项对称 / B: 玩家死用凝止无 shake(分量对称+施加/承受的诗意区分),放宽 AC-HD-10 为'除 shake 外全节拍逐项对称'
- **推荐**:B(偏 camera)—— Player Fantasy 明写'那一刻你不欢呼,你在呼吸',对自己之死施加强 shake 读作胜利/施加,凝止更贴呼吸/承受且仍守反支柱。须 CD+combat+animation+camera 联署,非单方拍板。
- **ADR**:相机策略 | **波及**:animation(AC-HD-10/Rule7), combat(死亡序列), camera(凝止规格)

## 有强推荐·确认即可(20)

### D1 · Frame-Clock:固定步长 vs 变长 delta
- **背景**:相机 lerp/hitstop/顿帧/telegraph/输入缓冲全悬于一个尚未裁定的全项目时钟;高刷屏(120/144Hz)下裸帧窗会缩水(6 帧弹反在 144Hz 仅 ~42ms),摧毁一击必杀公平;player-control 是 Logic BLOCKING 系统,不定则无确定性单测可写。G1/G2/G3 三组重复提出。
- **选项**:A: gameplay 逻辑固定 60fps 步长(帧为规范单位、确定性单测、注册表全用帧),仅相机/HUD 用 delta 插值 / B: 全程变长 delta + 帧率无关缩放(高刷顺滑但非确定)
- **推荐**:A —— 三组一致强推。一击必杀靠帧精度公平,注册表(parry/telegraph/hitstop)已全用帧;逻辑固定步长给确定性测试,delta 只用于表现插值。帧计数器可注入供测试;仅在相机/输入边界转 ms。此为 6 份 ADR 的基石,确认即可推进。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:combat, player-control, animation, camera, input, enemy-ai, scene-management, collision

### D3 · 死亡镜头节拍是否进 MVP
- **背景**:相机 Rule7 死亡节拍(hitstop+震动+停留)服务'一刀生一刀死'残酷对称,但本文档内完全未接线;两位专家把'移出 MVP'列为选项,CD 拒绝作默认。
- **选项**:A: 保留于 MVP,补齐接线(订阅 PLAYER_DIED、DeathHold 状态、时长入调参表、ms→帧对齐 hitstop_kill=5) / B: MVP 砍掉节拍仅简单切死亡画面,留后续里程碑
- **推荐**:A —— CD 有意为支柱加入残酷对称,应修接线而非砍意图。跨系统权威(帧时钟/hitstop 归属/栈优先级 Death>KillStill)交本 ADR。接线本身多为机械修复。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:camera, scene-management, combat, animation

### D4 · Telegraph 语义:逻辑节流 vs 逻辑自由跑+渲染采样
- **背景**:精英 telegraph 8–12f(133–200ms)已处人类反应下限,公平只在'learn-by-death 记住固定视觉签名'下成立;telegraph 阶段是逻辑节流(每姿态确定性可见)还是逻辑自由跑+渲染采样,决定核心难度内容是否公平。
- **选项**:A: 逻辑节流,telegraph 每 keyPose 确定性可见(视觉签名恒定) / B: 逻辑自由跑+渲染采样,保留 F3 渲染底线 min_telegraph_render_frames
- **推荐**:A —— learn-by-death 公平要求确定性视觉签名,8–12f 窗口经不起渲染丢帧。并入 Frame-Clock ADR 一并钉死。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:enemy-ai, animation

### D6 · 敌人状态转换同帧优先级
- **背景**:States 表给出各转换触发条件,但多条同 tick 同真时无优先级;combat 与 player-control 都定义了显式优先级,enemy-ai 没有,导致相同局面 AI 行为发散,破坏 learn-by-death 可预测性。
- **选项**:A: 威胁优先(Death/Stagger > 背刀反应 > 圈内+token 攻击 > 追击 > 失去视野/搜索 > 重定位) / B: 信息优先(失去视野/搜索抢占攻击,刚失明即脱离)
- **推荐**:A —— 镜像 combat 优先级哲学,已投入的敌人应打完攻击决策而非翻转搜索。无论选哪案都须发布完整逐 tick 优先级列表以保确定性。
- **ADR**:Frame-Clock & Hit-Stop Authority | **波及**:enemy-ai 单体确定性, QA Logic AC

### D10 · 拾取目标归属 + PICKUP_TARGET_CHANGED owner
- **背景**:collision 只在按键时暴露 onPickup(item),'重叠未按键'的提示无事件机制,weapon/collision/HUD 互指。提示目标必须等于 onPickup 实际抓取物,否则'显示 A 拾取 B'可致死。AC-05/23/24/26 无 owner+事件不可实现。
- **选项**:A: collision-detection 拥有持续目标选择(已跑 overlap+onPickup)并发布 PICKUP_TARGET_CHANGED,复用同一最近规则 / B: weapon-system 拥有(它拥有最近选择/拾取语义)并发布
- **推荐**:A —— collision 已检测重叠且拥有 onPickup,在此托管持续目标最省地保证 target==picked-up(同源)。指派 + 加事件即可,强推确认。
- **ADR**:事件总线归属与结算权威 | **波及**:collision-detection, weapon-system, HUD 拾取提示

### D11 · 攻击 token 生命周期与仲裁
- **背景**:Formula 3 只查 can_attack;'以一敌多可解'依赖三条缺失规则:谁获释放的 token、token 在哪个相位释放、token 池作用域/恢复;非 token 敌人还需非重叠包围位。
- **选项**:A: 最近合格者获取、recovery-start 释放、每遭遇战池、须错峰 windup 使两持有者不同帧命中、非 token 敌人占不同包围扇区 / B: 等待最久者获取(公平轮换)、cooldown-end 释放、房间级池
- **推荐**:A 求响应,若玩测显示单一敌人垄断压力再加 B 的公平轮换。错峰 windup 规则不可协商。详细避让算法可延至 pathfinding ADR。
- **ADR**:事件总线归属与结算权威 | **波及**:群战/以一敌多, collision-detection, pathfinding ADR

### D12 · 朝向/瞄准表示法:连续向量 vs 8 向枚举
- **背景**:正文八方向、Formula 连续归一、combat 背刀用连续夹角 60°/120°;键鼠天然 8 向、手柄 360° → 同一裁决设备级精度不公平;正对/正背(dot≈±1)最易 acos 溢出 NaN。G1/G2/G3 三组重复。子问题:鼠标是否独立瞄准(与投掷耦合)。
- **选项**:A: 全项目统一连续单位向量(键鼠也走同一角度管线+统一量化/迟滞),combat 连续夹角公平旋钮不变,退化输入靠 clamp 守卫 / B: 统一 8 向枚举,背刀改象限判定,消 NaN 但降精度
- **推荐**:A —— combat 已把连续夹角列为最高优先级公平旋钮,改象限会降精度;用连续向量+机械 clamp 守卫最省改动。MVP 朝向=移动方向、鼠标不独立瞄准('用身法瞄准'),独立 getAimDirection() 随投掷回归(见 D23)预留。getFacing 冻结签名须先钉死。
- **ADR**:目标动作-状态与命令接口 | **波及**:player-control(getFacing), combat(背刀夹角), animation(迟滞象限), input(键鼠量化), enemy-ai

### D13 · 输入缓冲模型:每动作独立 vs 全局单槽
- **背景**:Core Rule3'每动作独立缓冲'与 Edge Case'硬直中连按只留最后一次'互斥,FIFO 与 LIFO 措辞冲突;后果攸关生死(硬直末先按 Dodge 求生又慌按 Attack:独立缓冲两者都排队、全局单槽只留 Attack=没闪成=死)。
- **选项**:A: 每逻辑动作各一缓冲槽 + FIFO 消费(求生 Dodge 不被后按 Attack 挤掉) / B: 全局单槽 + 新输入覆盖(更简但求生 Dodge 可能被覆盖)
- **推荐**:A —— 无锁定走位即生死,求生输入不应被覆盖。签名统一 consumeBufferedAction(action),唯一消费者=player-control 动作状态机,时间源改可注入单调时钟保确定性。
- **ADR**:目标动作-状态与命令接口 | **波及**:input, player-control, combat

### D15 · 弹反输入模型:单键时机派生 vs 独立 Parry 动作
- **背景**:input 暴露独立 Parry 动作+'长按>200ms=持续格挡',而 player-control 从 frames_since_block_pressed 经 Formula 3 派生弹反、只查 isActionDown('Block');两套模型并存须二选一;输入层还无权按 200ms 长按裁定弹反(看不到敌人攻击落点)。
- **选项**:A: 从 Block 按下时机派生(单键:早帧=弹反、续按=格挡),input 引用该模型删独立 Parry 动作 / B: 独立 Parry 逻辑动作分键触发
- **推荐**:A —— 单键时机派生更贴'举刀即赌'的低操作负担,与格挡→弹反退化连续语义一致。随 D1 把 parry_window 统一为帧(input 引用注册表值),删输入侧 parry_window 旋钮与 200ms 边界。
- **ADR**:目标动作-状态与命令接口 | **波及**:player-control(Formula 3), input(删 Parry/统一单位), combat

### D16 · 敌人方向感知 / 背刀盲区模型
- **背景**:Formula 1 纯半径(360° 瞬时感知),直接矛盾于把整个背刀公平幻想立在方向感知上的散文/Edge/Visual。
- **选项**:A: 视锥 vision_cone_angle + close_awareness_radius(近身全向防永久贴背),Formula 1 改 d≤Ra AND LoS AND(在锥内 OR d≤近身半径),背刀盲区=锥外 / B: 全向检测但对身后加量化的后向感知延迟(帧)或缩小后向半径
- **推荐**:A —— 真视锥+近身全向最贴'背刀盲区'幻想且易推理;仍须量化后向过渡延迟。属设计缺口非调参值,补两个新旋钮。
- **ADR**:目标动作-状态与命令接口 | **波及**:combat(背刀需相对朝向), animation, player-control(对称), enemy-ai Tuning

### D17 · 敌人 windup 期是否持续重新瞄准
- **背景**:player-control 锁玩家活跃帧朝向,敌人侧无等价规则且无 turn_rate 旋钮;敌人是否 windup 中持续重瞄决定'侧步/绕背'幻想是否成立。
- **选项**:A: telegraph 起始帧锁敌人朝向(带小幅预锁追踪容差),侧步/绕背可靠受奖 / B: 允许 windup 中续瞄,受 turn_rate_deg_per_s 上限约束(闪向侧面只部分安全)
- **推荐**:A —— telegraph 起始锁定+仅预锁/追踪相位小容差,保住核心无锁定反制。无论哪案都须新增 turn_rate_deg_per_s。
- **ADR**:目标动作-状态与命令接口 | **波及**:combat(命中瞬相对朝向), animation, player-control 对称, enemy-ai Tuning

### D18 · 耐久阈值统一:30/10 vs 66/33
- **背景**:注册表(2026-07-18)把 30/10 定为权威('刀身裂纹/刀鸣/HUD 三处齐声·同帧翻转'),但 animation 自建 crack_tier_thresholds=[66/33] 读原始耐久;两份 CD 已批 GDD 做互斥契约,核心 HUD 幻想目前为假。G3/G4 重复。
- **选项**:A: animation 删自持阈值、改消费 severity 枚举(healthy/worn/critical)统一到 30/10,severity 保持上游单源 / B: 重构'三处齐声':HUD+刀鸣 30/10,刀身裂纹独立 66/33 渐进档,severity 降为 HUD 本地派生
- **推荐**:A —— animation 是注册违规方,A 保同帧签名同时性与单一上游源;动画作纯表现消费者不应自持阈值(违反其 Rule 1)。先解此项再定 severity 归属。须 CD+game-designer 会签,registry 权威支撑,确认即可。
- **ADR**:耐久与武器契约 | **波及**:animation, weapon-system(公布 getDurabilityTier/severity), hud-system, audio(未来)

### D19 · 重生/死亡后武器状态:恢复快照 vs 重置起始武器
- **背景**:scene §3.1 保暖重生要求恢复,但 weapon:232 明确武器状态不跨场景保留、新场景重分配起始武器;1HK 高频死亡下 retry 恢复死亡瞬间快照还是重置满耐久起始武器,手感截然不同。G1/G2 重复。
- **选项**:A: 恢复死亡瞬间武器+耐久快照(延续处境、惩罚更轻) / B: 重置到关卡起始满耐久武器(与 weapon:232 一致、retry 更纯粹)
- **推荐**:B —— 与既定规则一致且契合'越来越熟悉死亡'的纯粹重来支柱。§3.1 须区分 Phaser 资产缓存(保留、给 T_preload=0)与 gameplay 状态(重置),该混淆本身是机械修复。须与经济/敌人掉落协调。
- **ADR**:耐久与武器契约 | **波及**:scene-management, weapon-system, combat, enemy-ai(掉落)

### D23 · 投掷机制 MVP 是否实现 + 独立瞄准
- **背景**:概念含飞刀/投掷且鼠标已绑攻击,Player Fantasy'掷入咽喉'列招牌抉择,但 MVP 动作集只有移动+近战布尔动作,且与单武器 Rule 6 冲突(投出唯一武器=即刻空手)。G1/G2 重复。
- **选项**:A: MVP 显式排除投掷,声明'MVP 动作集不含投掷'、预留无冲突键位、无独立鼠标瞄准,推迟到 VS(需要时走完整契约) / B: MVP 即实现(补瞄准向量契约/飞刀数据/命中回收规则),扩大范围
- **推荐**:A —— 显式声明排除并预留键位,避免静默省略造成鼠标/瞄准契约幽灵需求;与 D12 连续向量一并定便于日后回归。若保留招牌节拍则必须走完整契约不能半吊子。scope 决策(producer/game-designer 确认)。
- **ADR**:耐久与武器契约 | **波及**:input, combat, weapon-system, player-control, game-concept

### D24 · 一击必杀下的武器身份维度
- **背景**:combat 只结算最近单目标防群杀,单目标连段无价值(第一刀已杀);双刀付最高耐久换近乎无用连击=陷阱选项。
- **选项**:A: 用 reach/startup/攻击弧/能否格挡弹反/耐久 重述武器差异、弃'连击数'为卖点,并定义双刀两段耐久计费 / B: 保留连击身份,给连击在 1HK 下独立价值(首段更快 startup 抢先手/更宽弧)
- **推荐**:A —— 在 1HK 里 reach/先手/防御能力才是有意义差异维度,连击数是伪选择。
- **ADR**:耐久与武器契约 | **波及**:weapon-system, combat, animation

### D26 · 相机是否提供 look-ahead
- **背景**:跟随只锁玩家+死区+边角钳制,无锁定一击必杀下贴墙致命敌人会完全出屏(相机 GDD 自认此公平性风险却无机制)——最可能在玩测击穿支柱的缺口。
- **选项**:A: 加可调方向 look-ahead 旋钮(按移动/瞄准方向前移相机),相机自身把逼近威胁纳入视野 / B: 明确不做,把出屏致死交敌人出生规则+预警(AI 保证敌人不在屏外发起致命攻击)
- **推荐**:A 为主 + B 兜底 —— 小幅可调 look-ahead 作首要安全边距(用真实移速量化 deadzone_half+滞后 ≤ 反应边距),AI 出生/预警作二次保险。须在公平性玩测前定案。
- **ADR**:相机策略 | **波及**:camera, enemy-ai, player-control

### D27 · 相机实现:Phaser 内置封装 vs 自研
- **背景**:死区×lerp 组合、震动衰减曲线可确定实现取决于用 Phaser setDeadzone/camera.shake 还是自研线性衰减;影响 headless 可测性与多处 AC 改写。相机 GDD 已声明技术实现延至 ADR。
- **选项**:A: 封装 Phaser 内置(组合由引擎定义,AC 改稳态断言、开发快,但内部曲线/亚像素需核实且 headless 难测) / B: 自研死区+lerp+震动(完全可控可确定性单测,但要自证帧率无关+除零守卫,工作量大)
- **推荐**:倾向 A(封装)降低实现与维护成本,可测性缺口交 ADR 与集成测试;须落 Camera ADR 裁定封装 vs 自研与帧率无关性(对接 Frame-Clock)。此项 lead-programmer/technical-director 共裁。
- **ADR**:相机策略 | **波及**:camera, tests(headless 可测性)

### D29 · 预加载模型:帧分片幻想 vs 事件驱动
- **背景**:帧分片预加载模型在 Phaser LoaderPlugin 上不可实现(异步事件驱动、无每帧限时切片 API,图集 decode+texImage2D 上传是原子操作),而'无加载条'幻想建于其上;状态机缺 FAILED/INTERRUPTED 态。
- **选项**:A: 改写为事件驱动粗粒度模型(title/menu 空闲场景整资源预加载、接受单图集一次性卡顿),补 FAILED(→回退上一稳定场景)/INTERRUPTED(战斗暂停↔恢复)转移 / B: 把流式/Worker 上传升级为独立 ADR 追求真'无加载条'
- **推荐**:A(MVP)—— 事件驱动+粗粒度务实可实现;若要真无缝可把 Worker 上传另立 ADR。按真实帧率验证'无加载条',T_budget=16.67ms 硬编码交 Frame-Clock 决定。
- **ADR**:场景与预加载 | **波及**:scene-management, 未来 streaming ADR

### D30 · 暂停中能否打开设置菜单
- **背景**:转场表只有 menu→settings 无 pause→settings,且 scene_stack_max_depth=2 结构性禁止 gameplay→pause→settings(需深度 3),绝大多数游戏允许暂停中改设置。
- **选项**:A: 把栈深上限提到 3,允许 gameplay→pause→settings 叠层 / B: settings 改为携 returnTo 的替换式转场(不叠层,从 pause 替换进 settings、返回原 pause),保持深度 2
- **推荐**:B —— 替换式 returnTo 复杂度最低即可满足暂停改设置;并须一并解决改键三方不一致(settings 称含输入配置 vs input'不支持运行时重绑定' vs HUD 假设即时重渲)。
- **ADR**:场景与预加载 | **波及**:scene-management, input, hud-system

### D31 · 输入设备契约 + 运行时重绑定范围
- **背景**:已批准 MVP HUD 硬依赖设备契约(getActiveDevice()+INPUT_DEVICE_CHANGED+按设备绑定查询、'绝不硬编码 E'),但 input 接口纯 pull、零事件、不暴露设备/绑定查询,'固定映射表'读作硬编码违反数据驱动;settings 又称含输入配置而 input 明确'不支持运行时重绑定'。
- **选项**:A: 补设备契约(getActiveDevice 含品牌+手动覆盖+字形回退、INPUT_DEVICE_CHANGED、切换/断连规则、绑定外置为配置 getBinding),MVP 删 HUD'改键即时重渲'子句延后运行时重绑定 / B: MVP 即支持运行时重绑定(扩大 input 范围)
- **推荐**:A —— 设备字形契约是 MVP HUD 硬依赖必补;运行时重绑定延后(删三处 rebind-rerender 子句),避免 QA 永久失败测试。撤销 input'所有设计问题已解决'。
- **ADR**:场景与预加载 | **波及**:input, hud-system, scene-management(settings)

## 6 份 ADR 划分

- **Frame-Clock & Hit-Stop Authority ADR** — 覆盖:统一时基(固定步长@60fps 逻辑 vs 变长 delta)、时间单位(帧 vs ms)、顿帧冻结语义与作用域、逐实体帧计数器冻结契约、telegraph 确定性与 telegraph_min_frames、AI 逐 tick 优先级确定性。阻塞:全部 Logic BLOCKING 单测、hit-stop 帧梯度、多敌闪避公平漏洞、死亡节拍接线、高刷屏帧窗缩水。这是 6 份 ADR 的基石,须先批。 | 决策:D1,D2,D3,D4,D5,D6
- **Event Bus Ownership & Combat Resolution Authority ADR** — 覆盖:PLAYER_DIED 唯一发布者=combat、同帧胜负仲裁与三相结算模型(mutual_kill_window)、ENTITY_KILLED/ENEMY_KILLED 命名与带符号载荷、KILL_FREEZE_ENTER/EXIT 事件、PICKUP_TARGET_CHANGED 归属、hazard 致死单一 owner 与死亡契约、attack-token 仲裁与错峰。阻塞:combat/HUD/scene/animation 事件接线、拾取提示安全、机关致死路径、以一敌多可解。 | 决策:D7,D8,D9,D10,D11
- **Entity Action-State & Command Interface ADR** — 覆盖:getActionStateView() 原子快照 + is_invincible/is_parrying/is_blocking 谓词、getFacing(冻结签名)与 getAimDirection、朝向连续向量表示与量化/迟滞、consumeBufferedAction 唯一消费者(player-control)+带参签名+可注入单调时钟、输入缓冲模型、闪避取消与取消帧 hitbox 语义、弹反单键派生、敌人视锥/瞄准锁定对称。阻塞:combat 每帧结算查询、animation 每帧快照、无锁定走位公平、弹反权威收敛。 | 决策:D12,D13,D14,D15,D16,D17
- **Durability & Weapon Contract ADR** — 覆盖:severity 阈值统一 30/10 与'三处齐声'同帧翻转、getCurrentWeapon 权威命名与访问器、重生武器态(重置起始武器 vs 快照)、空手 faucet、格挡专属生态位+弹反落空代价+Blocking→Attacking、敌人防御 niche 与 defend_reaction_frames、投掷 MVP 范围与独立瞄准、1HK 武器身份维度(reach/先手取代连击)、攻击方 WHIFF/BLOCK 耐久成本。阻塞:耐久 Logic 单测权威值、HUD/animation 契约漂移、武器平衡校算。 | 决策:D18,D19,D20,D21,D22,D23,D24,D25
- **Camera Strategy ADR** — 覆盖:方向 look-ahead 安全边距(量化 ≤ 反应边距)、Phaser 封装 vs 自研死区×lerp+震动、死区与 lerp 组合主公式与稳态 AC、震动峰值收敛(±8px)与 duration≤0 守卫、帧率无关性对接 Frame-Clock、死亡镜头 shake vs 凝止。阻塞:相机 GDD 多处 AC 改写、headless 可测性、死亡节拍、出屏致死公平缺口。coding-standards 要求本系统必须有 ADR(现缺)。 | 决策:D26,D27,D28
- **Scene, Preload & Input-Device Contract ADR** — 覆盖:预加载模型(帧分片幻想→事件驱动粗粒度/Worker 上传另立)、FAILED/INTERRUPTED 状态、保暖重生 Phaser 资产缓存 vs gameplay 状态拆分(T_preload=0 来源)、pause→settings 替换式 returnTo 转场、输入设备契约(getActiveDevice/INPUT_DEVICE_CHANGED/数据驱动 getBinding)与运行时重绑定范围延后。阻塞:场景切换确定性、HUD 设备字形硬依赖、暂停改设置、死后重开死锁。 | 决策:D29,D30,D31

## 机械修复清单(85,直接改无需裁决)

1. `design/gdd/collision-detection.md (AC1/AC3 ~236/240)` — 碰撞 AC 只断言本系统输出(如'活跃帧内重叠≥1px→onHit 每次挥砍恰一次'),致死/无敌判定归 combat;矩阵标签仅表交互类型(供碰撞组连线),移除致命/命中致死等裁决性动词。
2. `design/gdd/collision-detection.md (Formula 3 142-160; AC8 250)` — 替换为真实代价模型 available_ms=frame_budget_ms×ccf、max_checks=available_ms/cost_per_check,指定宽相(空间网格/四叉树)使 ac=100 最坏入预算并重推输出范围;AC8 重定级为 tests/performance 基准(参考机型/最坏布局/帧窗/分位)。宽相策略另立 ADR。
3. `design/gdd/collision-detection.md (Edge 164/178; AC7 248)` — 指定确定性度量+决胜(中心到中心距离,等距取最小实体 ID)替换'按碰撞检测顺序';与 combat 30/45/50px 范本对齐,AC7 引用。
4. `design/gdd/collision-detection.md (矩阵 52 vs Edge 172)` — 统一 Static×Static=❌ 不检测,同步矩阵与边界情况措辞。
5. `design/gdd/collision-detection.md (Rule 33/Formula2 116 vs 178/AC 248)` — 删/校正'范围攻击'表述匹配单目标最近意图(圆形体供触发区/机关形状而非玩家多命中 AoE),明确 Hazard 组多杀是否唯一多目标路径。
6. `design/gdd/collision-detection.md (AC2 238)` — 改写为'解算后 AABB 不重叠(穿透 0)、法向速度归零、切向保留(可沿墙滑)',避免把正确贴墙滑行误报 bug。
7. `design/gdd/collision-detection.md (Tuning/不变式 224)` — pickup_range 不变式'>'改'≥'或加宽范围/默认值,使 48=1.5×32、96=1.5×64 边界成立。
8. `design/gdd/collision-detection.md (209/223)` — attack_collider_duration 改用帧表达(取自 animation 活跃帧),消除 60fps 下 ms↔帧 off-by。
9. `design/gdd/collision-detection.md (变量表 98-105 vs Edge 170-174)` — 变量表范围与边界情况自洽;补 AC:尺寸 -1/0 均 clamp 到 1×1 并告警;核对 weapon attackRange 与 200px 上限是否静默截断长兵器判定箱。
10. `design/gdd/collision-detection.md (Overview/AC 全段)` — 补边界 AC(gap0 不触发/overlap1px 触发/跨 N 物理步同目标 onHit 恰一次/确定性 AC);清理三处重复矛盾小节(两 Open Questions/两 Visual-Audio/两 UI Requirements),校正 Status,撤销'所有问题已解决'。
11. `design/gdd/input-system.md (Formula 1 127)` — 死区改 filtered=sign(raw)·(|raw|-dz)/(1-dz),补负半轴 AC(raw=-0.8→-0.7647±1e-4),补 dz→1 除零守卫。
12. `design/gdd/input-system.md (49/219/223/259)` — 删输入侧独立 Parry 动作、200ms 分类边界、parry_window 旋钮;弹反窗口由 player-control 以帧拥有;输入层只暴露 Block justDown/按住时长;AC9-11 改写为输入自有可观测量或移交(配 D15)。
13. `design/gdd/input-system.md (Formula 4 188)` — 手柄振动衰减移出输入系统到未来触觉/反馈附录,勿与 MVP 验收混读。
14. `design/gdd/input-system.md (Dead 上下文 99/107; 动作表 39-52)` — 为 Dead 定义 Restart/Confirm 动作+映射(避免死后死锁切断死→立即重来循环),按里程碑分级上下文,非 MVP AC 降级标注;respawn 归属与 scene-management 协调(配 D19)。
15. `design/gdd/input-system.md (Dependencies 245)` — 删除幽灵'UI 系统'硬依赖;暂停/菜单归属改派 scene-management 或显式延后(hud-system 不担此责)。
16. `design/gdd/input-system.md (变量表/旋钮/边界 + AC 段)` — 统一死区下界(变量表 0.1/地板 0.05/默认 0.15 三处不一致);为 hold/double_tap 补检测公式或删悬空旋钮;每条未覆盖 Logic 补 AC;补端到端延迟 AC(注入时钟/输入探针 N 帧 p99);AC2→0.7647±1e-4、AC9→getAxisValue('horizontal')。
17. `design/gdd/input-system.md:81/119/244/281 + player-control.md:83` — consumeBufferedAction 签名/消费者统一:唯一消费者=player-control 动作状态机,带参 consumeBufferedAction(action),删'战斗系统消费缓冲'表述,时间源改可注入单调全局时钟(配 D13)。
18. `design/gdd/input-system.md (76-82/238-246) + hud-system.md` — 补 getActiveDevice()(品牌+手动覆盖+字形回退)、INPUT_DEVICE_CHANGED、切换触发/断连大声反馈规则、绑定外置为配置 getBinding(action,device);列 HUD 为下游;撤销'所有设计问题已解决'(配 D31)。
19. `design/gdd/hud-system.md (AC-25/rule7/§6 三处)` — 删除/延后三处'改键即时重渲染'运行时重绑定子句(input 明确不支持运行时重绑,延至未来 UI 系统)。
20. `design/gdd/scene-management.md (§7 通知表)` — 删幻影调用 CombatSystem.clearActiveHitboxes()/UIManager.clearOverlays();改记订阅 combat PLAYER_DIED/胜利事件触发转场;UI 通知改指 HUD 生命周期;保留 unloadWeapon()/PlayerController.suspend·resume()/CameraController.init()。
21. `design/gdd/scene-management.md (§7 生命周期)` — 将 HUD 补入 suspend/resume/shutdown 通知集(暂停冻结 HUD、危急脉冲按场景 delta、shutdown 驱动 HUD off() 防重复订阅)。
22. `design/gdd/scene-management.md (395/378/411) vs input-system.md:246` — resetInputState() 硬/软三处矛盾:钉死失败语义(硬=失败阻塞切换 / 软=失败继续)三处统一,为失败路径补 AC(防缓冲/按住输入泄漏过场景边界触发误重试)。
23. `design/gdd/scene-management.md (§3.1; AC-20/AC 482)` — 重写区分 Phaser 资产缓存=保留(给 T_preload=0)与 gameplay 状态=按武器系统重置为起始武器;据 D19 改写 AC-20 及 §7 相关 AC。
24. `design/gdd/scene-management.md (Formula 4.3; 注册表 36-44)` — 特判 A_total==0⟹ready=true(或 ready() 仅用于 A_total>0 场景、其余走即时切换旁路),修正变量表下界与注册表(title/menu/pause/death/victory/settings=0)一致,避免 0/0=NaN 卡死死亡画面。
25. `design/gdd/scene-management.md (isTransitioning 锁 342/346/504)` — 显式画出切换锁状态机:set/clear 时机(start()/旧 shutdown() 后/新 create() 后/首帧渲染后 择一)+ 竞争 switchTo() 排队/丢弃策略。
26. `design/gdd/scene-management.md (Edge 8 382/384; 384 幽灵血量)` — 声明 combat 拥有同帧胜负仲裁、发布唯一权威事件,scene 消费单一结果、删冗余再仲裁;删'血量归零'措辞改事件驱动判定(是否发 PLAYER_DIED/胜利事件)(配 D7/D9)。
27. `design/gdd/scene-management.md (AC 时间断言 472/512-518; 并发边界无 AC)` — 拆确定性单测(命中保暖分支/loader.load 未被调用⇒T_preload=0/硬切无 fade/生命周期调用顺序)+ 独立性能测试(基准环境+N 次 p95);为每条并发边界(预加载失败/死亡×暂停/胜利中死亡)注入事件断言被选中/被忽略场景。
28. `design/gdd/scene-management.md (Formula 4.2; 状态机 129)` — 帧分片预加载改写为事件驱动粗粒度模型(空闲场景整资源预加载、接受单图集一次性卡顿)或把流式/Worker 上传升级为 ADR;补 FAILED(→回退上一稳定场景)/INTERRUPTED 转移;按真实帧率验证'无加载条'(配 D29)。
29. `design/gdd/scene-management.md (Formula 4.1/4.2/4.3/4.4; Tuning)` — 4.3 关键资源为唯一硬门+非关键懒加载/绝对计数容错;4.4 改静态字节记账或去掉运行时强制;4.2 T_budget 由 Frame-Clock 决定;统一 <1000 vs ≤1000 边界、α 范围(0.15-0.30)、T_create 上限;level 系统依赖降级软/前向。
30. `design/gdd/camera-system.md (Formula 4 60/203/320)` — 补分支 level_size≤视野→camera=level_size/2 固定居中,否则才 clamp;viewport_half 参数化为 viewport_size/(2×zoom) 避免 zoom 0.8-1.5 误钳。
31. `design/gdd/camera-system.md (Formula 2×1; AC 310)` — 补死区 shift 与 lerp 的组合主公式(或若采 Phaser setDeadzone 则声明组合由 Phaser 拥有),AC 改为稳态追回而非单帧瞬移(配 D27)。
32. `design/gdd/camera-system.md (Rule5/Formula 3; 接口 241/177/279/223)` — 定封装/自研震动路径;补 duration≤0 守卫;令 ±8px 与公式峰值二选一收敛并示例展示 t_r=dur 峰值;统一参数序、钉死 duration 来源。
33. `design/gdd/camera-system.md (Rule7 死亡镜头 84/91-96/241; Tuning 250-260)` — 补订阅 PLAYER_DIED/playDeathBeat() 触发桩、DeathHold/Frozen 状态、停留结束回调通知场景管理;时长入调参表;ms→帧对齐 hitstop_kill=5(配 D3/D28,权威交 Frame-Clock ADR)。
34. `design/gdd/camera-system.md (Dependencies 228/234/238)` — MVP bounds 唯一由已存在的场景管理提供;关卡系统引用降级 VS 后置;修正'零依赖 Foundation'与'硬依赖关卡系统'方向矛盾。
35. `design/gdd/camera-system.md (Tuning 250-260; lerp 守卫 213-215; camera_shift 范围)` — 硬编码时长/阈值补入 Tuning Knobs;lerp 守卫钳到 [0.01,1.0](含负值);camera_shift 范围改为受视野钳制真实上限(横≤~400/纵≤~225);统一变量表与旋钮范围。
36. `design/gdd/camera-system.md (AC 336; 状态机 95/106)` — 走位足迹 AC 改相机可测('目标停留死区→滚动=0')或移交战斗/关卡验收;Shaking 改建为并发偏移分量、从状态表移除。
37. `docs/architecture/ (新建 Camera ADR)` — 新建 Camera ADR 裁定 Phaser 封装 vs 自研、帧率无关性(对接 Frame-Clock ADR),作为死区×lerp 组合与震动实现前置(coding-standards 强制每系统有 ADR;现目录仅 tr-registry.yaml)。
38. `design/gdd/combat-system.md:135 (Formula 1) + design/registry/entities.yaml:222/226` — 最致命:方位向量写反。改 hit_angle=angle_between(target_facing, target_to_attacker),target_to_attacker=normalize(attacker_pos-target_pos);表头/示例已正确无需改;同步 entities.yaml:222/226;核对 AC:380。
39. `design/gdd/combat-system.md:154-158 (Formula 2)` — acos 前 clamp dot 到 [-1,1] 防 NaN 静默穿防杀;规定单位=度、方法、epsilon;边界归属固定(60°归 frontal 可防御、120°归 flank);>120°/≤60° 绑定 backstab_angle/frontal_angle 常量,禁硬编码。
40. `design/gdd/combat-system.md:135/153` — 规定退化输入:d=0(攻击者/目标重合)裁决与零朝向默认值(沿用上次非零朝向,否则取一确定世界方向),防 acos 无定义。
41. `design/gdd/combat-system.md:368+ (AC)` — 补 α∈{59.99/60/60.01/119.99/120/120.01} 边界 AC;'无 1 帧/1 像素误判'改结构化死亡复盘玩测 AC(死后被问死因 N% 正确指认)+ hit-stop 帧梯度(kill5/parry8/block3/whiff0)回归 AC。
42. `design/gdd/combat-system.md:86-87 + player-control.md:117` — consumeDurability() 唯一调用方=combat(裁决层统一调用),删 player-control 自行扣减,恢复格挡扣 20/命中扣 10 的平衡校算(现被双重扣为 40/20)。
43. `design/gdd/combat-system.md:129 + player-control.md:122` — PLAYER_DIED 唯一发布者=combat(生死结算层),删 player-control 侧发布,更新两档双向一致性节(去重 G2/G3/G4)。
44. `design/gdd/combat-system.md:129 (ENTITY_KILLED 载荷)` — 补发 ENEMY_KILLED(或 ENTITY_KILLED 带 isEnemy 供 HUD KillStill 判定);载荷补带符号角/叉积符号(区分左右体侧血迸)+ attacker/target/result/direction/weaponWeight + KILL_FREEZE_ENTER/EXIT 事件(去重 G2/G4)。
45. `design/gdd/combat-system.md:255/438` — 更新陈旧交叉引用'敌人 AI 尚未设计'为已闭环(enemy-ai:231 盾卫/精英 canDefend、普通敌人无),删已决 Open Question;补玩家侧含义——精英弹反玩家→玩家吃 parry_counter_stun(去重 G2/G4)。
46. `design/gdd/combat-system.md:338 (Tuning)` — 正式登记 block_hitstop=3 与 hitstop_kill/hitstop_parry 并列(entities.yaml:313 已具名),顿帧梯度统一帧@60fps 规范单位(去重 G2/G3)。
47. `design/gdd/combat-system.md:6 (Implements Pillar)` — '环境即武器'降级为'为环境机关提供致死裁决入口',机关致死路径显式标为待非 MVP 机关系统落地的 stub。
48. `design/gdd/combat-system.md AC7/AC14/AC15 (368+) 及 :309` — 下游效果改 combat 可观测事件断言(PARRY_SUCCESS 载 stun 帧、ENTITY_KILLED 先于 WEAPON_BROKEN 顺序、'一次攻击=一活跃窗口=一裁决=一耐久结算');:309 死亡序列打包同步拆包。
49. `design/gdd/weapon-system.md:264 + animation-system.md:138` — 命名冲突统一权威名 getCurrentWeapon()(替换 animation getEquippedWeapon());清单补 combat 依赖的 canBlock 访问器、空手态查询、animation 需的 getDurabilityTier()(去重 G2/G4)。
50. `design/gdd/weapon-system.md:163-164 (Formula 1 示例)` — 双刀 wear 冲突统一为 wear=1.2→耐久-20×1.2=24/次、约格挡 2-3 次(60/24≈2.5),与全档表/AC/Tuning 一致。
51. `design/gdd/weapon-system.md:141 (Formula 1) + entities.yaml:182` — durability_new=max(0, durability_current - consumption_cost(source)×weapon_wear_multiplier),GDD 与 registry 两处一致(防 5% 拾取后转负)。
52. `design/gdd/weapon-system.md:196 (Formula 3) + edge 240/242` — 保证 durabilityMax≥1(clamp base≥1、tier≥0.1)、缺字段给>0 默认、空手态抑制 Formula 3 不计百分比,防除零。
53. `design/gdd/weapon-system.md (Tuning 273+ vs 变量表 148/175/202 vs edge 240 vs registry)` — 每参数定唯一权威范围并全档一致:base=100 固定、tier 0.6-1.5、wear 0.8-1.2、Dmax 60-150;Tuning 的 60-200/0.5-2.0 收敛或明确标注为安全钳制上下界并与变量表对齐。
54. `design/gdd/weapon-system.md:169 (Formula 2)` — durabilityMax=round(base×tier) 保持 int,防百分比永不达 100%。
55. `design/gdd/weapon-system.md:149/157 (source 枚举/消耗表)` — 明写弹反走独立零消耗路径不进公式(消耗表移除'弹反 0'行或注明为非公式路径);弹反门控条件属设计(见 D21)。
56. `design/gdd/weapon-system.md (Formula 3 207/payload 130-258/WeaponData 44-55)` — severity 契约从注册表传播:DURABILITY_CHANGED 载荷补 severity、加 getCurrentDurability() 返回 severity、WEAPON_PICKED_UP{current,max,severity}、WeaponData.icon + weaponId→icon 映射;删'≤30% HUD 变黄'把 tiering 塞 HUD 侧;重冻结契约(去重 G2/G4,配 D18)。
57. `design/gdd/weapon-system.md:443 (AC)` — 拆 Logic AC(耐久=8% 时 DURABILITY_CHANGED current=8/max、severity=critical)+ ADVISORY 手动音频证据,勿把音频断言塞 AC。
58. `design/gdd/weapon-system.md:453 (AC)` — '无卡顿/1 帧内'改可测预算:装备操作 ≤X ms、装备期间无单帧 >16.67ms。
59. `design/gdd/weapon-system.md:268-271/246-261 (双向一致性/依赖表)` — 补 combat/HUD/animation 三消费者与漂移标注;补 VFX(#13)+音频(#14)软依赖并标 VS-tier(多通道刀鸣/化墨断裂 VS 才到位、MVP 仅 HUD 耐久条)。
60. `design/gdd/weapon-system.md:208/377/441-443 (红色耐久提示)` — '耐久条变红/红色'改非色彩承载的 ink-touch 模型(colorblind-safe),使 HUD 不继承被拒的'红条'契约。
61. `design/gdd/weapon-system.md:54 (weight/canParry)` — 明写 weight 机制效果(影响 startup/移速)或显式标纯表现字段;canParry 若不用则删、若作弹反门控则补规则逐武器赋值(配 D21)。
62. `design/gdd/animation-system.md (Interactions 132)` — 改轮询 durability_current/max→severity 枚举(误用 durability_tier=耐久上限倍率而非磨损比);此修正独立于 30/10 vs 66/33 阈值裁决。
63. `design/gdd/animation-system.md (死亡序列事件)` — 补具名 KILL_FREEZE_EXIT 事件(f5),AC-HD-3 的 shake 触发绑定到它(现仅定义 KILL_FREEZE_ENTER f0)。
64. `design/gdd/animation-system.md (Rule7 步骤② + combat-system.md:309)` — 拆包:音乐硬切+刀鸣绑 f0(KILL_FREEZE_ENTER),shake 绑 f5(KILL_FREEZE_EXIT);回改 combat:309 同步,防'刀落即静默'晚 5 帧毁签名同时性。
65. `design/gdd/animation-system.md (F4 219/Q5 527/AC-HD-1 486)` — 引用注册常量 block_hitstop=3,删'待命名+注册'表述与 AC-HD-1 的'2-3'歧义。
66. `design/gdd/animation-system.md (AC-WD-2 290)` — 动画在断裂帧本地经 getAttachPoint(weaponTip/weaponBase) 派生 shatter 锚点,无需武器改 WEAPON_BROKEN 载荷;AC-WD-2 澄清锚点来源为本地派生。
67. `design/gdd/animation-system.md (AC-HD-10 493)` — 死亡时间线每步定确定帧数@60fps(化墨归白/去饱和/静默)使对称判定可自动化;与 D28 co-resolve(若定无 shake 则放宽 shake 项,其余节拍仍须确定时长)。
68. `design/gdd/animation-system.md (F4 222 vs Dependencies 139)` — 改 F4 为'combat 调 requestHitStop()、动画仅纯消费者响应冻结'与依赖表一致(违反动画 Rule 1 的自调 HitStopService.freeze());作用域/单位随 Frame-Clock ADR 定(配 D2)。
69. `design/registry/entities.yaml:211 (dodge_iframe_check) + player-control.md Formula 4` — 无敌帧包含式上界差一:改严格不等号 dodge_startup<=f<dodge_startup+iframe_duration 得 [3,12]=10 帧;同步 Formula 4/entities.yaml:211/AC,补 f=2/3(进)与 f=12/13/14(出)边界 AC。
70. `design/gdd/player-control.md AC10 (~354)` — 按 150ms(~9 帧)缓冲现实重写:冷却(20 帧)期内闪避输入 ~9 帧后过期、不会存活到冷却结束执行(若确要冷却期缓冲是新增设计,见议程)。
71. `design/gdd/player-control.md:212 (移动边界)` — base_move_speed≤0 钳制的硬编码 50 移入 assets/data 配置旋钮 min_move_speed_clamp,Edge Case 引用旋钮。
72. `design/gdd/player-control.md 性能 AC:388` — 拆 (i) 输入→状态转换 ≤1 帧(对齐 input 1 帧预算)+ (ii) 最大实体数下连续 ≥600 帧每帧不超帧预算份额;删'同帧响应'(与 attack_startup=4/dodge_startup=3/150ms 缓冲矛盾)。
73. `design/gdd/player-control.md Dependencies:244` — 删陈旧'战斗系统尚未设计'注记、刷新双向一致性、回填 combat 追加的 is_invincible/is_parrying/is_blocking、补 enemy-ai 入依赖表。
74. `design/gdd/player-control.md Formula 1/Visual 309/Open Q 396` — 把 accel_frames 作数据驱动旋钮纳入 Formulas/Tuning(现瞬时启停 vs 要求 2-3 帧缓动'笔转'冲突),钉稳态 AC(斜坡后 200±1)。
75. `design/gdd/player-control.md 冻结接口:235` — 可加性扩展(不改冻结的 3 签名):新增 is_invincible/is_parrying/is_blocking 谓词 + getActionStateView(){state,action,phase,framesInPhase,phaseFrameCount,facing,invincible} 原子快照(配 ADR3)。
76. `design/gdd/player-control.md 弹反事件 + combat-system.md` — 删 player-control 自发 Blocking→Parrying 转换与 PLAYER_PARRIED 发布(它无法自知挡下攻击);弹反权威收敛 combat PARRY_SUCCESS,player-control 订阅后进 Parrying/应用 0 vs 2× 耐久。
77. `design/gdd/player-control.md 状态机:92-100/194` — 补全同帧优先级链(含 Block/Parry/Pickup)、Attacking→Attacking 缓冲连段转换、Pickup 状态及其可触发性、WEAPON_BROKEN 强制退出/禁用攻击转换(Blocking→Attacking 直接反击属设计 D21)。
78. `design/gdd/player-control.md Acceptance Criteria` — 补重斩(heavy_startup=14)/闪避方向/缓冲消费(规则 7)/完整优先级链/背向出刀先转向 AC,并补无敌帧进出 f=2/3 与 12/13/14、弹反末位 f=6 vs 首个普通格挡 f=7 边界值 AC。
79. `design/gdd/enemy-ai.md (Formula 4 ~167 vs Tuning 239)` — telegraph 范围改 8–40 匹配注册表(entities.yaml:287 权威)。
80. `design/gdd/enemy-ai.md (散文 171 + Edge 195)` — 定义命名常量 telegraph_min_frames 由可测不变式(dodge_startup3+iframe10 或 parry_window6+缓冲)派生,替换含糊'200ms'与'最小可闪帧数'(精英豁免属 D5)。
81. `design/gdd/enemy-ai.md (外部接口 223-225)` — 补外向接口 getActionStateView() 原子快照 + 帧计数冻结契约 + combat-facing accessors(facing/isInActiveFrames/phase/attacker identity),解阻 combat 与 animation 史诗。
82. `design/gdd/enemy-ai.md (Dependencies ~213)` — enemy-ai 自定义配置 schema(type/weapon/canDefend/per-attack telegraph_frames/patrol/attack_cooldown/move_speed),仅实例放置数据交 level 系统(coding-standards 禁硬编码平衡)。
83. `design/gdd/enemy-ai.md (Tuning 237-247, perf AC 347)` — 补 perception_tick 旋钮默认值+安全范围,声明每逻辑帧决策/LoS 按 perception_tick 摊销,perf AC 加 p95 统计判据(对齐 animation AC-PF-1)。
84. `design/gdd/enemy-ai.md (ENEMY_ATTACK_TELEGRAPH 载荷 118/265/271)` — 定义唯一权威载荷 schema(attacker pos·weapon·telegraph_frames·屏外标志)并三处逐字一致。
85. `design/gdd/hud-system.md (依赖表 + AC-29)` — HUD 订阅的'ENEMY_KILLED'不存在:改订 ENTITY_KILLED(按 target 过滤不在玩家死时触发),KillStill'屏息'冻结改订 animation KILL_FREEZE_ENTER(真实冻结信号)。
