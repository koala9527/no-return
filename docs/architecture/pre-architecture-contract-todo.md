# 架构前置契约待办 — 源自 10 份 MVP GDD 独立评审(2026-07-20)

## 来源与结论

`/design-review` full 模式对 10 个 MVP GDD 的**独立对抗性评审**(每位专家独立 subagent context + creative-director 综合)。

- **净结果:10 NEEDS REVISION / 0 需重构(敌人AI 补跑后从 CD-only APPROVED 翻转)。**
- 10 份裁决**一致**判「设计骨架稳固、契约/规格层定向修订、**非重新设计**」。
- 关键洞察:**大量阻塞是跨系统契约,而非单个 GDD 的设计错误**——正确归宿是架构阶段。本清单是 `/create-architecture` 的输入。

逐系统详情见 `design/gdd/reviews/<system>-review-log.md`。

---

## A. 必须先立的 ADR(按优先级)

### A1. Frame-Clock & Hit-Stop Authority ADR 【最高优先 · 6 系统独立指向】
指向系统:场景管理、战斗、玩家控制、动画、敌人AI、相机。须裁定:
- **固定步长模拟 tick vs 变长 delta** —— PC 浏览器普遍 120/144Hz,若按裸 tick,6 帧弹反窗在 144Hz 只剩 ~42ms(意图 100ms 的一半),直接击穿「一击必杀」公平。
- **统一时间单位** —— 规范为帧@60fps,仅在相机/输入边界转 ms(现 combat/animation 用帧、camera/input 用 ms)。
- **顿帧(hit-stop)冻结权威** —— 谁调用 freeze、冻结谁的帧计数器(iframe / cooldown / telegraph 是否在顿帧中计数)。
- **逐实体「冻结我 N 帧」契约** —— player-control / enemy-ai 现仅场景级 suspend/resume,缺逐实体微冻结。
- 补 **KILL_FREEZE_EXIT / f5 冻结释放**具名事件(现只有 KILL_FREEZE_ENTER@f0)。

### A2. 事件总线归属 ADR
- **PLAYER_DIED 唯一权威发布者** —— combat 与 player-control 双发布,HUD/动画被触发两次。建议归 combat(生死结算层)。
- **ENEMY_KILLED / ENTITY_KILLED 命名统一** —— HUD KillStill 需具名事件 + 按 target 过滤(玩家死亡时该事件亦可能 fire)。
- **KILL_FREEZE_ENTER / KILL_FREEZE_EXIT** —— 斩杀节拍唯一时间源,animation 拥有,HUD/camera 订阅。
- **同帧胜负仲裁唯一权威** —— combat `resolve_frame`(胜利优先),场景管理消费单一事件而非再仲裁。

### A3. severity 契约传播(`/propagate-design-change` · systems-index 待办#3,至今 PENDING)
- weapon-system **正文**落地 `DURABILITY_CHANGED{current,max,severity}` + `WEAPON_PICKED_UP{current,max,severity}`。
- `getCurrentDurability()` 快照含 severity(供 HUD Boot 水合)。
- weaponId→图标映射;`getCurrentWeapon()`(combat 依赖)vs `getEquippedWeapon()`(animation)**命名统一**。
- 拾取 5% 战利品不得在 HUD 显示为「满」(HUD:「会害死玩家的谎言」)。

### A4. 目标状态只读接口(player-control + enemy-ai 对称提供)
- `getActionStateView(){state,action,phase,framesInPhase,phaseFrameCount,facing,invincible}` 原子快照。
- `is_invincible / is_parrying / is_blocking` 可查询谓词(弹反成败由 combat 命中时裁定,非 player-control 自判)。
- combat `resolve_hit` + animation 帧下标 + 背刀/防御裁决全依赖;敌人侧须对等快照。

### A5. 耐久阈值统一
- animation crack `[66/33]` vs registry / HUD / audio severity `[30/10]` **二选一**。
- entities.yaml 已登记 `[30/10]` 为共享阈值 → **animation 是违规方**。
- 决定:animation 采纳 severity 枚举,还是重构「三处齐声·同帧翻转」幻想为「HUD+刀鸣齐声 + 裂纹渐进揭示」。

### A6. 相机 ADR
- Phaser 封装(`setDeadzone`/`shake`) vs 自研 —— 决定死区×lerp 组合公式、headless 可测性。
- 帧率无关性(lerp 无 delta,高刷屏相机漂移)—— 并入 A1。
- **look-ahead 决策** —— 相机是否提供方向 look-ahead,还是明确「公平性交 AI 出生/预警规则」。否则贴墙的致命敌人可能被完全挡出屏(相机评审最尖锐的支柱级风险)。

### A7. 其它已正确 defer 到架构的 ADR
- **预加载/流式模型** —— 场景管理「无加载条」建于 Phaser 无法实现的帧分片上,须改事件驱动、粗粒度模型。
- **拾取目标归属** —— `PICKUP_TARGET_CHANGED` owner + 事件(现三方互指、无发布者);目标须与拾取键同源。
- **输入设备契约** —— `getActiveDevice()` / `INPUT_DEVICE_CHANGED` / 按设备绑定查询(已批准的 MVP HUD 硬依赖)。
- **寻路 ADR、AI 决策频率 ADR** —— 敌人AI 已正确推到架构阶段。
- 全局 InputManager 单例是否触犯「禁止全局 gameplay 状态」→ 建议 ADR 记录为基础设施豁免。

---

## B. GDD 级单点致命 bug(修订各 GDD,非架构,但阻断实现)

| 系统 | Bug | 修正 |
|------|-----|------|
| 战斗 | **Formula 1 方位向量写反**(正面/背刀判反,已污染 entities.yaml `hit_direction_check`) | `target_to_attacker = normalize(attacker_pos - target_pos)` |
| 输入 | 死区公式负半轴算错(移动/瞄准不公平) | `filtered = sign(raw)·(|raw|-dz)/(1-dz)` |
| 武器 | 双刀 wear `1.5` vs `1.2` 四处冲突 | 统一 `1.2`;耐久公式补 `max(0,…)` + 除零守卫 |
| 相机 | 公式4 小关卡钳制反转(下界>上界) | 补分支:`level_size ≤ 视野 → camera = level_size/2` |
| 场景管理 | 公式4.3 死亡画面可能永不就绪(`A_total=0` → NaN) | 特判 `A_total==0 ⟹ ready=true` |
| 全体 | 多份 AC 用墙钟时间断言(违反确定性标准,CI 必 flaky) | 拆为确定性单测 + 独立性能基准 |

---

## C. 建议路径

1. **`/create-architecture`** — 先立 A1(帧钟)+ A2(事件总线),再 A3–A7。
2. **`/propagate-design-change`** — 把 severity + 各接口契约形式化为 ADR + 控制清单。
3. **逐 GDD 修订 B 类单点 bug** — 可与架构并行(多为局部算式/契约修正)。
4. 全部就绪 → 重跑 **`/gate-check systems-design`**。
