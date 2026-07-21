# Control Manifest

> **Engine**: Phaser 3.90.0
> **Last Updated**: 2026-07-21
> **Manifest Version**: 2026-07-21
> **ADRs Covered**: ADR-001, ADR-002, ADR-003, ADR-004, ADR-005, ADR-006（全部 Accepted）
> **Status**: Active — 新 ADR 接受或既有 ADR 修订后,以 `/create-control-manifest update` 重新生成

程序员快速参考,规则提取自全部 Accepted ADR、technical-preferences、engine reference。
每条规则标注来源 ADR;规则背后的「为什么」见对应 ADR。故事文件创建时嵌入 Manifest Version;
`/story-readiness` 用它检测针对陈旧规则写的故事。

---

## Foundation Layer Rules

*适用于:场景管理、事件架构、引擎初始化、输入设备*

### Required Patterns
- **所有 gameplay 时间用固定 60Hz 逻辑步长** — 自持 accumulator(`FIXED_DT_MS=16.6667`,`MAX_ACCUM_MS=250`,≤15 steps/render frame);逻辑用帧、ms 仅在相机/输入/loader 边界 — ADR-001
- **帧计数器可注入(`IFrameClock.step()`)** 作为确定性单测的 test seam — ADR-001
- **高刷屏(120/144Hz)用 `renderAlpha` 做表现插值**,逻辑步数只由累积墙钟决定 — ADR-001
- **combat 是生死结算与生死事件的唯一权威**;其它系统只消费,不发布生死事件 — ADR-002
- **生死结算走三相 `collect → resolve → apply`**;同帧 tie-break 用 `mutual_kill_window`(默认 0 = 严格双死) — ADR-002
- **事件唯一发布者**:`PLAYER_DIED`/`ENTITY_KILLED`/`ENEMY_KILLED`/`VICTORY`=combat;`PICKUP_TARGET_CHANGED`=collision;`DURABILITY_CHANGED`/`WEAPON_*`=weapon — ADR-002
- **场景 `shutdown()` 必须 `off()` 所有监听器**(按存储引用),防跨场景重复订阅 — ADR-002
- **预加载事件驱动、粗粒度**(idle 场景整批 + 接受单帧图集上传 hitch);状态含 `FAILED`/`INTERRUPTED` — ADR-006
- **readiness:`A_total==0 ⟹ ready=true`**(防 0/0=NaN 死亡画面挂起);非预加载场景走 instant-switch bypass,不调 `loader.load` — ADR-006
- **warm-respawn 区分**:Phaser 纹理缓存保留(`T_preload=0`)vs gameplay 武器状态重置(见 ADR-004) — ADR-006
- **输入设备契约**:`getActiveDevice()`/`getBinding()`/`INPUT_DEVICE_CHANGED`;绑定走 `assets/data/input-bindings.json`;字形回退 glyph→`[key]`-text→silhouette — ADR-006

### Forbidden Approaches
- **绝不用变长 render `delta` 驱动 gameplay 逻辑** — 高刷屏下帧窗漂移、非确定 — ADR-001
- **hit-stop 绝不冻结存活 actor 自己的帧计数器**(只冻结受击尸壳 + 世界视觉层) — ADR-001
- **combat 之外绝不发布 `PLAYER_DIED`**(曾被 player-control 双发布) — ADR-002
- **场景管理绝不再仲裁同帧胜负**(消费 combat 的单一 `VICTORY`/`PLAYER_DIED`) — ADR-002
- **绝不硬编码拾取键 `'E'`**(用设备字形回退) — ADR-006
- **MVP 绝不实现运行时重绑定**(defer;删所有「改键即时重渲染」子句) — ADR-006

### Performance Guardrails
- **逻辑步长上限 ≤15 steps/render frame**(`MAX_ACCUM_MS=250` 防螺旋) — ADR-001
- **预加载单批图集上传的一帧 hitch 必须在战斗路径之外** — ADR-006

---

## Core Layer Rules

*适用于:核心战斗循环、玩家控制、物理/碰撞、武器*

### Required Patterns
- **朝向 = 连续单位向量**;`getFacing(): Vector2`(归一化,冻结签名);combat 背刀用连续夹角(`frontal_angle=60°`/`backstab_angle=120°`) — ADR-003
- **`dot` 先 clamp `[-1,1]` 再 `acos`**;零向量默认朝向、`d=0` 按最小实体 id 决胜(防 NaN 穿防) — ADR-003
- **对称只读接口**:player-control + enemy-ai 均实现 `getActionStateView()` 原子快照(`{state,action,phase,framesInPhase,phaseFrameCount,facing,invincible}`)+ `is_invincible/is_parrying/is_blocking` 谓词 — ADR-003
- **输入缓冲每动作独立槽 + FIFO**;`consumeBufferedAction(action)` 唯一消费者 = player-control 动作状态机 — ADR-003
- **闪避可取消 recovery(纯逃生)**:前 3 帧非无敌(`is_invincible=false`),取消即时关闭已生效 hitbox;`dodge_cooldown=20` 帧 — ADR-003
- **弹反 = Block 早帧派生**(单键:早帧弹反/续按格挡);`parry_window=6` 帧 — ADR-003
- **severity 单一上游枚举** `{healthy/worn/critical}`,阈值 30/10,整数确定性边界(`current*100 <= threshold*max`),同帧翻转 — ADR-004
- **`consumeDurability()` 唯一调用方 = combat** — ADR-004
- **攻击方耐久成本**:仅 `KILL_HIT=10×wear`;`WHIFF`/`ATTACK_BLOCKED=0`;防御方 `BLOCK=20×wear`、`PARRY=0` — ADR-004
- **格挡专属生态位** + `Blocking→Attacking`(`block_counter_window=10f`)+ `parry_fail_recovery=18f` — ADR-004
- **retry 重置为起始武器满耐久**(资产缓存保留) — ADR-004
- **武器身份维度 = reach/startup/arc/defense/durability**;双刀 `wear=1.2`、双段独立计费 — ADR-004
- **命中方位公式 `hit_angle = angle_between(target_facing, target_to_attacker)`**,`target_to_attacker = normalize(attacker_pos − target_pos)` — ADR-002/registry

### Forbidden Approaches
- **绝不用 8 向枚举做朝向**(设备级不公平、降背刀精度) — ADR-003
- **输入缓冲绝不用全局单槽覆盖**(会挤掉求生 Dodge) — ADR-003
- **player-control 绝不自判弹反成败**(由 combat 命中时裁定,发 `PARRY_SUCCESS`) — ADR-003
- **animation 绝不持有 `dodge_cancel_latency`/hitbox 结算权**(归 player-control/combat) — ADR-003
- **绝不给空手加保底武器/faucet**(「夺刀或死」;关卡保证 ≥1 可达武器/房间) — ADR-004
- **MVP 绝不实现投掷 / 独立瞄准 `getAimDirection()`**(预留键位) — ADR-004
- **武器绝不自持耐久裂纹阈值**(animation 删 `crack_tier_thresholds=[66/33]`,消费 severity) — ADR-004

### Performance Guardrails
- **碰撞检测 < 0.5ms/帧**(需宽相:空间网格/四叉树,最坏 100 碰撞体入预算) — 评审/registry
- **`getActionStateView()` 每帧原子一致**,不得返回撕裂状态 — ADR-003

---

## Feature Layer Rules

*适用于:敌人 AI、次要机制*

### Required Patterns
- **敌人 AI 逐 tick 优先级(确定性)**:`Dead > Stagger > Backstab-react > Attack > Approach > Search > Reposition`,平手按升序实体 id — ADR-001
- **telegraph 逻辑节流**(每 keyPose 确定性可见);渲染地板 `min_telegraph_render_frames=6` — ADR-001
- **`telegraph_min_frames=8` 机械地板**(全敌);精英显式豁免至 `[8,12]`(learn-by-death) — ADR-001
- **敌人感知含视锥**:`vision_cone_angle` + `close_awareness_radius`(近身全向);背刀盲区 = 视锥外 — ADR-003
- **telegraph 起始帧锁定朝向**,仅预锁相位小容差;`turn_rate_deg_per_s`(可按类型覆盖) — ADR-003
- **敌人确定性防御**:`defend_reaction_frames=12f` + `enemy_parry_window=6f`(盾卫/精英) — ADR-004
- **攻击令牌**:最近合格者获取、`recovery-start` 释放、每遭遇战池、两持有者 windup 错峰、非令牌敌人占不同扇区 — ADR-002

### Forbidden Approaches
- **敌人 windup 活跃帧绝不持续重新瞄准**(否则绕侧后反制失效) — ADR-003
- **telegraph 绝不加随机抖动**(learn-by-death 要求确定性视觉签名) — ADR-001
- **敌人防御绝不用随机 `parry_rate`**(用确定性反应帧) — ADR-004

---

## Presentation Layer Rules

*适用于:相机、HUD、动画/hit-stop 视觉、VFX、音频*

### Required Patterns
- **相机 look-ahead 在逻辑帧算**:`lookahead_distance_px=100`(0–200)、`lookahead_lerp=0.08`;不变式 `deadzone_half + lookahead ≤ 反应边距` — ADR-005
- **相机封装 Phaser** `setDeadzone/startFollow/shake/centerOn`;帧率无关死区盒承载公平边距,`startFollow` render-delta lerp 仅表现追回 — ADR-005
- **玩家死亡凝止、无 shake**(死亡路径绝不调 `shake()`);`death_hold_frames=24`;敌死才 shake — ADR-005
- **hit-stop 帧梯度**:`KILL=5`/`PARRY=8`/`BLOCK=3`/`WHIFF=0`;`KILL_FREEZE_ENTER/EXIT` 事件驱动 — ADR-001
- **DeathHold 优先级 100 > KillStill 50** — ADR-001
- **HUD 耐久消费 severity 枚举**(不自分桶);「三处齐声」同帧翻转于 30/10 — ADR-004
- **HUD 用独立 UI 相机、不震动**;须显式 `worldCam.ignore(hud)` + `uiCam.ignore(world)` — 相机/HUD GDD

### Forbidden Approaches
- **震动 `duration≤0` 必须钳为 ≥1 帧**(防 `/0` NaN 崩屏);峰值钳 ±8px — ADR-005
- **HUD 核心耐久指示绝不仅靠红色**(色盲安全 = 颜色+形状+动画多通道) — art-bible/评审
- **动画 tween/time event 与监听器必须在场景 `shutdown()` kill/off()** — VERSION.md

### Performance Guardrails
- **HUD 更新 ≤0.3ms/帧** — 评审 R6
- **相机每帧 <0.2ms** — 评审

---

## Global Rules (All Layers)

### Naming Conventions
| Element | Convention | Example |
|---------|-----------|---------|
| Classes | PascalCase | `CombatSystem` |
| Variables | camelCase | `weaponDurability` |
| Signals/Events | UPPER_SNAKE_CASE | `WEAPON_BROKEN` |
| Files | kebab-case | `combat-system.ts` |
| Scenes | PascalCase + `Scene` | `BattleScene` |
| Constants | UPPER_SNAKE_CASE | `MAX_WEAPON_DURABILITY` |

### Performance Budgets
| Target | Value |
|--------|-------|
| Framerate | 60 FPS |
| Frame budget | 16.67 ms |
| Draw calls | < 100 / 帧 |
| Memory ceiling | 512 MB(浏览器) |

### Approved Libraries
- Phaser 3.90.0(核心)· TypeScript 5.x · Vite(构建)· Jest + ts-jest(测试)· ESLint + Prettier

### Forbidden Patterns (technical-preferences)
- **全局状态承载 gameplay 逻辑**(用场景级状态或 ECS)
- **硬编码平衡值**(必须数据驱动 config)
- **gameplay 场景内同步文件加载**
- **`any` 类型**(第三方 interop 除外)

### Engine API Constraints (Phaser 3.90.0)
- **待实装验证**(ADR-001 Knowledge Risk MEDIUM):`Scene.update(time, delta)` 的 `delta` 单位;Arcade `{ fps: 60, fixedStep: true }` 是否被 3.90.0 遵守;高刷屏不强制多逻辑步 — 见 `docs/engine-reference/phaser/VERSION.md`
- 无 `deprecated-apis.md`(Phaser 3 API 稳定、LOW risk);不采用 Phaser 4

### Cross-Cutting Constraints
- **所有 gameplay 时间以帧@60fps 表达**,仅相机/输入/loader 边界转 ms — ADR-001
- **每个 gameplay 系统需对应 ADR + 单元测试**(公式/边界) — coding-standards
- **提交信息引用 story ID**(Conventional Commits) — coding-standards
