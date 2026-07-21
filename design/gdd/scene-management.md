# 场景管理系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 核心机制支撑（管理游戏流程和状态转换）
> **Architecture Decisions**: ADR-001（Frame-Clock & Hit-Stop Authority）、ADR-002（事件总线归属与结算权威）、ADR-004（耐久与武器契约）、ADR-006（场景/预加载/输入设备契约）——均 Accepted 2026-07-21（"全按推荐"）
> **Creative Director Review (CD-GDD-ALIGN)**: 前序 "CONCERNS (resolved) 2026-07-13" 对齐状态已**重开**——2026-07-20 首次独立对抗性评审（9 Blocking / 10 Recommended，NEEDS REVISION）发现前两次对齐评审均未捕获依赖面失真、输入硬/软矛盾、公式除零等缺陷。本次修订按上述 4 份 ADR 契约重做依赖面、预加载模型、保暖重生与公式守卫。

## Overview

场景管理系统是《无归》的核心流程控制引擎，负责游戏所有场景（主菜单、游戏关卡、暂停、死亡、胜利、设置）的生命周期管理、切换协调和资源加载。它使用 Phaser 3 Scene Manager，通过场景键（scene key）路由和场景栈（scene stack）追踪实现即时场景切换和后台预加载。

该系统管理三个核心职责：
1. **场景生命周期** — 控制场景的初始化（`init`）、资源预加载（`preload`）、创建（`create`）、更新（`update`）和销毁（`shutdown`），确保每个场景在正确时机执行正确操作
2. **场景切换协调** — 处理场景间的即时切换请求，管理场景栈用于支持暂停/恢复（如 Gameplay → Pause → Gameplay），在切换时通知依赖系统（输入系统重置状态，UI 系统清理界面）
3. **后台预加载** — 在当前场景运行时异步加载下一个场景的资源，消除加载等待时间，保持战斗节奏流畅

场景管理系统作为 Foundation 层零依赖系统，在游戏启动时初始化一次，贯穿整个游戏会话。其他系统通过 `SceneManager.switchTo(sceneKey, data)` 触发场景切换，通过 `SceneManager.getCurrentScene()` 查询当前场景状态。

在"一刀生一刀死"的高风险战斗节奏下，任何场景切换延迟或资源加载卡顿都会打断玩家的沉浸感和紧张感。场景管理系统通过即时切换和后台预加载，确保死亡→重生、关卡→关卡的流程无缝衔接。

**技术实现将在架构阶段通过 ADR 记录。**

## Player Fantasy

当你死亡时，游戏会在不到一秒内将你送回战场——没有加载条，没有淡入淡出，没有喘息的瞬间。即时转换强化了游戏的核心真理：死亡不是叙事暂停，而是机制重置。在失败的挫败感沉淀之前，你已经开始下一步行动。

## Detailed Design

### 核心规则

**1. 场景注册表**

所有场景在启动时注册于 `src/core/scene-manager.ts`：

| 场景键 | 场景类 | 用途 | 需要预加载 |
|--------|--------|------|-----------|
| `title` | `TitleScene` | 启动画面，按键开始 | 否 |
| `menu` | `MenuScene` | 主菜单导航 | 否 |
| `gameplay` | `GameplayScene` | 核心游戏循环 | 是 |
| `pause` | `PauseScene` | 暂停叠加层（堆叠） | 否 |
| `death` | `DeathScene` | 玩家死亡状态，重试/退出 | 否 |
| `victory` | `VictoryScene` | 任务完成，继续/退出 | 否 |
| `settings` | `SettingsScene` | 音频、输入、显示配置 | 否 |

**2. 场景生命周期钩子**

| 钩子 | 签名 | 调用时机 |
|------|------|---------|
| `init(data?)` | `init(data?: SceneData): void` | 预加载前 — 接收场景数据 |
| `preload()` | `preload(): void` | init 后 — 加载资源 |
| `create()` | `create(): void` | 预加载后 — 实例化对象 |
| `update(time, delta)` | `update(time: number, delta: number): void` | 每帧（60 FPS） |
| `shutdown()` | `shutdown(): void` | 场景停止前 — 清理与通知 |

**3. 场景切换（即时转换）**

- **替换：** `scene.start(key, data)` — 停止当前，启动新场景
- **堆叠（暂停）：** `scene.pause()` + `scene.launch(key)` — 暂停当前，启动叠加层
- **弹出（恢复）：** `scene.stop(key)` + `scene.resume()` — 停止叠加层，恢复暂停场景
- **堆叠限制：** 最多 2 个场景（基础 + 叠加层）

**3.1 死亡→重试的保暖切换（Warm Respawn，核心约束）— 区分资产缓存与 gameplay 状态（见 ADR-006 D29、ADR-004 D19）**

保暖切换必须严格区分两件**正交**的事，历史文档将二者混为一谈（评审 Blocking #4）：

- **(a) Phaser 资产缓存 = 保留。** `death→gameplay`（重试）时，Phaser 全局 TextureManager / AudioCache 跨 `scene.start()` 保留纹理与音频资产。因此重试路径**从不调用 `loader.load`**，`T_preload = 0` 是**构造保证**（by construction，而非计时侥幸）。"重试始终命中已加载路径（~200ms），绝不回退冷启动（1000ms）"这一玩家幻想由此兑现。不变式"death→gameplay 重试 ⟹ `loader.load` 从未被调用"是**可断言的**（对 loader 打桩监视），不是性能测量（见性能 AC）。
- **(b) Gameplay 武器状态 = 重置（见 ADR-004 D19）。** 武器 gameplay 状态**不跨场景保留**（weapon-system:232）。`gameplay→death` 走 `scene.start()`，必触发 `shutdown()→unloadWeapon()`（§7）清除武器 gameplay 状态；新 gameplay 场景通过 `equipStartingWeapon(startingWeaponId)` 重分配**满耐久起始武器**，**不恢复**死亡瞬间的武器/耐久快照。此裁决（D19-B）契合"纯粹重来、越来越熟悉死亡"支柱。

> **历史矛盾已消解（评审 Blocking #4）**：§7 的 `unloadWeapon()` 清除的是 gameplay 武器状态 (b)，与 (a) 资产缓存保留正交——二者不再冲突。旧文"重试时禁止卸载 gameplay 资源"是把资产缓存与 gameplay 状态混淆的错误表述，已删除。资产缓存决定 `T_preload=0`；武器状态由武器系统按 D19 重置。

- **单键即时重试**：从 death 场景重试是单次按键触发的硬切（hard cut），无需菜单导航。总时间目标见性能 AC——拆为**确定性断言**（命中保暖分支、`loader.load` 未被调用⇒`T_preload=0`、无相机 fade、无菜单场景介入、生命周期调用顺序）+ **独立性能测试**（钉死基准环境后 N 次 p95）。死亡画面不得成为需要玩家解析的"叙事暂停"。
- **输入边界防泄漏（见评审 Blocking #3 与 §与输入系统交互）**：重试键必须是**新的 justDown 边沿**；死亡瞬间跨场景残留的按住/缓冲输入**不得**自动满足重试（防"按住攻击"在死亡画面被泄漏输入触发自动重试或瞬间跳过死亡画面，击穿"死亡不是需要解析的叙事暂停"核心设计）。

**4. 后台预加载（事件驱动、粗粒度模型 — 见 ADR-006 D29）**

> 历史文档的"每帧限时切片预加载"（每帧 0.1 个大资源）在 Phaser `LoaderPlugin` 上**不可实现**：Loader 是异步事件驱动，无每帧限时切片 API，图集 `decode` + `texImage2D` GPU 上传是**原子**主线程操作（评审 Blocking #6）。ADR-006 D29 将其替换为**事件驱动、粗粒度**模型，招牌"无加载条"幻想按**真实帧率**验证，不再建于帧分片算术上。

- 预加载由**空闲场景**（`title`、`menu`）在一个 `LoaderPlugin` 批次中整组加载下一 gameplay 场景的资源，由 Phaser loader 事件驱动，接受大型图集原子 GPU 上传时的**单帧卡顿**（落在空闲场景、无战斗/无公平窗，玩家不可见）。
- **约束**：gameplay 关键图集**必须**在空闲场景预加载期间上传，**绝不**在战斗中上传。
- `TitleScene`：闲置时预加载 `menu`
- `MenuScene`：导航时预加载 `gameplay` 核心资源
- `GameplayScene`：接近边界时预加载下一地图（软/前向依赖尚未设计的关卡系统 #15，见 Dependencies）
- 追踪：`PreloadState` 枚举（IDLE, LOADING, READY, **FAILED**, **INTERRUPTED**）——见状态机与 Edge Case 3
- 预加载事件（总线，UPPER_SNAKE_CASE 命名遵循 ADR-002）：`SCENE_PRELOAD_STARTED` / `SCENE_PRELOAD_COMPLETE` / `SCENE_PRELOAD_FAILED` / `SCENE_PRELOAD_INTERRUPTED` / `SCENE_PRELOAD_RESUMED`
- **延后（非 MVP）**：真正无缝的流式 / Web Worker 纹理上传超出 MVP，如追求另立 ADR；MVP 接受空闲场景单帧卡顿。

**5. 场景数据传递**

```typescript
interface SceneData {
  returnTo?: string;          // 返回导航
  levelId?: string;           // 当前关卡
  playerStats?: {...};        // 玩家快照
  missionComplete?: boolean;  // 胜利状态
  score?: number;             // 最终分数
  previousScene?: string;     // 设置导航
}
```

**6. 场景堆栈**

- 替换：title→menu, menu→gameplay, gameplay→death/victory
- 压入：gameplay→pause
- 弹出：pause→gameplay
- 最大深度：2

**7. 系统通知（在 `shutdown()` / `suspend()` / `resume()` 期间）— 依赖面按 ADR-002 事件契约修正**

> **评审 Blocking #1/#2/#8 修复**：历史通知表含两处**幻影调用**——`CombatSystem.clearActiveHitboxes()`（combat 从未声明该方法，战斗自管判定区、攻击者死亡即取消）与 `UIManager.clearOverlays()`（UI 系统 #16 非 MVP，MVP 表现层是 HUD，靠自身 `shutdown()` 的 `off()` 自拆）。二者已删除。承载 `gameplay→death/victory` 的**真实契约是事件式**：combat 拥有生死/胜负仲裁并发布唯一权威事件（见 ADR-002），场景管理**订阅**这些事件触发转场（见 §状态与转换、Edge Case 8）。以下为真实双向契约（保留）与新增的 HUD 生命周期通知：

**7a. shutdown() 生命周期通知（真实契约）**

| 系统 | 方法 | 目的 |
|------|------|------|
| 输入系统 | `InputManager.resetInputState()` | 清除缓冲区，重置状态（失败语义见 §与输入系统交互——软通知） |
| HUD（表现层，MVP） | `HUD.shutdown()` | 驱动 HUD 自身 `off()` 解绑事件，防重复订阅（hud:254, AC-39） |
| 玩家控制 | `PlayerController.suspend()` | 冻结输入 |
| 武器系统 | `WeaponManager.unloadWeapon()` | 清除武器 gameplay 状态（weapon:261；新场景 `equipStartingWeapon()` 重置，见 §3.1 / ADR-004 D19） |
| 相机系统 | 随场景重置（`shutdown()` 时相机随场景销毁） | 相机生命周期绑定场景 |

**7b. suspend() / resume() 生命周期通知（暂停/恢复，真实契约）**

| 系统 | 方法 | 目的 |
|------|------|------|
| 玩家控制 | `PlayerController.suspend()` / `resume()` | 暂停冻结 / 恢复解冻输入（combat:252） |
| HUD（表现层，MVP） | `HUD.suspend()` / `HUD.resume()` | 暂停期 HUD 冻结；F2 危急脉冲的 `t` 须按**场景 delta** 累计，否则长暂停后相位跳变（hud:115,220,243） |

**7c. 场景管理订阅的 combat 事件（上游事件契约，见 ADR-002 / Dependencies）**

| 事件 | 发布者 | 场景管理响应 |
|------|--------|-------------|
| `PLAYER_DIED` | combat（唯一发布者，ADR-002） | 触发 `gameplay→death` 转场（死亡节拍 DeathHold 定格由 ADR-001 D3 的 DeathController 驱动，停留结束回调后进入 death 场景） |
| 胜利事件（combat 同帧仲裁的唯一权威事件，ADR-002 D9） | combat | 触发 `gameplay→victory` 转场 |

> 注：`CombatSystem.clearActiveHitboxes()` 已删除——战斗自管判定区，攻击者死亡即取消（combat:213,217）。`CameraController.init(bounds)` 仍在场景 `create()` 时调用（真实双向契约，见 Dependencies）。

### 状态与转换

**场景转换映射：**

| 来源 | 目标 | 方法 | 传递数据 |
|------|------|------|---------|
| `title` | `menu` | `start()` | `{ returnTo: 'title' }` |
| `menu` | `gameplay` | `start()` | `{ levelId: 'level_01' }` |
| `menu` | `settings` | `launch()`（`menu` 作 base 保留、暂停） | `{ returnTo: 'menu' }` |
| `settings` | `menu` | `stop('settings')` + `resume('menu')` | — |
| `gameplay` | `pause` | `pause()` + `launch()` | `{}` |
| `pause` | `gameplay` | `stop()` + `resume()` | — |
| `pause` | `settings` | `stop('pause')` + `launch('settings', { returnTo: 'pause' })`（`gameplay` 保持暂停为 base） | `{ returnTo: 'pause' }` |
| `settings` | `pause` | `stop('settings')` + `launch('pause')`（returnTo 回派） | — |
| `gameplay` | `death` | `start()`（由订阅 `PLAYER_DIED` 事件驱动，见 §7c/ADR-002） | `{ levelId, playerStats }` |
| `death` | `gameplay` | `start()`（重试；保暖切换，武器重置见 §3.1/ADR-004 D19） | `{ levelId }` |
| `death` | `menu` | `start()`（退出） | `{}` |
| `gameplay` | `victory` | `start()`（由订阅 combat 胜利事件驱动，见 §7c/ADR-002 D9） | `{ missionComplete: true, score }` |
| `victory` | `gameplay` | `start()`（继续） | `{ levelId: nextLevelId }` |
| `victory` | `menu` | `start()`（退出） | `{}` |

> **pause→settings（ADR-006 D30）**：**不**将 `scene_stack_max_depth` 提到 3。settings 由 pause 经**携 `returnTo` 的替换式转场**到达，栈深保持 2（base + 单一 overlay 槽）。overlay 槽在 `pause` 与 `settings` 间互换，**base 场景（`gameplay` 暂停中 / `menu` 暂停中）始终不被 stop**。`settings.init(data)` 读 `data.returnTo`，返回键据此回派（无硬编码目标）。MVP 中 settings 的输入项仅为**设备品牌覆盖**（display-only，运行时重绑定延后，见 ADR-006 D31）。

> **death / victory 由事件驱动（ADR-002）**：`gameplay→death`、`gameplay→victory` 不由场景管理主动检测生死，而是**订阅 combat 发布的唯一权威事件**（`PLAYER_DIED` / 胜利事件）后触发。combat 拥有同帧胜负仲裁（见 Edge Case 8）。

**预加载状态机（事件驱动，含 FAILED / INTERRUPTED — 见 ADR-006 D29）：**

```
IDLE ──START(group)──▶ LOADING
LOADING ──loader 'complete' + readiness()──▶ READY
LOADING ──loader 'loaderror'（关键资源）──▶ FAILED
LOADING ──INTERRUPT(reason)──▶ INTERRUPTED
INTERRUPTED ──RESUME──▶ LOADING
READY ──scene.start 消费──▶ IDLE
FAILED ──fallback──▶ IDLE（回退到上一稳定场景）
```

- **FAILED**：*关键*资源（`A_critical`，如玩家/敌人精灵、核心音效）`loaderror` → 中止待定切换，**回退上一稳定场景**，显示"资源加载失败，请重试"。非关键 `loaderror` **不**进 FAILED（由 4.3 就绪阈值容错：占位符 + 后台重试）。
- **INTERRUPTED**：焦点须让给 gameplay 时（如 `gameplay` 从 `pause` 恢复、或前向区块加载中开打）暂停空闲场景预加载；`LoaderPlugin` 暂停，返回空闲后 `RESUME`。中断**从不**丢弃已加载资源。

**切换锁 `isTransitioning` 状态机（评审 Blocking #7 修复 — Phaser 无内建"切换进行中"标志，此处显式定义）：**

```
IDLE ──switchTo() 受理──▶ TRANSITIONING ──新场景首帧渲染完成──▶ IDLE
```

| 时机 | 动作 |
|------|------|
| **置位（set）** | `switchTo()` 受理后、调用旧场景 `shutdown()` **之前** 立即置 `isTransitioning = true` |
| **清除（clear）** | 新场景 `create()` 完成**且首帧渲染完成**后清 `isTransitioning = false`（覆盖 shutdown 通知的原子期与新场景实例化期） |
| **竞争 `switchTo()` 策略** | **丢弃（drop）+ 告警日志**——`isTransitioning = true` 期间到达的新 `switchTo()` 请求被拒绝并记录警告，**不排队**（防止过期请求在切换完成后错误触发；一击必杀高频死亡下排队会造成迟滞误切）。死亡连点去抖（Edge 1b）、切换中拒绝（Edge 2）、死亡期按暂停（Edge 5b）均严格依赖此窗口 |

### 与其他系统的交互

**输入系统（场景 → 输入）— 失败语义钉死为软通知（评审 Blocking #3 修复）：**
- 在每次场景 `shutdown()` 和 `start()` 时调用 `InputManager.resetInputState()`，清空缓冲/按住状态，防止输入泄漏过场景边界。
- **失败语义（三处统一为"软"）**：`resetInputState()` 是**软通知**——若抛异常（如 InputManager 未初始化），捕获、记录错误、**继续完成切换**（与 input-system:246"软依赖—非阻塞"及 Edge Case 7 的 try-catch 行为一致）。历史文档 scene:395 标"硬依赖—必须重置"与此矛盾、且自称"✓双向一致"为**假**，均已更正为软。
- **软通知的公平性守卫（补失败路径）**：因软通知在失败时不阻塞切换，泄漏防护改由**消费边界**兜底——新场景第一帧只接受**新的 justDown 边沿**；跨边界残留的按住/缓冲输入不满足 death→retry 等致命单键路径（见 §3.1、Edge Case 1b）。据此为失败路径补 AC（历史 AC 仅断言成功路径）。

**HUD（场景 → HUD，MVP 表现层）：**
- 场景 `shutdown()` 时调用 `HUD.shutdown()`，驱动 HUD 自身 `off()` 解绑事件，防重复订阅（hud:254）。
- 暂停/恢复时调用 `HUD.suspend()`/`HUD.resume()`；暂停期 HUD 冻结，危急脉冲相位按**场景 delta** 累计（hud:220）。
- 注：完整 UI 系统（#16）非 MVP；历史文档的 `UIManager.clearOverlays()` 是幻影调用，已删除（评审 Blocking #1b）。

**玩家控制系统（场景 ↔ 玩家控制）：**
- 场景 → 玩家：暂停时调用 `PlayerController.suspend()`，取消暂停时调用 `resume()`
- 玩家 → 场景：查询 `SceneManager.getCurrentScene()` 检查上下文

**战斗系统（战斗 → 场景，事件式，见 ADR-002）：**
- 场景管理**订阅** combat 发布的 `PLAYER_DIED` / 胜利事件触发 `gameplay→death` / `gameplay→victory` 转场（见 §7c）。
- 场景管理**不**调用 `CombatSystem.clearActiveHitboxes()`（幻影调用，已删除）——战斗自管判定区，攻击者死亡即取消（combat:213,217）。

**武器系统（场景 → 武器）：**
- 在 `gameplay` 场景 `shutdown()` 时调用 `WeaponManager.unloadWeapon()`，清除武器 gameplay 状态；新场景 `equipStartingWeapon()` 重分配满耐久起始武器（见 §3.1 / ADR-004 D19）。

## Formulas

### 4.1 场景切换时间预算 (Scene Transition Time Budget)

定义从调用 `scene.start()` 到新场景首帧渲染的最大允许时间。

**符号表达式：**

```
T_total = T_shutdown + T_init + T_preload + T_create
```

**变量表：**

| 符号 | 类型 | 范围 | 描述 |
|------|------|------|------|
| `T_total` | float | 0–1000ms（软域，见输出范围） | 总切换时间（目标上限） |
| `T_shutdown` | float | 0–50ms（典型上界） | 旧场景关闭钩子执行时间（系统通知、状态保存） |
| `T_init` | float | 0–100ms（典型上界） | 新场景初始化时间（构造函数、配置加载） |
| `T_preload` | float | 0–700ms（典型上界）；已缓存则为 0 | 资源预加载时间（如未缓存）；保暖路径 `T_preload = 0`（见 §3.1） |
| `T_create` | float | 0–180ms（典型上界） | 场景创建时间（对象实例化、布局） |

**输出范围（各分量为典型上界、非硬钳 — 评审 Rec 10f）：**
- 变量表各分量上界是**典型值参考**（软域），非运行时硬钳；四项之和名义上限 1000ms，故 `T_total > 1000ms` 是**可达**的（否则告警永不触发、变量表撒谎）。
- **理想情况（已预加载 / 保暖）**：`T_total ≈ 200ms`（`T_preload = 0`）。
- **最坏情况（冷启动）**：目标 `T_total ≤ 1000ms`。
- **告警边界（统一 ≤ vs < — 评审 Rec 10a）**：恰好 `T_total = 1000ms` **符合**预算（不告警）；仅当 `T_total > 1000ms` 触发性能警告日志。历史 AC 的严格 "<1000ms" 已统一为 "≤1000ms"。
- **保暖分支 vs 冷启动关系（评审 Rec 10c）**：公式理想值 200ms 是保暖/已预加载的**典型**总时间；性能 AC 的"≤300ms"是保暖路径的**验收上界**（含实机抖动余量），二者一致——200ms 典型、300ms 验收上界。
- **注**：`T_budget`（16.67ms 帧预算）由 **ADR-001（Frame-Clock）**拥有，本文档引用不重定义；`T_total` 是切换总时长，与逐帧 `T_budget` 是不同量纲。

**实例计算：**

```typescript
// 场景A → 场景B（已预加载 / 保暖）
T_shutdown = 30ms   // 暂停音频、保存玩家位置
T_init     = 50ms   // 加载场景配置JSON
T_preload  = 0ms    // 资源已缓存（loader.load 未被调用，见 §3.1）
T_create   = 120ms  // 实例化敌人、HUD 元素
T_total    = 30 + 50 + 0 + 120 = 200ms  ✓ 符合玩家幻想
```

```typescript
// 场景A → 场景C（未预加载，冷启动）
T_shutdown = 40ms
T_init     = 80ms
T_preload  = 650ms  // 加载大型地图纹理集（空闲场景整组上传，单帧卡顿可接受）
T_create   = 180ms  // ≤ 变量表典型上界 180ms（评审 Rec 10e 已对齐）
T_total    = 40 + 80 + 650 + 180 = 950ms  ✓ ≤ 1000ms
```

**设计理由：**
- 1000ms 上限源于玩家幻想"即时切换"
- 为 `T_preload` 分配最大预算（700ms），因为资源加载是最大变量
- 已预加载 / 保暖场景应在 200–300ms 内完成切换（接近"即时"体验）

### 4.2 预加载触发与推进 (Preload Trigger — 事件驱动，非帧分片 · 见 ADR-006 D29)

> **评审 Blocking #6 修复**：历史的"帧分片预加载"公式（`should_preload = T_frame < T_budget − α×T_budget`，每帧 0.1 个大资源）在 Phaser `LoaderPlugin` 上**不可实现**——Loader 异步事件驱动、无每帧限时切片 API，图集 `decode` + `texImage2D` 上传是原子操作，无法切成 <5ms 分片。招牌"无加载条"幻想不再建于此算术上。该帧分片公式（含 `should_preload`、`α`、`T_preload_overhead`）**已删除**。

**替代模型（事件驱动、粗粒度）：**

- **触发**：进入*空闲场景*（`title`、`menu`）时，向 `LoaderPlugin` 提交下一 gameplay 场景资源组的**整批** `load`，发 `SCENE_PRELOAD_STARTED`。推进由 Phaser loader 事件（`progress` / `filecomplete` / `complete` / `loaderror`）驱动，**不做**逐帧预算门控。
- **卡顿归置**：单个大图集的原子 GPU 上传可能消耗**一帧**；因落在空闲场景（无战斗、无公平窗），玩家不可见。**gameplay 关键图集必须在此空闲预加载期上传，绝不在战斗中上传。**
- **中断/恢复**：焦点须让给 gameplay（战斗开打 / `pause→gameplay` 恢复）时，`LoaderPlugin.pause()` 进 INTERRUPTED，发 `SCENE_PRELOAD_INTERRUPTED{reason}`；返回空闲后 `RESUME`（发 `SCENE_PRELOAD_RESUMED`），不丢已加载资源。这消解了历史"激战占满帧→预加载被饿死→边界被迫冷启动"的反馈环（评审 Rec 4）——预加载只在空闲场景推进，不与战斗抢帧。
- **验证**：`T_budget`（16.67ms）由 **ADR-001** 拥有；"无加载条"按**真实帧率**在 `title→menu→gameplay` 路径验证，指示器仅冷首入可现、保暖路径断言不可达（见 §Visual）。

**保留的观测量：**

| 符号 | 类型 | 范围 | 描述 |
|------|------|------|------|
| `T_budget` | float | 16.67ms（常量，ADR-001 拥有） | 60 FPS 帧预算，本文档仅引用 |
| `assetTotal` / `criticalTotal` | int | 0–N | 资源组总数 / 关键子集数（进 `SCENE_PRELOAD_STARTED` 载荷） |

**设计理由：** 事件驱动 + 粗粒度务实可实现；单图集一次性卡顿以"落在空闲场景"换取实现可行性；真正的无缝流式（Worker 上传）延后至独立 ADR。

### 4.3 预加载状态就绪 (Preload State Readiness · A_total==0 旁路修复 — 见 ADR-006 D29)

定义何时认为预加载的场景已"就绪"，可立即切换。

> **评审 Blocking #5 修复（除零/卡死死亡画面）**：历史变量表称 `A_total ∈ [1,N]`，但场景注册表中 6 个场景（title / menu / pause / death / victory / settings）标"需要预加载 = 否"即 `A_total = 0`。若朴素接线 `ready = A_loaded/A_total = 0/0 = NaN`，`NaN ≥ 0.98` 为假 → **死亡画面永不就绪 → 玩家死亡后卡死在已死的 gameplay**。修复：显式特判 `A_total == 0 ⟹ ready = true`（走即时切换旁路，从不调用 `loader.load`，`T_preload = 0`），并将变量表下界与注册表对齐（`A_total ∈ [0,N]`）。

**符号表达式：**

```
ready(scene) =
  (A_total == 0)                                     -> true    // 空预加载旁路（即时切换）
  else (A_critical == A_total_critical)                          // 关键资源为唯一硬门
        AND (P_complete >= P_threshold)                          // 非关键容错
where P_complete = A_loaded / A_total                 // 仅当 A_total > 0 时求值
```

**变量表：**

| 符号 | 类型 | 范围 | 描述 |
|------|------|------|------|
| `ready` | bool | true/false | 场景是否就绪 |
| `P_complete` | float | 0.0–1.0 | 加载完成百分比；**`A_total = 0` 时未定义且不求值** |
| `P_threshold` | float | 0.95–1.0 | 就绪阈值（默认 0.98） |
| `A_loaded` | int | 0–N | 已加载资源数 |
| `A_total` | int | **0–N** | 总资源数（0 = 空预加载场景，与注册表一致） |
| `A_critical` | int | 0–M | 已加载关键资源数 |
| `A_total_critical` | int | 0–M | 总关键资源数（子集，M ≤ N） |

**输出范围：**
- **空预加载旁路**：`A_total = 0 ⟹ ready = true`（title / menu / pause / death / victory / settings 即时切换，`T_preload = 0` by construction）。
- **完全就绪**：`A_total > 0` 且 `P_complete = 1.0` 且关键资源 100%。
- **部分就绪**：`P_complete ≥ 0.98` 且关键资源 100%（关键资源是**唯一硬门**；非关键切换后懒加载，与 Edge Case 3b 一致 — 评审 Rec 1）。
- **未就绪**：关键资源未完成，或 `A_total > 0 且 P_complete < 0.98`。

> **阈值退化说明（评审 Rec 1）**：`(N−1)/N ≥ 0.98` 仅当 `N ≥ 50` 成立。资源数 <50 时 `P_threshold=0.98` 的比例门退化为要求 100%。因此把**关键资源 100%** 作为唯一硬门、非关键切换后懒加载；比例阈值仅作 `A_total ≥ 50` 大资源组的辅助容错。实现可用 `ready = criticals_met AND (P_complete ≥ P_threshold OR (A_total − A_loaded) ≤ k_noncritical)`（默认 `k_noncritical = 2` 绝对计数容错）。

**实例计算：**

```typescript
// (i) 死亡场景（空预加载）
A_total = 0
ready = true  ✓  // 旁路，不触发 0/0=NaN，死亡画面立即出现

// (ii) 战斗场景预加载检查（大资源组 N≥50）
A_total = 50              // 30 精灵 + 15 音效 + 5 粒子
A_loaded = 49
A_total_critical = 10     // 玩家/敌人精灵、核心音效
A_critical = 10           // 关键资源全部加载
P_complete = 49 / 50 = 0.98 ≥ 0.98 且关键 100%
ready = true  ✓
```

**设计理由：**
- 空预加载旁路彻底消除 `NaN` 卡死死亡路径（一击必杀游戏中死亡切换正确性是核心）。
- 关键资源（玩家/敌人精灵、核心 UI）必须 100% 加载，否则影响核心玩法。

### 4.4 场景栈内存预算 (Scene Stack Memory Budget · 静态字节记账 — 评审 Rec 2)

定义堆叠场景（游戏 + 暂停/设置 overlay）的最大内存开销。

> **评审 Rec 2 修复**：历史模型 `retention` 乘错操作数（把**活跃** overlay ×0.8，但活跃 overlay 应满额驻留；真正部分保留的是被压在下面的 base），且"保留 80% 资源"无物理意义（纹理要么驻留要么被逐出），浏览器亦无可靠 GPU/VRAM API（`performance.memory` 仅 JS 堆、仅 Chrome）。改为**静态字节记账估算**（设计期规划用），**去掉运行时强制**——低估内存对专为防 512MB 崩页而设的系统是安全隐患。

**符号表达式（静态设计期估算，非运行时门控）：**

```
M_stack_est = M_base + M_overlay        // depth ≤ 2：base 满额 + 单一 overlay 满额
budget_ok   = (M_stack_est <= M_limit)  // 设计期检查，非运行时逐帧强制
```

**变量表：**

| 符号 | 类型 | 范围 | 描述 |
|------|------|------|------|
| `M_stack_est` | float | 0–512MB | 静态估算的场景栈内存（设计期规划） |
| `M_base` | float | 0–400MB | 基础场景静态字节估算（配置项，见 Tuning） |
| `M_overlay` | float | 0–100MB | 单一 overlay 场景静态字节估算（配置项） |
| `M_limit` | float | 512MB（常量） | 浏览器上下文总内存预算 |

**实例计算：**

```typescript
// 游戏场景 + 暂停/设置 overlay（depth 2）
M_base    = 300MB   // 战斗场景（静态估算，driven by 资源清单字节数）
M_overlay = 50MB    // 暂停/设置 overlay（满额驻留，不打折）
M_stack_est = 300 + 50 = 350MB  ✓ ≤ 512MB
```

**设计理由：**
- `M_limit = 512MB` 基于目标平台（PC 浏览器）典型内存限制。
- 场景栈深度硬限制为 2（base + 单一 overlay，含 pause↔settings 互换，见状态转换表），防止无限嵌套。
- `M_base` / `M_overlay` 入配置与 Tuning Knobs，由资源清单静态推导，不做运行时逐帧强制。

## Edge Cases

**1. 快速输入 (Rapid Input)**

- **If 玩家在 200ms 内连续按下暂停键两次**：第一次按下触发 `gameplay→pause`，第二次按下被暂停场景捕获并触发 `pause→gameplay`（恢复）。净效果为快速暂停再恢复。理由：暂停键在不同场景上下文中有不同含义，由当前活动场景处理，防止双重堆叠。

- **If 玩家在死亡画面按下重试键多次（连点）**：仅第一次按下触发 `death→gameplay`，后续按下在场景切换标志位 `isTransitioning=true` 期间被忽略。理由：防止多次重启导致场景重复初始化。

**2. 切换中切换 (Transition During Transition)**

- **If 场景切换正在进行时收到新的切换请求**：新请求被拒绝并记录警告日志，直到当前切换完成（`isTransitioning` 标志清除）。理由：Phaser 场景切换是异步的，重叠切换会导致场景状态损坏。

- **If 玩家在场景切换的 shutdown 钩子执行期间触发另一次切换**：忽略新切换，等待 shutdown 完成。理由：系统通知（输入重置、HUD 生命周期 `off()` 解绑）必须原子完成，中断会导致状态泄漏。切换锁在 shutdown 之前已置位（见 §预加载/切换锁状态机）。

**3. 预加载失败 (Preload Failures · 对齐 FAILED/INTERRUPTED 状态 — 见 ADR-006 D29)**

- **If 关键资源加载失败（网络超时或文件损坏）**：进 `FAILED` 态——中止待定切换，**回退上一稳定场景**，发 `SCENE_PRELOAD_FAILED`，显示"资源加载失败，请重试"。理由：关键资源缺失（玩家/敌人精灵）会破坏核心玩法，不可强行进入。
- **If 非关键资源加载失败（装饰音效、粒子贴图）**：**不**进 FAILED；场景正常切换，缺失资源用占位符替代、后台重试。理由：4.3 关键资源为唯一硬门、非关键容错，不阻塞玩法。
- **If 战斗开打 / 焦点须让给 gameplay 时前向预加载尚未完成**：进 `INTERRUPTED` 态（`LoaderPlugin.pause()`），发 `SCENE_PRELOAD_INTERRUPTED`；返回空闲场景后 `RESUME`，不丢已加载资源。理由：预加载只在空闲场景推进，不与战斗抢帧（消解饿死反馈环）。

**4. 内存限制 (Memory Limits · 内存压力下拒绝叠加而非卸 base — 评审 Rec 7)**

- **If 场景栈内存估算超过 512MB 上限**：**拒绝堆叠新 overlay**（如 pause / settings），触发内存警告日志。理由（评审 Rec 7）：**绝不**在暂停期强卸 base（gameplay）纹理——那会与 `pause→resume` 保暖硬切保证冲突（恢复必重载→弹出/卡顿，违背"保暖路径无加载指示器"）。内存压力下改为拒绝叠加，保住 base 完整。
- **If 尝试堆叠第三个场景（超过深度 2）**：拒绝堆叠请求并记录错误，仅保留当前 2 层栈。理由：场景栈硬限制为 2（含 pause↔settings overlay 互换），防止无限嵌套内存泄漏。

**5. 死亡/暂停交互 (Death/Pause Interactions · 暂停当帧原子冻结 — 评审 Rec 8)**

- **暂停原子性（前置声明）**：暂停在**触发当帧原子冻结 gameplay 逻辑**（与 combat suspend 自冻、HUD 已定暂停冻结一致）。不存在"暂停开启动画期间 gameplay 仍可致死"的多帧窗口——玩家不会在自己按下的暂停开启中被杀（一击必杀公平性）。
- **If 玩家在暂停触发的同一帧达成死亡条件**：由 combat 同帧仲裁（见 Edge Case 8 / ADR-002）裁定单一权威结果；暂停当帧原子冻结后，后续帧不再产生新的 gameplay 致死判定。
- **If 玩家在死亡场景切换过程中按下暂停键**：暂停输入被忽略（`isTransitioning=true` 期间丢弃，见切换锁状态机），死亡场景切换优先完成。理由：死亡是终结状态，不可暂停。

**6. 场景数据损坏 (Scene Data Corruption)**

- **If 接收场景的 SceneData 为 undefined 或缺失必需字段（如 levelId）**：使用默认值（`levelId='level_01'`），记录警告日志。理由：场景必须优雅处理空数据，避免崩溃。

- **If SceneData 包含非法字段（如函数或类实例）**：忽略非法字段，仅解析可序列化的纯对象字段。理由：数据必须可序列化以兼容存档系统。

**7. 系统通知失败 (System Notification Failures)**

- **If shutdown 期间某个系统通知抛出异常（如 InputManager 未初始化）**：捕获异常，记录错误日志，继续执行其余通知，场景切换仍然完成。理由：单个系统故障不应阻塞整个场景切换（try-catch 包裹每个通知）。

**8. 玩家死亡/胜利时机 (Player Death/Victory Timing · combat 拥有同帧仲裁 — 见 ADR-002 D7/D9)**

> **评审 Blocking #8 修复**：场景管理**不**自行检测生死、也**不**再仲裁"胜利>死亡"。同帧胜负仲裁由 **combat 拥有**（`resolve_frame` 已仲裁"玩家杀最后一敌 AND 同帧被命中→VICTORY"，见 combat:178-185），并发布**唯一权威事件**。场景管理只**消费单一结果事件**触发对应转场，删除历史的冗余再仲裁与"血量归零"措辞（场景管理无血量数据）。

- **If gameplay→victory 切换进行时又到达 death 事件**：切换锁 `isTransitioning=true` 期间到达的第二个转场请求被丢弃（见切换锁状态机）；但根本上，combat 同帧仲裁已保证同帧只发**一个**权威事件，不会同时发死亡与胜利。
- **If 同一逻辑帧内 combat 判定为胜利**：combat 发独立胜利事件（**不**发 `PLAYER_DIED`，见 ADR-002 D9-A：玩家完全存活、无死亡表现、直进胜利转场）；场景管理订阅该胜利事件触发 `gameplay→victory`。理由：一击必杀机制下，玩家应获得成功反馈而非失败——由 combat 单源仲裁保证，非场景管理按到达顺序决定。

## Dependencies

**上游依赖（本系统依赖的系统）：**
- 无 — 场景管理系统是 Foundation 层，零依赖。在游戏启动时最先初始化。

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **输入系统** | 场景切换时接收 `resetInputState()` 通知 | 无返回值（通知） | 硬依赖 — 输入状态必须在场景切换时重置 |
| **UI 系统** | 场景 `shutdown()` 时接收 `clearOverlays()` 通知；查询 `getCurrentScene()` | 无返回值；字符串 | 硬依赖 — UI 元素生命周期绑定场景 |
| **玩家控制系统** | 暂停/恢复时接收 `suspend()`/`resume()`；查询 `getCurrentScene()` 检查上下文 | 无返回值；字符串 | 硬依赖 — 玩家控制仅在 gameplay 场景激活 |
| **战斗系统** | gameplay 场景 `shutdown()` 时接收 `clearActiveHitboxes()` | 无返回值 | 硬依赖 — 战斗状态不可跨场景泄漏 |
| **武器系统** | gameplay 场景 `shutdown()` 时接收 `unloadWeapon()` | 无返回值 | 硬依赖 — 武器状态绑定 gameplay 会话 |
| **相机系统** | 场景 `create()` 时调用 `CameraController.init(bounds)` 设置边界；`shutdown()` 时相机随场景重置 | 边界对象；无返回值 | 硬依赖 — 相机生命周期绑定场景 |
| **关卡系统** | 通过 `switchTo('gameplay', { levelId })` 加载关卡 | SceneData 对象 | 硬依赖 — 关卡加载通过场景数据传递 |
| **存档系统（未来）** | 查询 `getSceneData()` 序列化状态；`restoreScene(key, data)` 恢复 | SceneData 对象 | 软依赖 — 存档增强功能，核心可独立运作 |
| **音频系统（未来）** | 场景切换时接收 `playSceneMusic(sceneKey)` / `stopAllSounds()` | 字符串；无返回值 | 软依赖 — 音频切换增强体验，非阻塞 |

**接口稳定性承诺：**
- `switchTo(sceneKey, data)`、`getCurrentScene()`、`getSceneData()` 是核心接口，签名一旦定义不得更改
- 系统通知协议（shutdown 钩子中的通知顺序）固定，新增系统追加到通知列表末尾
- `SceneData` 接口可扩展新字段，但现有字段名不得重命名

**双向一致性检查：**
- 输入系统 GDD 已声明"场景切换时，输入系统自动重置状态和缓冲队列" ✓ 双向一致
- 输入系统 GDD 依赖表列出场景管理系统的 `resetInputState()` 通知 ✓ 双向一致

## Tuning Knobs

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **transition_time_budget** | 1000 | 500–1500 | 毫秒 | 场景切换最大允许时间 | 玩家感知加载延迟，破坏"即时"体验 | 复杂场景切换被强制中断，资源未加载完 |
| **preload_safety_factor** (α) | 0.25 | 0.15–0.30 | 系数 | 预加载占用帧预算的比例 | 预加载过慢，切换时资源未就绪 | 预加载激进，可能导致帧率抖动 |
| **preload_ready_threshold** (P_threshold) | 0.98 | 0.95–1.0 | 比例 | 场景就绪的加载完成度 | 要求过严，切换等待时间长 | 场景带缺失资源进入，视觉瑕疵 |
| **scene_stack_memory_limit** (M_limit) | 512 | 384–768 | MB | 场景栈内存上限 | 低端设备内存溢出崩溃 | 频繁卸载资源，切换变慢 |
| **scene_stack_max_depth** | 2 | 2–3 | 层 | 最大堆叠场景数 | 内存占用增加，导航逻辑复杂 | 无法实现设置菜单叠加暂停菜单 |
| **preload_wait_timeout** | 1000 | 500–2000 | 毫秒 | 预加载未完成时的最大等待 | 卡顿时间长，玩家以为死机 | 频繁强制切换，资源缺失 |
| **transition_lock_enabled** | true | true/false | 布尔 | 是否启用切换锁（防重叠） | 无 — 应始终启用 | 允许重叠切换，场景状态损坏 |

**参数交互：**
- `preload_safety_factor` 与 `preload_ready_threshold` 联动：安全系数越低（预加载越快），越容易达到就绪阈值
- `scene_stack_memory_limit` 与 `scene_stack_max_depth` 联动：深度增加需要更多内存预算
- `transition_time_budget` 应 ≥ `preload_wait_timeout`，否则等待预加载会超出切换预算

**调试参数（不影响玩法平衡）：**
- `log_transition_timing`（默认：false）— 记录每次场景切换的各阶段耗时
- `log_preload_state`（默认：false）— 记录后台预加载进度
- `show_memory_overlay`（默认：false）— 显示实时场景栈内存占用

## Visual/Audio Requirements

场景管理系统主要是基础设施层，但场景切换涉及少量视觉/音频协调：

**视觉需求：**
- **即时切换**：无淡入淡出效果（用户决策），场景切换为硬切（hard cut）
- **加载指示器（仅冷启动）**：仅当**首次冷启动进入关卡**且预加载超过 500ms 时，显示极简加载提示（如水墨风格的旋转笔触），避免黑屏。**硬性约束**：加载指示器**绝不**出现在 death→retry、pause→resume 或任何保暖切换路径上——这些路径必须是纯硬切，以兑现玩家幻想"没有加载条"。实现时需断言（assert）指示器在这些路径上不可达。
- **场景边界**：切换瞬间不应有闪烁或黑帧，Phaser 场景切换需在同一渲染帧内完成视觉过渡

**音频需求（协调音频系统）：**
- **场景音乐切换**：场景切换时通知音频系统切换背景音乐（gameplay→古琴/鼓点，menu→静谧氛围）
- **音频淡出**：`shutdown()` 时调用 `stopAllSounds()`，防止上一场景音效泄漏到新场景
- **暂停音频处理**：pause 场景堆叠时，gameplay 背景音乐降低音量（duck）而非停止，保持沉浸感

> **注**：详细视觉/音频规格由视觉效果系统和音频系统 GDD 定义，此处仅列出场景管理的协调需求。

## UI Requirements

场景管理系统本身无直接 UI，但为 UI 系统提供场景上下文：

- **场景查询接口**：UI 系统通过 `getCurrentScene()` 决定显示哪些 HUD 元素
- **UI 清理协议**：场景 `shutdown()` 时调用 `UIManager.clearOverlays()`，确保 UI 元素不跨场景残留
- **暂停菜单 UI**：pause 场景的 UI 布局由 UI 系统负责，场景管理仅负责场景堆叠

> **注**：暂停菜单、死亡画面、胜利画面的具体 UI 设计由 UI 系统 GDD 定义。

## Acceptance Criteria

**场景注册与生命周期：**

**GIVEN** 游戏启动，**WHEN** 场景管理系统初始化，**THEN** 全部 7 个场景（title, menu, gameplay, pause, death, victory, settings）注册成功且状态为 inactive。

**GIVEN** 场景切换到 gameplay，**WHEN** 场景生命周期执行，**THEN** 按顺序调用 `init()` → `preload()` → `create()`，且 `init()` 收到 SceneData。

**场景切换：**

**GIVEN** 玩家在 menu 场景点击"新游戏"，**WHEN** 调用 `switchTo('gameplay', {levelId:'level_01'})`，**THEN** menu 场景 `shutdown()` 执行完毕后 gameplay 场景启动，切换总时间 < 1000ms。

**GIVEN** 玩家在 gameplay 按下暂停键，**WHEN** 触发 `gameplay→pause`，**THEN** gameplay 场景暂停（不销毁），pause 场景以叠加层启动，场景栈深度 = 2。

**GIVEN** 玩家在 pause 场景点击"恢复"，**WHEN** 触发 `pause→gameplay`，**THEN** pause 场景停止，gameplay 场景恢复到暂停前状态，场景栈深度 = 1。

**系统通知：**

**GIVEN** 任意场景执行 `shutdown()`，**WHEN** 场景停止，**THEN** `InputManager.resetInputState()` 被调用，输入缓冲队列清空。

**GIVEN** gameplay 场景执行 `shutdown()`，**WHEN** 场景停止，**THEN** `CombatSystem.clearActiveHitboxes()` 和 `WeaponManager.unloadWeapon()` 均被调用。

**GIVEN** shutdown 期间某个系统通知抛出异常，**WHEN** 异常被捕获，**THEN** 其余通知继续执行，场景切换成功完成。

**后台预加载（公式 4.2, 4.3）：**

**GIVEN** 玩家在 menu 场景空闲（帧时间 8ms），**WHEN** 预加载检查执行，**THEN** `should_preload = true`（8ms < 12.5ms 阈值），gameplay 资源开始后台加载。

**GIVEN** gameplay 场景激烈战斗（帧时间 14ms），**WHEN** 预加载检查执行，**THEN** `should_preload = false`（14ms > 12.5ms），本帧跳过预加载。

**GIVEN** gameplay 场景加载 49/50 资源且关键资源 100% 加载，**WHEN** 就绪检查执行，**THEN** `ready = true`（P_complete=0.98 ≥ 0.98 且关键资源完整）。

**GIVEN** gameplay 场景缺少 1 个关键资源（敌人精灵），**WHEN** 就绪检查执行，**THEN** `ready = false`，场景切换被阻塞。

**内存预算（公式 4.4）：**

**GIVEN** gameplay 场景（300MB）+ pause 场景（50MB × 0.8 保留），**WHEN** 计算场景栈内存，**THEN** `M_stack = 340MB ≤ 512MB`，允许堆叠。

**GIVEN** 场景栈内存达到 500MB，**WHEN** 尝试堆叠第三个场景，**THEN** 堆叠请求被拒绝（超过深度 2 硬限制），记录错误日志。

**边界情况：**

**GIVEN** 场景切换正在进行（isTransitioning=true），**WHEN** 收到新的切换请求，**THEN** 新请求被拒绝，记录警告日志，当前切换正常完成。

**GIVEN** 接收场景的 SceneData 为 undefined，**WHEN** 场景 `init()` 执行，**THEN** 使用默认值（levelId='level_01'），场景正常启动不崩溃。

**GIVEN** 玩家血量同帧归零且达成胜利条件，**WHEN** 场景切换判定，**THEN** 切换到 victory 场景（胜利优先于死亡）。

**性能：**

**GIVEN** 已预加载的场景切换，**WHEN** 触发 `switchTo()`，**THEN** 切换总时间 ≤ 300ms（接近"即时"体验）。

**死亡→重试保暖路径（CD-GDD-ALIGN 约束）：**

**GIVEN** 玩家在 death 场景，**WHEN** 按下单个重试键，**THEN** 通过硬切（无菜单导航、无淡入淡出）切换回 gameplay，总时间 ≤ 300ms。

**GIVEN** 玩家从 gameplay 死亡进入 death 场景，**WHEN** 触发 death→retry，**THEN** gameplay 资源保持在内存中（`T_preload = 0`），切换命中保暖路径，**绝不**触发冷启动重载（≤ 300ms，非 1000ms）。

**GIVEN** 玩家执行 death→retry、pause→resume 或任何保暖切换，**WHEN** 场景切换执行，**THEN** 加载指示器（水墨旋转笔触）**不出现**（仅冷启动关卡加载可显示指示器）。

## Open Questions

| 问题 | 负责人 | 目标解决时间 |
|------|--------|-------------|
| 冷启动加载指示器的具体视觉设计（是否需要，何种形式）？ | 视觉效果系统设计 | 视觉效果系统 GDD 阶段 |
| 场景音乐切换是否需要交叉淡入淡出（crossfade），还是硬切？ | 音频系统设计 | 音频系统 GDD 阶段 |
| 存档系统如何序列化场景栈状态（暂停时存档的处理）？ | 存档系统设计 | 存档系统 GDD 阶段（Alpha） |
| 关卡系统的地图分块预加载边界如何定义（何时触发下一区块预加载）？ | 关卡系统设计 | 关卡系统 GDD 阶段 |
