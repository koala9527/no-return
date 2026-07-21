# 输入系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 核心机制支撑（一刀生一刀死需要精确输入响应）

## Overview

输入系统是《无归》的底层输入处理引擎，负责捕获、过滤和分发所有玩家输入事件（键盘和手柄）。它使用 Phaser 3 Input Plugin，提供统一的输入查询接口，使上层系统（玩家控制、UI、战斗）无需直接访问硬件层。

该系统管理三个核心职责：
1. **输入捕获** — 监听键盘按键（WASD/方向键）和手柄按钮/摇杆，维护输入状态（按下/抬起/持续按住）
2. **输入映射** — 将物理按键映射到逻辑动作（移动、攻击、闪避、拾取）。映射表**由外部数据驱动**（`assets/data/input-bindings.json`，见 ADR-006 D31），而非硬编码；MVP **不支持运行时重绑定**（延后至未来 UI 系统里程碑）
3. **上下文切换** — 根据游戏状态（gameplay/暂停菜单/对话）启用或禁用特定输入层，防止菜单打开时玩家仍能攻击

输入系统作为 Foundation 层零依赖系统，在游戏启动时初始化一次，贯穿整个会话生命周期。其他系统通过 `InputManager.getAction(actionName)` 查询逻辑动作状态，而非直接检测物理按键，确保输入逻辑集中管理。

在"一刀生一刀死"的战斗节奏下，输入延迟必须控制在 1 帧以内（16.67ms @ 60fps）。任何输入系统的性能瓶颈或状态不一致，都会直接破坏游戏的公平性和响应感。

**技术实现已由架构攻坚阶段裁决记录：** 帧时钟与时间单位（帧为规范单位，仅在输入边界转 ms）见 **ADR-001**；输入缓冲模型、朝向表示与弹反派生见 **ADR-003**；输入设备契约与数据驱动绑定见 **ADR-006**。

## Player Fantasy

无 — 输入系统是纯基础设施层。

玩家不会意识到输入系统的存在，但他们会**感受到它的缺席**。当一个输入系统工作正常时，玩家感觉"游戏听我的"；当它失败时，玩家会说"游戏不听指挥"或"输入有延迟"。

在《无归》的一击必杀机制下，输入响应的精确性直接决定生死。输入系统的完美是**信任感**的隐形基础——玩家永远不应该质疑"我按了但没反应"。

## Detailed Design

### Core Rules

1. **逻辑动作定义（Action Mapping）**

   输入系统定义以下逻辑动作，每个动作映射到一组物理按键：

   | 逻辑动作 | 键盘映射（主） | 键盘映射（备用） | 手柄映射 | 输入类型 |
   |---------|--------------|----------------|---------|---------|
   | **MoveUp** | W | ↑ | 左摇杆 Y- | 持续 |
   | **MoveDown** | S | ↓ | 左摇杆 Y+ | 持续 |
   | **MoveLeft** | A | ← | 左摇杆 X- | 持续 |
   | **MoveRight** | D | → | 左摇杆 X+ | 持续 |
   | **Attack** | J | 鼠标左键 | X (Xbox) / □ (PS) | 按下 |
   | **HeavySlash** | K | 鼠标右键 | Y (Xbox) / △ (PS) | 按下 |
   | **DashSlash** | L | Shift+J | B (Xbox) / ○ (PS) | 按下 |
   | **Block** | Space | 无 | LB / L1 | 持续 |
   | **Dodge** | I | Shift | A (Xbox) / × (PS) | 按下 |
   | **Pickup** | E | 无 | RB / R1 | 按下 |
   | **Confirm/Restart** | Enter | 空格（仅 Dead/菜单上下文）| A (Xbox) / × (PS) / Start | 按下 |
   | **Pause** | Esc | P | Start | 按下 |

   - **持续（Continuous）**：检测按住状态，每帧查询 `isDown()`
   - **按下（Press）**：检测单次触发，使用 `justDown()` 或 `justUp()`

   > **弹反不是独立动作（见 ADR-003 D15）。** 输入系统**只暴露 Block 的 `justDown` 与按住帧数**（`getActionHoldFrames('Block')`），**不裁定弹反**——输入层看不到敌人攻击落点，无权判定弹反。弹反窗口由玩家控制系统以帧拥有（`parry_window = 6 帧`，注册表单一来源，见 ADR-001/ADR-003），combat 在命中瞬间据此裁决。此处已删除原独立 `Parry` 动作及「同键映射多动作」自禁用隐患。

   > **MVP 动作集不含投掷类（见 ADR-004 D23）。** 概念含飞刀/投掷，但 MVP 仅移动 + 近战布尔动作；不提供独立鼠标瞄准（`getAimDirection()` 随投掷回归时再补，见 ADR-003 D12）。已为投掷类预留无冲突键位，避免鼠标/瞄准契约成为幽灵需求。

2. **输入捕获（Input Capture）**

   - 在每个场景的 `create()` 阶段，输入系统注册所有物理按键和手柄监听
   - 每帧在 `update()` 开始时刷新输入状态缓存
   - 手柄自动检测：首次按下任意手柄按钮时激活手柄模式
   - 摇杆死区（Deadzone）：0.15（低于此值视为无输入，防止摇杆漂移）

3. **输入缓冲（Input Buffer）** — 模型见 ADR-003 D13

   - 缓冲窗口：**9 帧**（150ms @60fps；帧为规范单位，见 ADR-001）
   - 玩家按下动作键时，如果当前动作不可执行（如正在攻击动作的硬直帧），输入存入该动作的缓冲槽
   - **每个逻辑动作各持一个独立缓冲槽（容量 1）**；不同动作之间**不共享槽位**。硬直末先按 Dodge 求生、又慌按 Attack 时，二者各入各自槽位、均不被对方挤掉（走位即生死，求生输入不应被覆盖）
   - 同一动作在窗口内重复按下：**新输入覆盖该动作自己的旧槽**（保留最近意图）
   - 当动作变为可执行时（硬直结束），**唯一消费者=玩家控制系统的动作状态机**调用 `consumeBufferedAction(action)` 消费并清空该动作槽（跨动作按各自入槽时刻 FIFO 结算）
   - 移动输入不缓冲（实时响应）
   - **时间源为可注入的单调全局帧时钟**（`IFrameClock.masterFrame`，见 ADR-001），以保证确定性单测，并避免场景本地时钟导致过期输入被误判有效

4. **输入查询接口**

   上层系统通过以下接口查询输入状态：

   ```typescript
   // 冻结的 pull 查询接口（签名不得更改）
   InputManager.isActionDown(action: string): boolean        // 当前帧是否按住
   InputManager.isActionJustPressed(action: string): boolean // 当前帧是否刚按下
   InputManager.isActionJustReleased(action: string): boolean// 当前帧是否刚抬起
   InputManager.getAxisValue(axis: 'horizontal' | 'vertical'): number // 移动轴值 [-1, 1]
   InputManager.getActionHoldFrames(action: string): number  // 该动作自 justPressed 起持续按住的帧数（未按住=0）；供 player-control 派生弹反（见 ADR-003 D15）
   InputManager.consumeBufferedAction(action: string): boolean // 消费该动作缓冲槽；唯一消费者=玩家控制系统（见 ADR-003 D13）

   // 设备契约（additive，见 ADR-006 D31）——不改动上方冻结的 pull API
   InputManager.getActiveDevice(): InputDevice
   InputManager.getBinding(action: string, device?: DeviceKind): Binding // device 默认取活动设备
   InputManager.setDeviceOverride(brand: GamepadBrand | null): void      // 手动手柄品牌覆盖
   // 事件：INPUT_DEVICE_CHANGED { previous, current, cause: 'input-switch' | 'manual-override' | 'disconnect' }
   // 绑定数据驱动，加载自 assets/data/input-bindings.json；MVP 无 setBinding / 运行时重绑定
   ```

5. **输入禁用规则**

   - 当玩家死亡时（Dead 上下文），禁用所有 gameplay 输入，**仅保留 Pause 与 Confirm/Restart**（Confirm/Restart 触发死→立即重开，避免核心循环死锁，见 B5/D19）
   - 当暂停菜单打开时（Paused 上下文，Vertical-Slice 里程碑），禁用所有 gameplay 输入
   - 当对话框显示时（Dialogue 上下文，Alpha 里程碑），禁用攻击/闪避输入，保留移动和拾取（用于触发下一句对话）

### States and Transitions

输入系统维护**输入上下文（Input Context）**状态，控制哪些输入层启用。上下文**按里程碑分级**（见 B5/fix #14）：

| 状态 | 启用的输入层 | 触发条件 | 里程碑 |
|------|------------|---------|--------|
| **Gameplay** | 移动、攻击、格挡、闪避、拾取、暂停 | 默认游戏状态；对话结束；菜单关闭 | **MVP** |
| **Dead** | Pause、Confirm/Restart（触发重开） | 玩家死亡 | **MVP** |
| **Paused** | 仅 UI 导航（方向键、确认、取消）| 按下暂停键 | Vertical-Slice |
| **Menu** | 仅 UI 导航 | 主菜单、章节选择界面 | Vertical-Slice |
| **Dialogue** | 移动、拾取（推进对话）、暂停 | 对话触发 | Alpha（依赖剧情系统 #17）|

**状态转换：**

```
Gameplay ──[Pause]──> Paused ──[Resume]──> Gameplay          (VS)
Gameplay ──[Dialogue Trigger]──> Dialogue ──[Dialogue End]──> Gameplay  (Alpha)
Gameplay ──[Player Death]──> Dead ──[Confirm/Restart]──> Gameplay        (MVP)
Menu ──[Start Game]──> Gameplay                              (VS)
```

- **MVP 上下文集 = Gameplay + Dead**（外加至多极简暂停）；Paused/Menu/Dialogue 及其验收项按里程碑降级标注（见 Acceptance Criteria）。
- 状态切换通过 `InputManager.setContext(context: InputContext)` 方法触发。**暂停/菜单上下文的调用方归 scene-management**（非幽灵「UI 系统」，见 fix #15）；MVP 暂停可归 scene-management 或显式延后（hud-system 明确不担此责）。
- `Dead──[Confirm/Restart]` 的 respawn 归属与 scene-management 协调（保暖重生重置起始武器，见 ADR-004 D19 / ADR-006 §3.1）。

### Interactions with Other Systems

| 依赖系统 | 接口定义 | 数据流向 |
|---------|---------|---------|
| **玩家控制系统** | 玩家控制系统每帧调用 `getAxisValue('horizontal/vertical')` 获取移动输入；调用 `isActionJustPressed('Attack')` 检测攻击触发；**唯一**调用 `consumeBufferedAction(action)` 消费缓冲；调用 `getActionHoldFrames('Block')` 派生弹反 | 玩家控制 → 输入系统（查询/消费）；输入系统 → 玩家控制（返回输入值） |
| **武器系统** | 武器系统调用 `isActionJustPressed('Pickup')` 检测拾取输入 | 武器系统 → 输入系统（查询拾取输入） |
| **战斗系统** | 战斗系统**不消费输入缓冲**（缓冲消费权唯一归玩家控制系统，见 ADR-003 D13）；弹反成败由 combat 在命中瞬间裁决，输入层不参与 | —（无直接输入缓冲耦合） |
| **HUD 系统** | HUD 调用 `getActiveDevice()` + `getBinding('Pickup', device)` 解析拾取字形，订阅 `INPUT_DEVICE_CHANGED` 重渲字形（见 ADR-006 D31） | 输入系统 → HUD（设备/绑定查询 + 事件） |
| **scene-management** | scene-management 调用 `setContext('Paused'/'Menu')` 切换输入上下文；场景切换时触发 `resetInputState()` 清空缓冲与状态 | scene-management ↔ 输入系统（上下文切换、场景复位） |

## Formulas

### 1. 摇杆死区过滤（Deadzone Filter）

`filtered_axis_value = sign(raw_axis_value) · (|raw_axis_value| - deadzone_threshold) / (1 - deadzone_threshold)` （当 |raw_axis_value| > deadzone_threshold 时）

`filtered_axis_value = 0` （当 |raw_axis_value| ≤ deadzone_threshold 时）

**除零守卫：** 当 deadzone_threshold → 1（分母 1 - dz → 0）时，先钳制 dz 到安全域上界（0.25），避免除零。安全域 0.05–0.25 内不会触发此路径，守卫为防御性加固（见评审 B1/D4）。

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| raw_axis_value | raw | float | -1.0 ~ 1.0 | 手柄摇杆原始输入值 |
| deadzone_threshold | dz | float | 0.05 ~ 0.25 | 死区阈值（与旋钮安全域一致）|
| filtered_axis_value | filtered | float | -1.0 ~ 1.0 | 过滤后的轴值 |

**输出范围：** -1.0 到 1.0（`sign(raw)` 保证符号正确、幅值对称，超出死区后重新归一化）

**示例：**
- 原始输入：0.4，死区：0.15
- 计算：sign(0.4)·(0.4 - 0.15) / (1 - 0.15) = 0.25 / 0.85 ≈ **0.294**
- 原始输入：**-0.8**，死区：0.15（负半轴）
- 计算：sign(-0.8)·(0.8 - 0.15) / (1 - 0.15) = -1 · 0.65 / 0.85 ≈ **-0.7647**（方向、幅值均正确）
- 原始输入：0.1，死区：0.15
- 判断：0.1 ≤ 0.15 → 输出 **0**

---

### 2. 输入缓冲过期时间（以帧计）

`is_buffer_valid = (current_frame - buffer_frame) < buffer_window_frames`

时间源为**可注入的单调全局帧时钟**（`IFrameClock.masterFrame`，见 ADR-001），帧为规范单位，保证确定性单测。

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| current_frame | f_now | int | 0 ~ ∞ | 当前主帧计数（单调全局帧时钟）|
| buffer_frame | f_buffer | int | 0 ~ ∞ | 输入缓冲记录时的帧号 |
| buffer_window_frames | window | int | 0 ~ 18 | 缓冲窗口帧数（默认 9 帧 = 150ms@60fps）|

**输出范围：** 布尔值（true = 缓冲有效，false = 已过期）

**示例（有效分支）：**
- 当前帧：60，缓冲帧：55，窗口：9
- 计算：(60 - 55) = 5 < 9 → **true（有效）**

**示例（过期分支）：**
- 当前帧：66，缓冲帧：55，窗口：9
- 计算：(66 - 55) = 11 ≥ 9 → **false（过期）**

**边界：** window = 0 时输入缓冲禁用（任何 f_now - f_buffer ≥ 0 均 false），所有输入须在可执行时精确按下（合法硬核配置）。

---

### 3. 输入延迟预算

`max_input_latency = frame_time × latency_frame_budget`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| frame_time | ft | float | 16.67 | 每帧时间（毫秒，60fps）|
| latency_frame_budget | lfb | int | 1 ~ 2 | 输入延迟帧数预算 |

**输出范围：** 16.67ms（1 帧）到 33.34ms（2 帧）

帧为规范单位（见 ADR-001）；此处 ms 仅用于端到端延迟仪表，属 ADR-001 允许的三个输入/渲染边界换算之一（`ms = frames × 16.6667`）。

**示例：**
- 目标：60 FPS，延迟预算 1 帧
- 计算：16.67 × 1 = **16.67ms**
- 含义：从按键按下到游戏响应，不得超过 1 帧延迟

---

### 4. （已移出）手柄振动强度衰减

手柄振动属**触觉输出**而非输入职责，且原衰减模型数学不合理（`0.9^1` 在 1 秒后仍保留 72% 强度，现实的 200ms 脉冲几乎不衰减）。此公式已移交未来的**触觉/反馈系统**（附录，非 MVP），不与 MVP 输入验收项混读。见评审 RC1 / fix #13。

## Edge Cases

- **If 玩家同时按下多个互斥的移动键（如 W+S 或 A+D）**：后按下的键覆盖先按下的键；若同时抬起，恢复到无输入状态。理由：防止移动轴值相互抵消导致角色静止。

- **If 手柄摇杆和键盘方向键同时输入**：手柄输入优先，忽略键盘输入。理由：玩家主动使用手柄时，键盘输入视为误触。

- **If 同一动作在缓冲窗口内被再次按下**：新输入覆盖该动作**自己**的旧缓冲槽（保留最近意图）。理由：玩家对同一动作的最新意图比早期输入更重要。

- **If 场景切换时输入缓冲队列中仍有未消费的输入**：清空所有动作的缓冲槽。理由：场景切换后游戏状态已变化，旧输入不再有效。

- **If 玩家在硬直状态中连续按下多个不同动作键**：**每个动作各入各自的独立缓冲槽，均保留**（如先 Dodge 后 Attack，二者都缓冲，互不覆盖）。理由：每动作独立单槽策略（ADR-003 D13），求生输入（如 Dodge）不应被后按的其他动作挤掉。

- **If 手柄断开连接时玩家正在移动**：立即切换到键盘输入模式，移动状态重置为静止。理由：设备断开后输入源失效，必须重新输入。

- **If 玩家按住格挡键（Space）**：输入层**只暴露** `isActionDown('Block')` 与 `getActionHoldFrames('Block')`（按住帧数），**不裁定弹反或持续格挡**。弹反/格挡的区分由玩家控制系统依 `parry_window = 6 帧` 派生、combat 在命中瞬间裁决（见 ADR-003 D15）。已删除原「按住 > 200ms = 持续格挡」的输入侧分类边界——输入层看不到敌人攻击落点，无权裁定。

- **If 玩家在 Dead 状态下按下按键**：仅 Pause 与 **Confirm/Restart** 有效（Confirm/Restart 触发死→立即重开），其余 gameplay 输入忽略。理由：死亡状态需保留重开路径以维持核心循环，其余输入无意义（见 B5/D19）。

- **If 输入系统检测到同一物理按键被映射到多个逻辑动作**：使用第一个映射，忽略后续冲突映射，并输出警告日志。理由：防止一个按键触发多个动作的不可预测行为。

- **If 摇杆死区阈值设置为 0**：强制设为最小有效值（0.05），并输出警告。理由：零死区会导致摇杆微小漂移被识别为输入。

- **If 缓冲窗口时长设置为 0**：输入缓冲功能完全禁用，所有输入必须在可执行时精确按下。理由：零窗口等同于无缓冲，是合法配置（硬核模式）。

- **If 玩家在暂停菜单中按下 Esc 键**：关闭暂停菜单，恢复 Gameplay 上下文。理由：Esc 键在菜单中作为"返回"功能。

- **If 输入上下文切换时玩家正按住某个键**：切换后该按键的按住状态不保留，必须重新按下才生效。理由：防止上下文切换前的输入泄漏到新上下文。

## Dependencies

**上游依赖（本系统依赖的系统）：**
- 无 — 输入系统是 Foundation 层，零依赖

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **玩家控制系统** | `getAxisValue('horizontal' / 'vertical')` 获取移动输入<br>`isActionJustPressed('Attack' / 'HeavySlash' / 'DashSlash' / 'Block' / 'Parry' / 'Dodge')` 检测动作触发 | 浮点数（-1 ~ 1）；布尔值 | 硬依赖 — 玩家控制无法在没有输入的情况下运作 |
| **武器系统** | `isActionJustPressed('Pickup')` 检测拾取输入 | 布尔值 | 硬依赖 — 拾取武器需要输入触发 |
| **战斗系统** | `consumeBufferedAction(actionName)` 消费缓冲的攻击输入 | 布尔值（是否有缓冲可消费）| 软依赖 — 输入缓冲是增强功能，战斗系统可不使用 |
| **UI 系统** | `setContext(contextName)` 切换输入上下文<br>`isActionJustPressed('Pause')` 检测暂停输入<br>`getAxisValue('horizontal' / 'vertical')` 菜单导航 | 无返回值（上下文切换）；布尔值；浮点数 | 硬依赖 — UI 导航和暂停功能依赖输入 |
| **场景管理系统** | 场景切换时触发 `resetInputState()` 清空缓冲和状态 | 无返回值 | 软依赖 — 场景切换通知输入系统重置，但非阻塞 |

**接口稳定性承诺：**
- `getAxisValue()` 和 `isActionJustPressed()` 是核心查询接口，一旦定义不得更改签名
- 新增逻辑动作时，只需扩展动作映射表，不影响接口
- 输入上下文枚举可扩展，但现有上下文名称不得重命名

## Tuning Knobs

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **gamepad_deadzone** | 0.15 | 0.05–0.25 | 归一化值 | 手柄摇杆死区阈值 | 摇杆不够灵敏，需要大幅推动才有反应 | 摇杆漂移被误判为输入，角色自动移动 |
| **input_buffer_window** | 150 | 50–300 | 毫秒 | 输入缓冲窗口时长 | 输入过于宽容，玩家乱按也能触发连击 | 输入窗口太严格，需要格斗游戏级精准度 |
| **parry_window** | 100 | 50–200 | 毫秒 | 弹反判定窗口（格挡键按下后多久内算弹反）| 弹反过于简单，失去技巧要求 | 弹反几乎不可能成功，玩家放弃使用 |
| **input_latency_budget** | 1 | 1–2 | 帧数 | 允许的输入延迟帧数 | 输入响应变慢，影响手感 | 无 — 1 帧是最低值 |
| **double_tap_threshold** | 200 | 100–400 | 毫秒 | 双击检测时间窗口（未来扩展）| 意外触发双击动作 | 双击难以触发 |
| **hold_threshold** | 200 | 100–500 | 毫秒 | 按住判定阈值（区分点按和长按）| 长按动作难以触发 | 短按被误判为长按 |

**参数交互：**
- `input_buffer_window` 应大于 `parry_window`，否则弹反缓冲时机会混乱
- `gamepad_deadzone` 和摇杆灵敏度成反比 — 死区越大，需要推动越多
- `input_latency_budget` 为 1 时，输入响应最快；为 2 时允许跨帧输入（对低端设备更友好）

**调试参数（不影响玩法平衡）：**
- `input_debug_overlay`（默认：false）— 显示实时输入状态 HUD
- `log_input_events`（默认：false）— 输出输入事件到控制台

## Acceptance Criteria

**GIVEN** 玩家按下 W 键，**WHEN** 输入系统查询 `getAxisValue('vertical')`，**THEN** 返回 -1.0（向上移动）。

**GIVEN** 玩家按住手柄左摇杆向右（X 轴值 0.8），**WHEN** 死区阈值为 0.15，**THEN** `getAxisValue('horizontal')` 返回约 0.76（经过死区过滤和归一化）。

**GIVEN** 玩家按下 J 键（Attack），**WHEN** 玩家控制系统调用 `isActionJustPressed('Attack')`，**THEN** 返回 true（仅在按下的第一帧）。

**GIVEN** 玩家在攻击硬直期间按下 K 键（HeavySlash），**WHEN** 硬直结束后战斗系统调用 `consumeBufferedAction('HeavySlash')`，**THEN** 返回 true 并清空该缓冲。

**GIVEN** 玩家按下暂停键（Esc），**WHEN** UI 系统调用 `setContext('Paused')`，**THEN** 所有 gameplay 输入被禁用，仅 UI 导航可用。

**GIVEN** 玩家在暂停菜单中按下 W/S 键，**WHEN** 查询 `getAxisValue('vertical')`，**THEN** 返回轴值用于菜单导航（输入上下文正确切换）。

**GIVEN** 玩家同时按下 W 和 S 键，**WHEN** S 键后按下，**THEN** `getAxisValue('vertical')` 返回 1.0（S 键覆盖 W 键）。

**GIVEN** 场景切换发生，**WHEN** 输入系统收到场景切换通知，**THEN** 所有输入缓冲队列被清空。

**GIVEN** 手柄摇杆原始值为 0.1（低于死区 0.15），**WHEN** 查询 `getAxisValue()`，**THEN** 返回 0（死区过滤生效）。

**GIVEN** 玩家按住 Space 键 50ms 后抬起，**WHEN** 战斗系统检测弹反时机，**THEN** 识别为弹反输入（在 parry_window 100ms 内）。

**GIVEN** 玩家按住 Space 键超过 200ms，**WHEN** 战斗系统查询输入类型，**THEN** 识别为持续格挡（不再触发弹反）。

**GIVEN** 输入系统初始化时检测到手柄连接，**WHEN** 玩家按下任意手柄按钮，**THEN** 自动切换到手柄输入模式。

**GIVEN** 输入缓冲窗口为 150ms，玩家在 t=1000ms 按下攻击键，**WHEN** t=1120ms 时战斗系统消费缓冲，**THEN** 缓冲有效（120ms < 150ms）并触发攻击。

**GIVEN** 玩家死亡时输入上下文切换为 Dead，**WHEN** 玩家按下任何非暂停键，**THEN** 输入被忽略（仅暂停键有效）。

**GIVEN** 输入系统每帧处理耗时，**WHEN** 游戏以 60 FPS 运行，**THEN** 输入系统处理耗时 < 0.3ms/帧（< 2% 帧预算）。

## Visual/Audio Requirements

无 — 输入系统是纯技术层，无视觉/音频需求。

调试可视化（开发阶段）：
- 通过 `input_debug_overlay` 参数启用时，显示实时输入状态 HUD
  - 当前输入上下文（Gameplay / Paused / Dialogue / Dead / Menu）
  - 活跃的按键和摇杆状态
  - 输入缓冲队列内容
  - 输入延迟测量（毫秒）

## UI Requirements

无 — 输入系统无直接 UI 需求。

间接 UI 关联：
- 拾取提示 UI 由 HUD 系统负责（响应输入系统的拾取检测）
- 暂停菜单由 UI 系统负责（调用输入系统的上下文切换）
- 未来如需按键重绑定 UI，由 UI 系统实现，输入系统提供配置接口

## Open Questions

无 — 所有设计问题已解决。
