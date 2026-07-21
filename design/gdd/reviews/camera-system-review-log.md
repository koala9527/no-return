# 设计评审日志 — 相机系统 (`camera-system.md`)

## Review — 2026-07-20 — Verdict: **NEEDS REVISION**

- **Scope signal:** L
- **Specialists:** systems-designer, gameplay-programmer
- **Blocking:** 7 | **Recommended:** 12
- **Method:** 独立对抗性评审(`/design-review` full 模式,workflow 编排——每位专家独立 subagent context)+ creative-director 综合裁决
- **Prior verdict resolved:** First independent design-review(此前仅 CD-GDD-ALIGN 支柱评审)

### Completeness
8/8 —— 8 节全齐:Overview、Player Fantasy、Detailed Design(其"核心规则"子节即 Detailed Rules)、Formulas、Edge Cases、Dependencies、Tuning Knobs、Acceptance Criteria;另含 Visual/Audio、UI、Open Questions 三节增补。无缺失节。节内质量瑕疵(不计入缺节但需修):①部分 AC 不可独立测试——"走位足迹落在 480×270 死区内"(line 336)依赖敌人 AI/玩家移速/竞技场,非相机可测;②时长类可调值(震动 120/100/80ms、hitstop 80–120ms、停留 ~400ms、传送吸附阈值)散在正文而未进 Tuning Knobs 表(line 250-260)。

### Blocking(须在实现前解决)
1. [两专家一致·最高置信] 公式4「边界钳制」在小关卡(level_size<视野)反转钳制,自相矛盾于自己的 Rule4/Edge Case/AC。已核实:clamp(C,640,1000-640)=clamp(C,640,360),下界>上界,标准实现返回 360;但 Rule4(line60)/Edge Case(line203)/AC(line320)三处均要求居中于 500。照公式写的单元测试将断言错值,AC 必然失败,且露出关卡外空白。修:公式4补显式分支——level_size≤视野→camera=level_size/2(固定居中禁平移),否则才 clamp;并把 viewport_half 参数化为 viewport_size/(2×zoom),避免原型 zoom 0.8–1.5 误钳。

2. [SD阻塞/GP建议—见分歧] 死区(公式2)×lerp(公式1)组合未定义,且 AC 自相矛盾。已核实:公式2 仅产出 shift 标量,无任何公式说明它如何与 lerp 合成下一帧相机位;AC(line310)'shift=60→平移60px'与 lerp=0.1(当帧仅移6px,line130/304)直接冲突,该 AC 不可通过。修:补一条组合主公式(或若采用 Phaser 内置 setDeadzone,则声明组合由 Phaser 拥有),并把 AC 改为断言稳态追回而非单帧瞬移。此项解法部分依赖 Camera ADR 的'封装 vs 自研'裁决。

3. [GP-B1+SD-B2/rec1/rec3 合并] 震动规格内部不一致(cluster)。四个已核实侧面:(a)Rule5'用 camera.shake()'(Phaser 内置)vs 公式3 自研线性衰减——实现路径未定(Phaser 内置衰减曲线需对照官方参考核实,但两路径在内部一致性上已分叉);(b)公式3 除以 duration 无守卫,duration≤0→NaN→整屏渲染崩坏,Edge Cases 只处理了未知 tier(line223)未处理 duration≤0;(c)峰值幅度矛盾——默认强档起始帧 0.012×1280=±15.36px、调参上限 ±25.6px,均超 Visual Req 声明的'±8px 内'(line279),而 worked example 刻意取 0.5 比值得 ±7.68px(line177)掩盖峰值;(d)接口 shake(tier,duration)(line241)与 Rule5 camera.shake(duration,intensity) 参数序不一致,且各档固定时长与可传 duration 谁为准未定。修:定封装/自研、补 duration≤0 守卫、令 ±8px 与公式峰值二选一收敛并在示例展示 t_r=dur 峰值、钉死 duration 来源。

4. [GP-B1核心+SD-rec4;含分歧D2] 需一份 Camera ADR,且 docs/architecture/ 无任何 ADR。已核实:该目录仅有 tr-registry.yaml;coding-standards 明文'Every system must have a corresponding ADR in docs/architecture/';GDD line23 本身已声明技术实现延至 ADR 阶段。ADR 须裁定:(i)Phaser 封装 vs 自实现(决定上条 cluster 与死区组合的实现及 headless 可测性);(ii)帧率无关性——lerp 无 delta,PC 浏览器 120/144Hz 下相机跟随/死区追回速度随刷新率漂移,直接影响'无预警死亡公平性'支柱的相机安全边距一致性,需 delta 校正 k'=1-(1-k)^(dt·60) 或锁固定时间步。【剔除夸大】gameplay-programmer 称此'违反 coding-standards 明令的 delta-time 硬标准'不成立:该文档确定性条款只约束自动化测试,technical-preferences Forbidden Patterns 也未列帧率相关——这是质量/公平性论据,非合规论据;且 systems-designer 将其列为 recommended(严重度分歧)。

5. [GP-B4+SD-rec8;须对齐跨评审] Rule7 死亡镜头在本 GDD 内未接线(intra-doc 不完整)。已核实:相机入站接口(line241:follow/init/shake/setCombatMode)无任何死亡节拍触发点(不订阅 PLAYER_DIED、无 playDeathBeat())也无'停留结束'回调通知场景管理;状态机(line91-96)无 DeathHold/Frozen 状态;时长 80–120ms/400ms 未进调参表;单位用 ms 而注册表权威 hitstop_kill=5 帧(entities.yaml line291-298)。裁决:Rule7 的跨系统权威(frame-clock、hitstop 归属、栈优先级 Death>KillStill)→ 正确延至 2026-07-18 跨评审已指派的 Frame-Clock & Hit-Stop Authority ADR(非 GDD 阻塞);Rule7 的本文档接线(触发接口桩+DeathHold 状态+时长入调参表+ms→帧对齐注册表)→ 属 GDD 级修订。【剔除夸大】GP'相机越权冻结全局逻辑'过读——line84 更自然读作 hitstop 期间相机同步冻结,归属未派≠越权;'移出 MVP'不作默认项——Rule7 服务'一刀生一刀死'的残酷对称(CD 在 CD-GDD-ALIGN 有意加入)。

6. [GP-B5] 硬编码时长值缺失于 Tuning Knobs,违反数据驱动标准。已核实:三档震动时长(120/100/80ms)、hitstop(80–120ms)、停留(~400ms)、传送吸附阈值均在正文而不在调参表(line250-260);coding-standards'Gameplay values must be data-driven, never hardcoded'+ technical-preferences Forbidden'Hardcoded balance values'支撑。实现者照本 GDD 会把这些魔法数字硬编码。修:补入调参表并给安全范围(低成本)。

7. [SD-B4阻塞/GP非阻塞—见分歧D3] 'Foundation/零依赖'自相矛盾于对不存在'关卡系统'的硬依赖,且 MVP bounds 提供者二义。已核实:Dependencies 上游=零依赖 Foundation(line228),但下游表列关卡系统为'硬依赖'提供 bounds(line238),而关卡系统是 systems-index #15、VS 层、Not Started(无 GDD);同时 line234 又让场景管理系统注入 init(bounds)——两个来源。两专家均认矛盾真实须修,分歧仅在是否阻塞。修:把 MVP bounds 提供者唯一指派给已存在的场景管理系统,关卡系统引用降级为 VS 后置注记,并修正'零依赖'与'硬依赖关卡系统'的方向/措辞矛盾。

### Recommended
1. [SD-rec7+GP-rec2/rec6] 状态机建模:Shaking 既列为与 Following/Combat-Stable 平级的 FSM 状态(lerp'保持当前',line95)又被描述为'不改变底层状态的瞬态叠加层'(line106)——应改建为并发偏移分量、从状态表移除。并补高频歧义:斩杀清最后一敌时强震动+战斗退出同时发生,'震动结束恢复原状态'恢复到 Combat-Stable 还是 Following?与 combat_mode_cooldown(500ms)如何叠加?再定义跨帧震动打断语义(弱震动经 Phaser 重启覆盖进行中的强震动会截断斩杀冲击)。

2. [我·CD 提升为支柱级—GP-rec10+SD-rec5/rec6] 无 look-ahead + 边角边界钳制,可能把致命敌人挡在屏外。跟随只锁玩家+死区+边角钳制,一击必杀+无锁定下,贴墙的敌人会完全出屏——GDD 自己的公平性 Open Question(line364)承认此风险却未给任何相机机制。这是本评审中最可能在玩测中击穿'一击必杀'支柱的设计缺口。须在公平性玩测前定案:要么加可调方向 look-ahead 旋钮,要么明确'不做 look-ahead,公平性交给敌人出生/预警规则(AI 侧)'。并用 player-control 真实移速量化 deadzone_half + 稳态滞后(v/k) ≤ 安全反应边距;Rule6'约80px偏移滞后'(line77)为悬空数字(忽略了死区 240px 基线)。

3. [GP-rec5] 传送/重生吸附无阈值、无接口。Edge Case(line205)说'检测到长距离位移→centerOn'但多远算传送未定义,接口无 snap/recenter 方法。建议提供 snapToTarget()/recenter() 由玩家控制/场景管理在重生时显式调用(比魔法距离检测更干净可测)。

4. [GP-rec7] 边界处震动会露出关卡外空白。震动 ±最多 8px 偏移,相机已钳在边界时会把视野推出关卡边缘闪出空白——正是边界要防的,水墨风+贴墙斩杀尤其突兀。修:震动在边界内钳制或边界处内缩最大震幅。

5. [SD-rec9a/c] 精度/守卫缺口:①lerp 守卫只处理=0 与>1(line213-215),未覆盖负值,lerp<0 会使相机发散,应统一钳到[0.01,1.0];②roundPixels=true 须只取整渲染、不作用于内部亚像素滚动累加值,否则 lerp=0.04 下 (target-camera)<12.5px 时每帧位移<0.5px 被舍入为0,产生约12px 死带/阶梯抖动。

6. [GP-rec8] 跟随目标坐标歧义:Rule1(line41)说跟'物理中心',但 Phaser startFollow 跟的是 GameObject 显示 x/y,当 origin/offset 不同二者会偏。须指明用哪个坐标并与玩家控制系统对齐契约。

7. [GP-rec9·QA] AC'走位足迹落在 480×270 死区内'(line336)非相机可测项——取决于敌人 AI 仇恨范围、玩家速度、竞技场尺寸。应移到战斗/关卡验收,或改写为相机可测('GIVEN 目标停留死区内 THEN 滚动=0')。

8. [GP-rec11] 相机生命周期(每场景 vs 持久)未明,'Resetting'状态含义模糊(line96 列持久状态,line234 又说随场景销毁)。须澄清以决定 shutdown 时是否需 kill 补间/off() 监听(VERSION.md 已警示此拆卸陷阱)及震动/状态是否泄漏到新场景。

9. [GP-rec12·条件可升级] Scale 模式未指明而所有公式硬设 1280×720 视野。若 Scale.RESIZE(相机尺寸=浏览器窗口),死区/震动/边界数学全须改成比例式——届时升级为阻塞。请确认并记录 Phaser Scale 模式(属场景管理/显示配置契约)。

10. [GP-rec4] combat_mode_cooldown(500ms)去抖语义未定义:前沿/后沿/最小驻留?切换中途 lerp 是否重置?须精确定义并落位到状态机。

11. [SD-rec3] 变量表范围与调参旋钮不一致:公式1 lerp 标 0.04–0.1 但旋钮 explore 0.05–0.2/combat 0.02–0.08;公式3 intensity 标 0.005–0.012 但旋钮 0.003–0.02;公式2 camera_shift 标'0–∞'实际受视野钳制(横≤~400/纵≤~225)。统一范围并修正不实的'∞'。

12. [SD-rec10+GP notes] '斩杀震动+音乐戛然而止+刀光'同帧同步契约无归属者。建议由 combat-system 发单一事件、相机/音频/VFX 共同订阅以保证同帧,而非各自计时。另:'medium'震动档在 MVP 无任何调用者(机关系统 VS 层),可标注 MVP 边界暂缓。

### Specialist Disagreements
四处须由你裁定的分歧(不静默选边):

D1 死区×lerp 组合严重度:systems-designer=阻塞('规格不可确定实现');gameplay-programmer=建议。我的判断:阻塞级——因它产出一条自相矛盾、不可通过的 AC(断言 60px 瞬移,任何 lerp 模型都不满足);但若采用 Phaser 内置 setDeadzone,组合由 Phaser 定义,该项可'顺带'解决(修法退化为把 AC 改成稳态断言)。

D2 帧率/delta lerp 的严重度+依据:gameplay-programmer=阻塞,且援引 coding-standards 为'硬标准违规';systems-designer=建议。我的判断:关切真实且与'无预警死亡公平性'支柱相关,但 GP 的合规援引不成立——coding-standards 的确定性条款只约束自动化测试,technical-preferences 也未列帧率相关。故我按其对支柱的实际影响并入必需的 Camera ADR 作为质量决策,而非合规违规;并明示这是专家间严重度分歧。

D3 bounds/关卡系统依赖严重度:systems-designer=阻塞(接口定稿级);gameplay-programmer=非阻塞(默认 1280×720 兜底不崩+场景管理可注入)。我的判断:矛盾真实、须修(GDD 修订级),但非崩溃阻塞——MVP bounds 唯一指派给已存在的场景管理系统即可。两者其实都对,只是判据不同(契约定稿 vs 崩溃/实现)。

D4 per-system 专家 vs 记录在案的 2026-07-18 跨评审(death-beat/frame-clock):跨评审把 units-mismatch 与 death-beat 跨系统权威定位为'带入架构、不硬阻塞',并自标其一致性/场景两趟因 429/超时不完整。按我的评审方法,其'no blocking'在文档内矛盾维度上不具权威性;per-system 专家发现的正是跨 GDD 评审结构上抓不到的 intra-doc 接线缺口。我的裁决:无真冲突——跨系统权威交 Frame-Clock ADR(跨评审对),本文档接线属 GDD 修订(专家对)。

D5 我 vs 两位专家(死亡镜头修法范围):两位都把'把 Rule7 移出 MVP'列为选项;我拒绝将其作为默认——Rule7 服务'一刀生一刀死'支柱的残酷对称(CD 在 CD-GDD-ALIGN 中有意加入)。修接线,不砍意图。

置信度限制:B3(a)/B4 中'Phaser 内置 camera.shake 为恒定强度、与公式3 线性衰减不符'一说,由 gameplay-programmer 自行 hedge('本项目无 camera 参考快照,请对照 Phaser 官方核实'),我在项目文档内无法证实其内部衰减曲线。但 B3 cluster 的阻塞性不依赖该未证实项——其另有 ≥3 个已独立核实的文档内缺陷(÷0 守卫、±8 vs ±15.36、参数序),故裁决稳固;该 Phaser 内部行为应在 Camera ADR 阶段落地核实。

### Senior Verdict — creative-director
支柱对齐与玩家幻想为标杆级——死区服务'无锁定'(看清逼近威胁)、固定缩放服务'一击必杀'的距离判断可靠、死亡镜头服务'一刀生一刀死'的残酷对称,创作方向无需重做,故非 MAJOR REVISION。但存在 7 项已逐条对源核实的规格层缺陷会误导实现与测试:公式4 小关卡反转钳制自相矛盾于其 AC、死区×lerp 组合未定义致 AC 不可通过、震动规格内部不一致(封装vs自研/除零/±8 vs ±15.36 峰值/参数序)、Camera ADR 缺口(含帧率无关性)、Rule7 死亡镜头本文档未接线、时长值未进调参表违反数据驱动、'零依赖 Foundation vs 硬依赖不存在关卡系统'的矛盾——均可在规格层修复而不改设计意图,故 NEEDS REVISION。最关键的单点设计风险是无 look-ahead+边角钳制可能把致命敌人挡在屏外,直接威胁'一击必杀'公平性,须在公平性玩测前定案相机是否提供 look-ahead 或明确将公平性交给 AI 出生/预警规则。scopeSignal=L:4 公式、5 依赖、触及场景管理/玩家控制/战斗多系统,且需新增一份 Camera ADR 并对接跨系统 Frame-Clock ADR。
