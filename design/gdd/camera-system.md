# 相机系统

> **Status**: Revised — 架构攻坚 2026-07-21
> **Author**: User + Claude Code
> **Last Updated**: 2026-07-21
> **Implements Pillar**: 核心机制支撑（俯视角观察、无锁定战斗需要看清战场）
> **Creative Director Review (CD-GDD-ALIGN)**: CONCERNS (resolved) 2026-07-14 — 2 fixes applied: deadzone reframed as primary stillness mechanism (Rule 6 + AC), player-death camera beat added (Rule 7 + AC); zoom noted as prototyping-only, fairness test recorded in Open Questions
> **Design Review**: NEEDS REVISION 2026-07-20 → revised 2026-07-21（7 项 Blocking + 机械修复施加，ADR 契约传播完成）
>
> **ADR 契约对齐**（人类"全按推荐"拍板 2026-07-21）：
> - **ADR-001 Frame-Clock & Hit-Stop Authority** — 帧为规范单位（60Hz 固定步长），所有时长以整数帧存储；相机跟随/死区在固定逻辑帧推进，高刷屏用 `renderAlpha` 插值（帧率无关）；死亡节拍经 `DeathHold` 冻结源（`hitstop_kill=5` 帧，优先级 DeathHold(100)>KillStill(50)）接线。
> - **ADR-002 Event Bus Ownership & Combat Resolution** — `PLAYER_DIED` 唯一发布者=战斗系统；相机订阅之，不自行判定生死。
> - **ADR-005 Camera Strategy** — 封装 Phaser 内置（`setDeadzone`/`startFollow`/`camera.shake`）；死区×lerp 组合与震动衰减曲线由 Phaser 拥有；方向 look-ahead 作为出屏致死的首要安全边距旋钮；玩家死亡镜头用凝止而非震动（D28）。
> - **ADR-006 Scene, Preload & Input-Device Contract** — 相机 bounds 与生命周期由场景管理系统在 `create()/shutdown()` 驱动。

## Overview

相机系统是《无归》的视野控制引擎，负责在俯视角战斗中呈现玩家所需的战场信息。它使用 Phaser 3 内置的 Scene2D Camera，通过平滑跟随、边界限制、死区控制和镜头震动，让玩家能够观察敌人动作、判断距离、寻找出刀角度。

该系统管理四个核心职责：
1. **跟随控制** — 相机平滑跟随玩家角色，使用可调的 lerp 插值避免生硬的位置锁定
2. **视野管理** — 通过死区（deadzone）让玩家在小范围内移动时相机保持静止，只有接近视野边缘时相机才平移，确保玩家始终能看清周围逼近的威胁
3. **边界限制** — 将相机限制在关卡边界内，防止显示关卡外的空白区域
4. **镜头反馈** — 提供镜头震动（受击、环境机关触发）和战斗节奏的视觉强调

在"没有锁定"的核心机制下，相机不能死死跟住玩家——那样会让玩家看不到从视野边缘接近的敌人。相机必须给予玩家足够的战场视野来观察、判断和决策。同时，美术方向要求"战斗时背景几乎静止，只有人物高速移动"，这意味着相机在战斗中应保持相对稳定，让玩家聚焦于角色的位移和刀光。

相机系统属 **Foundation 层**——不依赖任何 gameplay 逻辑系统（无战斗/AI/物理上游），但其 bounds 与生命周期由场景管理系统在场景创建时注入（见 Dependencies 与 ADR-006）。相机在场景创建时初始化，通过 `CameraController.follow(target)` 绑定跟随目标，通过 `CameraController.shake(tier, duration)` 触发震动反馈（`tier ∈ {strong, medium, weak}`，`duration` 为帧数）。

**技术实现已在架构阶段裁定：见 ADR-005（相机策略：封装 Phaser 内置 vs 自研、帧率无关性、死亡镜头凝止）与 ADR-001（Frame-Clock：帧为规范单位、死亡节拍冻结）。**

## Player Fantasy

相机是大师般的沉稳，是被扩展的感知。

在《无归》中，你没有锁定敌人的辅助——你必须靠自己的眼睛读清每一个角度、每一道缝隙、每一条逼近的路线。相机的克制正是为此服务：由死区维持的稳定画面，让你移动时视野不会猛地晃动。当一个敌人从画面边缘悄然滑入，相机没有惊慌地转向他——正因如此，你看到了他的接近，你活了下来。这种幻想是**像剑术大师一样观察**：从容、完整的空间感知，让生存靠洞察赢得，而非靠反射侥幸。

而当战斗真正开始，相机锁入静止。背景如定格的武侠电影镜头，画面中唯一的运动是你与敌人绕圈寻找破绽的身影。此刻相机不再是在追踪动作，而是在**维持紧张**——它把你与敌人之间的那片空白，变成屏幕上最危险的东西。第一击落下之前，世界归于静默与凝止，而距离最微小的变化，就决定了谁生谁死。

## Detailed Design

### 核心规则 (Core Rules)

**1. 相机跟随（Lerp 平滑跟随）**
- 相机使用 Phaser `camera.startFollow(player, true, lerpX, lerpY)` 跟随玩家角色（跟随组合由 Phaser 拥有，见 ADR-005）
- `roundPixels = true`：**仅**作用于最终渲染取整（保持水墨画面锐利），**不**作用于相机内部亚像素滚动累加值——内部以浮点累加，仅在呈现时取整，避免 lerp 低值下每帧位移 <0.5px 被舍入为 0 而产生约 12px 死带/阶梯抖动
- 探索状态 lerp = 0.1（平滑但响应）；战斗状态 lerp 降低（见规则 6）
- 相机跟随玩家的**物理中心点**（`body.center`，非精灵显示 x/y 左上角）；与玩家控制系统约定此坐标契约，若二者 origin/offset 不同以物理中心为准
- **帧率无关性（见 ADR-001 D1）**：lerp 在**固定 60Hz 逻辑帧**上推进（lerp=0.1 即每逻辑帧逼近 10%），因此 60/120/144Hz 下跟随速度一致、不随刷新率漂移；高刷屏的画面平滑由渲染层 `renderAlpha ∈ [0,1)` 插值呈现，**不**叠加额外 lerp。逻辑状态从不被插值。

**2. 死区（Deadzone）**
- 死区尺寸：`480 × 270` 像素（基于 1280×720 基础分辨率，约屏幕的 37.5%）
- 玩家在死区内移动时，相机保持静止（背景不动）
- 玩家触碰死区边缘时，相机才开始平移，将玩家推回死区内
- 使用 `camera.setDeadzone(480, 270)`
- **组合归属（见 ADR-005 D27）**：死区与 lerp 跟随的合成由 Phaser `setDeadzone` + `startFollow` 内部拥有——本 GDD 不自定义"死区 shift × lerp"的逐帧合成公式（Formula 2 仅描述死区触发的稳态语义，见 Formulas）。相机对死区外的目标以当前 lerp 速率**稳态追回**，而非单帧瞬移。
- **设计意图**：这是"无锁定"支柱的技术保障——稳定画面让玩家读清逼近的敌人

**3. 固定缩放（Fixed Zoom）**
- 缩放级别固定为 `zoom = 1.0`（不使用动态缩放）
- 可视范围：`1280 × 720` 像素世界空间
- 使用 `camera.setZoom(1.0)`，全程不变
- **设计意图**：稳定的视野范围让玩家的距离判断可靠——一击必杀下距离误判即死亡

**4. 相机边界（Camera Bounds）**
- 相机限制在当前关卡边界内：`camera.setBounds(0, 0, levelWidth, levelHeight)`
- 玩家接近关卡边缘时，相机停在边界，不显示关卡外空白
- 边界由关卡系统在场景创建时提供（`levelWidth`, `levelHeight`）
- 若关卡尺寸小于视野（1280×720），相机居中显示整个关卡，不平移

**5. 镜头震动（Camera Shake）**

震动通过公共接口 `CameraController.shake(tier, duration)` 触发（`tier ∈ {strong, medium, weak}`，`duration` 为**帧数**）；内部封装 Phaser `camera.shake(durationMs, intensity)`（衰减曲线由 Phaser 拥有，见 ADR-005 D27），并将 `duration` 帧换算为 ms、`tier` 映射为 intensity：

| 触发时机 | 强度档 | intensity | duration | 峰值偏移 | 说明 |
|---------|--------|-----------|----------|---------|------|
| 斩杀瞬间（一击必杀·**仅敌人之死**） | 强 | 0.006 | 7 帧（~117ms） | ~7.68px | 生死瞬间的冲击，配合音乐戛然而止 |
| 环境机关击中 | 中 | 0.004 | 6 帧（~100ms） | ~5.12px | 滚石/竹刺/落木等命中（MVP 无调用者，见交互表注） |
| 重击/重斩命中 | 弱 | 0.0025 | 5 帧（~83ms） | ~3.2px | 重刀击碎盾牌、重斩命中反馈 |

- **峰值收敛（见 Formula 3）**：峰值偏移 = `intensity × viewport`，并被硬钳到绝对上限 `shake_max_offset_px = 8`px；三档 intensity 已选取使自然峰值 ≤ 8px，与视觉需求"±8px 内"一致。
- **玩家之死不使用震动**（见 Rule 7 与 ADR-005 D28）——强震动是"施加"的暴力，仅用于敌人之死/机关/重击。
- **除零守卫**：`duration < 1` 帧 → 钳为 1 帧并告警，禁止传入 ≤0（见 Edge Cases），避免 Phaser 内部 `t/duration` 除零。
- 震动不改变相机跟随目标，仅叠加**并发位移偏移**（非独立状态，见状态机）
- 多个震动同时触发时，取最高强度档（不叠加，防止画面失控）
- 相机已钳制到关卡边界时，震动偏移在边界内钳制/内缩，避免露出关卡外空白（见 Edge Cases）

**6. 战斗静止规则（Combat Stillness）**
- **主要机制 — 死区（Deadzone）**："战斗时背景几乎静止"的核心保障是死区，而非 lerp。当玩家与敌人在死区（480×270）范围内绕圈周旋时，相机**完全不动**，背景真正静止——这是定格武侠镜头效果的来源。
- **次要机制 — 低 lerp**：当玩家移动超出死区、相机必须平移时，战斗状态将 lerp 从 0.1 降至 0.04，柔化相机启动/停止的瞬态。**注意**：lerp 只影响相机的"滞后量"，不影响持续移动时的速度——玩家持续朝一个方向移动时，相机最终会以玩家速度滚动。持续移动的**稳态滞后** ≈ `deadzone_half + v/k`（死区半宽 240px 基线之上再加 lerp 造成的 `速度 v / lerp k` 滞后量），因此背景的"真正静止"只在死区内成立。稳态滞后应以玩家控制系统的真实移速量化，确保 ≤ 玩家看清逼近威胁的安全反应边距（look-ahead 作为进一步边距，见 ADR-005 D26 与 Tuning）。
- **设计约束**：典型的对决周旋范围应尽量控制在死区尺寸（480×270 @ zoom 1.0）内，以保证美术方向"背景几乎静止"在最激烈的贴身战中依然成立。若某场战斗的走位范围远大于死区，背景将随之滚动——这是需要关卡/战斗设计规避的情况。
- 战斗结束（无激活敌人）后，lerp 恢复至 0.1
- **非完全锁定**：仍保留极低 lerp，避免玩家走到画面边缘看不到自己

**7. 玩家死亡镜头（Player Death Beat）**（接线见 ADR-001 D3 / ADR-002 / ADR-005 D28）
- 核心支柱是"一刀生一刀**死**"——敌人之死有强震动 + 音乐戛然而止的完整分量，玩家之死也必须获得同等的镜头语言，形成"谁生谁死"的残酷对称。
- **触发接线**：相机订阅 `PLAYER_DIED` 事件（**唯一发布者=战斗系统**，见 ADR-002），回调 `playDeathBeat()` 触发桩，进入 `DeathHold` 相机状态。相机**不自行判定生死**。
- **命中停顿（hitstop）经冻结源接线（见 ADR-001 D3）**：`PLAYER_DIED` 触发 `DeathController` 推入 `DeathHold` 冻结源（`scope: WORLD_VISUAL`，`entityIds:[player]`，`priority:100`，`expiresAtMasterFrame = M + hitstop_kill(5)`）。冻结期间 `worldVisualFrozen()` 为真，相机与世界视觉一同凝止 **5 帧**（`hitstop_kill=5`，注册表权威，~83ms）。冻结优先级 **DeathHold(100) > KillStill(50)**——玩家同帧死亡时 DeathHold 覆盖任何进行中的斩杀冻结。
- hitstop 释放后，相机保持在死亡位置短暂停留 `death_hold_frames`（默认 24 帧，~400ms，入调参表），随后**通过回调/事件通知场景管理系统**（`onDeathHoldComplete` → 场景管理拥有 death→retry 转场，见 ADR-006），即时硬切回战场。
- 死亡镜头**不使用**震动（见 ADR-005 D28：震动是"施加"的暴力；死亡是"承受"的暴力，用凝止而非晃动表达；玩家死与敌死的对称为"分量对称 + 施加/承受的诗意区分"，AC-HD-10 已放宽为"除 shake 外全节拍逐项对称"）。
- 此镜头节拍与场景管理系统的 death→retry 保暖切换协调：停留结束后即时硬切回战场（见 ADR-006 保暖重生，`T_preload=0`）。

### 状态与转换 (States and Transitions)

| 状态 | 描述 | lerp 值 | 触发进入条件 |
|------|------|---------|-------------|
| **Following** | 探索状态，平滑跟随 | 0.1 | 默认；战斗结束；场景加载完成 |
| **Combat-Stable** | 战斗静止，缓慢跟随 | 0.04 | 附近有激活敌人 |
| **DeathHold** | 玩家死亡凝止 + 停留 | 冻结（不跟随） | 收到 `PLAYER_DIED`（见 Rule 7 / ADR-001 D3） |
| **Resetting** | 场景切换重置 | N/A | 场景管理系统触发 |

> **注**：**震动（Shaking）不是 FSM 状态**，而是叠加在当前跟随状态之上的**并发位移偏移分量**（见 Rule 5）——它与 Following/Combat-Stable/DeathHold 正交，不改变底层跟随状态，故已从状态表移除。

**状态转换：**

```
Following ──[敌人激活]──→ Combat-Stable ──[敌人清空]──→ Following
任意跟随状态 ──[PLAYER_DIED]──→ DeathHold ──[停留结束回调]──→ (通知场景管理硬切)
任意状态 ──[场景切换]──→ Resetting ──[新场景 create]──→ Following
（震动作为并发偏移分量叠加于以上任意状态，不产生状态转换）
```

- 震动是并发偏移分量，叠加于当前跟随状态之上（不改变 Following / Combat-Stable / DeathHold）
- DeathHold 期间 `worldVisualFrozen()` 为真，相机凝止不跟随、不接受新震动（玩家之死无震动，见 Rule 7）
- 斩杀清最后一敌时若同帧发生"强震动 + 战斗退出"：震动作为并发分量继续播放至结束，底层跟随状态按 `combat_mode_cooldown` 从 Combat-Stable 恢复至 Following（震动不截断，二者正交）
- Resetting 时清除跟随目标、重置缩放、重新设置边界、清除任何进行中的震动偏移

### 与其他系统的交互 (Interactions with Other Systems)

| 系统 | 接口定义 | 数据流向 |
|------|---------|---------|
| **场景管理系统** | 场景 `create()` 时调用 `CameraController.init(bounds)` 设置边界；`shutdown()` 时相机随场景销毁重置；相机死亡停留结束回调 `onDeathHoldComplete` 通知场景管理触发 death→retry 硬切（见 ADR-006） | 场景管理 ↔ 相机（初始化/重置/死亡切换通知） |
| **玩家控制系统** | 场景创建时调用 `CameraController.follow(player)` 绑定跟随目标（物理中心坐标契约） | 玩家控制 → 相机（跟随目标） |
| **战斗系统** | 附近敌人激活/清空时调用 `CameraController.setCombatMode(bool)` 切换 lerp；斩杀/重击时调用 `CameraController.shake(tier, duration)`（`tier ∈ {strong, weak}`）；相机订阅战斗发布的 `PLAYER_DIED`（唯一发布者=战斗，见 ADR-002）触发死亡镜头。斩杀"同帧震动 + 音乐戛然而止 + 刀光"由战斗系统发单一事件、相机/音频/VFX 共同订阅以保证同帧（见 ADR-002） | 战斗系统 → 相机（战斗模式、震动、死亡事件） |
| **环境机关系统**（VS 后置） | 机关击中实体时调用 `CameraController.shake('medium', duration)` 震动。**MVP 无调用者**——机关系统属 Vertical Slice 层、未进 MV 十系统；`medium` 档在 MVP 无调用者，标注为 MVP 边界暂缓 | 机关系统 → 相机（震动） |

> **注（bounds 来源，见 ADR-006 与 Dependencies）**：MVP 相机边界由**已存在的场景管理系统**在 `init(bounds)` 唯一提供；关卡系统对 bounds 的提供是 VS 后置注记，非 MVP 硬依赖。

## Formulas

### 1. 相机 Lerp 平滑跟随

`camera_pos_new = camera_pos + (target_pos - camera_pos) × lerp`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| camera_pos | C | float(x,y) | 0–关卡尺寸 | 相机当前位置 |
| target_pos | T | float(x,y) | 0–关卡尺寸 | 玩家目标位置 |
| lerp | L | float | 有效钳制域 [0.01, 1.0]；操作范围 0.02–0.2（战斗默认 0.04，探索默认 0.1） | 插值系数（低=滞后大/静止，高=跟随快） |

**输出范围：** 相机逐帧逼近目标；lerp=1 立即到位，lerp→0 几乎不动。**lerp 在固定 60Hz 逻辑帧上推进（见 ADR-001 D1）**，因此每帧逼近比例与刷新率无关；渲染层用 `renderAlpha` 插值平滑，不叠加额外 lerp。`lerp` 越界一律钳到 `[0.01, 1.0]`（含负值，见 Edge Cases）。

**示例：**
- 相机 (100, 100)，玩家 (200, 100)，lerp=0.1
- 新位置 = 100 + (200-100)×0.1 = **110**（本帧移动 10px，逐帧逼近）
- 战斗中 lerp=0.04：100 + 100×0.04 = **104**（移动更慢，背景趋于静止）

---

### 2. 死区平移触发

> **组合归属（见 ADR-005 D27）**：本公式仅描述死区**触发**的稳态语义（目标在死区内 → 不平移；超出 → 以当前 lerp 速率稳态追回）。死区 shift 与 lerp 的逐帧合成**由 Phaser `setDeadzone` + `startFollow` 拥有**，本 GDD 不再自定义合成主公式。`camera_shift` 是"目标超出死区的越界量"，用于推理稳态，而非逐帧瞬移指令。

`camera_shift = max(0, |player_screen_pos - center| - deadzone_half)`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| player_screen_pos | P | float | 0–视野尺寸 | 玩家在屏幕上的位置 |
| center | Ctr | float | 640/360 | 屏幕中心（1280×720的一半） |
| deadzone_half | D/2 | float | 240/135 | 死区半宽/半高（480/270的一半） |
| camera_shift | S | float | 横 0–400 / 纵 0–225 | 目标超出死区的越界量（受视野钳制：`viewport_half − deadzone_half`，横 640−240=400 / 纵 360−135=225） |

**输出范围：** 玩家在死区内 → shift=0（相机不动）；超出死区 → shift>0，相机以当前 lerp 速率**稳态追回**（非单帧瞬移）。上限受视野钳制：一旦目标越界量达 `viewport_half − deadzone_half`，相机将碰到边界钳制（Formula 4）。`max(0, …)` 守卫保证 shift 非负。

**示例：**
- 玩家距中心 200px，死区半宽 240px：max(0, 200-240) = **0**（死区内，相机不动）
- 玩家距中心 300px，死区半宽 240px：max(0, 300-240) = **60**（相机平移 60px 追回）

---

### 3. 镜头震动衰减

> **实现归属（见 ADR-005 D27）**：震动封装 Phaser `camera.shake(durationMs, intensity)`，**衰减曲线由 Phaser 内部拥有**。下式为该效果的**模型**（用于约束峰值与推理，非自研实现）。峰值偏移被硬钳到 `shake_max_offset_px`（默认 8px），使"±8px 内"的视觉需求与公式峰值一致。

`shake_offset = min(base_intensity × viewport_size, shake_max_offset_px) × (remaining_frames / duration_frames) × random(-1, 1)`

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| base_intensity | I | float | 0.002–0.008（强 0.006/中 0.004/弱 0.0025） | 震动强度档（Phaser intensity = 视野比例） |
| viewport_size | V | float | 1280/720 | 视野尺寸（用于换算像素） |
| shake_max_offset_px | S_max | float | 4–12（默认 8） | 峰值偏移绝对上限（px），硬钳，兼作边界内缩安全阈 |
| remaining_frames | t_r | int | 0–duration_frames | 剩余震动帧数（Phaser 内部维护） |
| duration_frames | dur | int | ≥1（强 7/中 6/弱 5） | 总震动时长（**帧**，见 ADR-001；换算 ms 传 Phaser） |
| shake_offset | — | float | −8–8（钳制后） | 本帧震动偏移 |

**输出范围：** 峰值 = `min(intensity × viewport, shake_max_offset_px)`，随时间衰减至 0，被钳在 ±8px 内。**除零守卫**：`duration_frames < 1` → 钳为 1 帧并告警（禁止 ≤0 传入，防 Phaser 内部 `t/duration` 除零 → NaN → 整屏渲染崩坏）。

**示例（峰值帧 t_r = dur，展示真实峰值）：**
- 强震动 intensity=0.006，视野宽 1280，峰值帧 remaining=duration（比值 1.0）
- 未钳峰值 = 0.006 × 1280 = 7.68px；钳制 = min(7.68, 8) = **7.68px**
- offset = 7.68 × 1.0 × random(-1,1) = **±7.68px**（≤ ±8px 视觉预算，随后逐帧衰减至 0）
- 对照：若误用旧强档 intensity=0.012，未钳峰值 15.36px 将被 `shake_max_offset_px=8` 钳到 **±8px**（守卫兜底）

---

### 4. 相机边界钳制

显式分支（修正小关卡反转钳制自相矛盾，见评审 Blocking 1）：

```
if level_size ≤ viewport_size:           # 关卡不大于视野
    camera_pos = level_size / 2          # 固定居中，禁用平移（不 clamp）
else:
    camera_pos_clamped = clamp(camera_pos, viewport_half, level_size − viewport_half)
```

其中 `viewport_half = viewport_size / (2 × zoom)`（参数化，避免原型 zoom 0.8–1.5 下用固定 640/360 误钳）。

**变量：**
| Variable | Symbol | Type | Range | Description |
|----------|--------|------|-------|-------------|
| camera_pos | C | float | 0–关卡尺寸 | 相机中心目标位置 |
| viewport_size | Vs | float | 1280/720 | 视野宽/高（zoom=1.0 时） |
| zoom | Z | float | 0.8–1.5（发布锁定 1.0） | 缩放级别 |
| viewport_half | V/2 | float | `viewport_size/(2×zoom)`（zoom=1.0 时 640/360） | 视野半宽/半高 |
| level_size | Lv | float | >0 | 关卡宽/高（可小于视野） |

**输出范围：** `level_size > viewport_size` 时相机中心被钳制，视野边缘不超出关卡；`level_size ≤ viewport_size` 时相机固定居中于 `level_size/2`，禁平移（**不再进入 clamp**，避免 `clamp(C,640,360)` 下界>上界返回 360 的反转 bug）。

**示例：**
- 关卡宽 2000 > 视野 1280，viewport_half 640，相机目标 x=1800
- clamp(1800, 640, 2000-640) = clamp(1800, 640, 1360) = **1360**（相机停在边界，不露出关卡外）
- 关卡宽 1000 < 视野 1280：走固定居中分支 → 相机居中于 **500**，显示整个关卡，禁平移（与 Rule 4 / Edge Case / AC 一致）

## Edge Cases

- **If 跟随目标（玩家）被销毁（死亡）**：相机停止跟随，停在当前位置，等待场景切换到 death 场景。理由：跟随一个已销毁对象会导致空引用崩溃。

- **If 关卡尺寸小于视野（1280×720）**：相机居中显示整个关卡，禁用平移，边界钳制退化为固定居中。理由：小关卡不应有可移动的相机死区。

- **If 玩家瞬间传送到远处（如场景切换后重生）**：相机立即跳转到目标位置（跳过 lerp），避免长距离平滑滑动。**阈值化 + 显式接口（见评审 rec3）**：当单帧目标位移 > `teleport_snap_threshold`（默认 640px，= viewport_half）时判定为传送。**优先由玩家控制/场景管理在重生时显式调用 `CameraController.snapToTarget()` / `recenter()`**（比魔法距离检测更干净可测），内部用 `camera.centerOn(target)` 强制对齐。理由：重生时的长距离滑动会让玩家眩晕且看不清战场。

- **If 震动 `duration ≤ 0`（或 < 1 帧）**：钳为 1 帧并输出警告，绝不以 ≤0 传入 Phaser。理由：`duration=0` 会使 Phaser 内部 `remaining/duration` 除零 → NaN → 整屏渲染崩坏（Formula 3 守卫）。

- **If 震动触发时相机已钳制到关卡边界**：震动偏移在边界内钳制，或边界处将最大震幅内缩 `shake_max_offset_px`，绝不把视野推出关卡边缘闪出空白（见评审 rec4）。理由：水墨风 + 贴墙斩杀下露出关卡外空白尤其突兀，正是边界要防的。

- **If 多个震动在同一帧触发（斩杀 + 环境机关）**：取最高强度档（强 0.006），忽略其余，不叠加。理由：叠加震动会导致画面剧烈失控。

- **If 震动进行中场景切换**：立即清除震动偏移，相机随场景重置。理由：残留震动会泄漏到新场景。

- **If 死区尺寸设置为大于视野尺寸**：强制钳制死区为视野尺寸的 80%（1024×576），输出警告日志。理由：死区超过视野会导致相机永不平移，玩家可走出屏幕。

- **If lerp 值越界（=0、<0 或 >1）**：一律钳到有效域 `[0.01, 1.0]` 并输出警告。`lerp≤0`（含负值）会使相机永远停在初始位置或**发散**；`lerp>1` 会导致相机过冲抖动。理由：统一守卫覆盖负值缺口（此前仅处理 =0 与 >1）。

- **If 战斗状态与探索状态在同一帧频繁切换（敌人反复进出激活范围）**：lerp 切换加入 0.5 秒冷却，防止相机速度抖动。理由：频繁切换 lerp 会产生视觉上的忽快忽慢。

- **If 玩家在关卡边角（相机已钳制到边界）时移动**：玩家可在死区外自由移动直到屏幕边缘，相机不再平移。理由：边界处相机无法继续跟随，玩家须能走到屏幕角落。

- **If 关卡边界数据缺失（关卡系统未提供尺寸）**：使用默认边界（视野尺寸 1280×720），相机固定居中，输出警告。理由：缺失边界不应导致崩溃，退化为静态相机。

- **If 震动强度档传入未知值（非 strong/medium/weak）**：使用中等档（0.004）并警告。理由：未知强度不应中断震动反馈。

## Dependencies

**上游依赖（本系统依赖的系统）：**
- 无 — 相机系统是 Foundation 层，零依赖。在场景创建时初始化。

**下游依赖（依赖本系统的系统）：**

| 系统 | 依赖接口 | 数据类型 | 依赖性质 |
|------|---------|---------|---------|
| **场景管理系统** | 场景 `create()` 调用 `CameraController.init(bounds)`；`shutdown()` 时相机重置 | 边界对象；无返回值 | 硬依赖 — 相机生命周期绑定场景 |
| **玩家控制系统** | 调用 `CameraController.follow(player)` 绑定跟随目标 | 玩家 transform 引用 | 硬依赖 — 相机必须有跟随目标 |
| **战斗系统** | `setCombatMode(bool)` 切换 lerp；`shake('strong'/'weak', duration)` 触发震动 | 布尔；字符串+数值 | 软依赖 — 战斗增强反馈，相机可独立运作 |
| **环境机关系统** | `shake('medium', 100)` 机关命中震动 | 字符串+数值 | 软依赖 — 震动是增强反馈 |
| **关卡系统** | 提供 `levelWidth`, `levelHeight` 用于相机边界 | 数值 | 硬依赖 — 边界数据必需（缺失时用默认值） |

**接口稳定性承诺：**
- `follow(target)`、`init(bounds)`、`shake(tier, duration)`、`setCombatMode(bool)` 是核心接口，签名一旦定义不得更改
- 震动强度档枚举（strong/medium/weak）可扩展，但现有档位不得重命名

**双向一致性检查：**
- 场景管理系统 GDD 依赖表已补充相机系统的双向引用 ✓（`/consistency-check` 2026-07-14 修复）
- 相机在场景切换时重置，与场景管理系统的 `shutdown()` 协议一致 ✓

## Tuning Knobs

| 参数名称 | 默认值 | 安全范围 | 单位 | 影响 | 设置过高的后果 | 设置过低的后果 |
|---------|--------|---------|------|------|---------------|---------------|
| **follow_lerp_explore** | 0.1 | 0.05–0.2 | 系数 | 探索时相机跟随速度 | 相机猛烈跟随，画面抖动 | 相机迟钝，玩家易走出视野 |
| **follow_lerp_combat** | 0.04 | 0.02–0.08 | 系数 | 战斗时相机跟随速度 | 背景不够静止，破坏美术风格 | 相机几乎不动，玩家可能走出屏幕 |
| **deadzone_width** | 480 | 320–800 | 像素 | 死区宽度 | 相机太晚平移，威胁进入过近 | 相机频繁平移，画面不稳 |
| **deadzone_height** | 270 | 180–450 | 像素 | 死区高度 | 同上（垂直方向） | 同上（垂直方向） |
| **camera_zoom** | 1.0 | 0.8–1.5 | 倍数 | 固定缩放级别（**发布锁定 1.0**，范围仅供原型调试） | 视野太窄，看不到接近的敌人 | 视野太宽，角色太小难辨 |
| **shake_intensity_strong** | 0.012 | 0.008–0.02 | 系数 | 斩杀震动强度 | 画面剧烈晃动致眩晕 | 斩杀冲击感不足 |
| **shake_intensity_medium** | 0.008 | 0.005–0.015 | 系数 | 机关震动强度 | 机关反馈过强 | 机关命中无感 |
| **shake_intensity_weak** | 0.005 | 0.003–0.01 | 系数 | 重击震动强度 | 重击反馈过度 | 重击无打击感 |
| **combat_mode_cooldown** | 500 | 200–1000 | 毫秒 | lerp 切换冷却 | 战斗结束后相机迟迟不恢复 | 敌人进出时相机速度抖动 |

**参数交互：**
- `follow_lerp_combat` 应显著小于 `follow_lerp_explore`，否则战斗静止效果不明显
- `deadzone_width/height` 应小于视野尺寸（1280×720），否则相机永不平移
- `camera_zoom` 改变会影响死区的有效像素范围（缩放后死区视觉大小改变）
- 三档 `shake_intensity` 应保持 强 > 中 > 弱 的递减关系

**调试参数（不影响玩法平衡）：**
- `show_deadzone_overlay`（默认：false）— 显示死区边框
- `show_camera_bounds`（默认：false）— 显示相机边界框
- `log_camera_state`（默认：false）— 记录相机状态切换（Following/Combat-Stable/Shaking）

## Visual/Audio Requirements

相机系统本身不产生美术资源，但其行为直接塑造视觉体验：

**视觉需求：**
- **战斗静止感**：低 lerp（0.04）配合静止背景，营造"定格武侠电影镜头"效果。背景元素（山水、留白）在战斗中应保持相对静止，只有角色高速移动
- **镜头震动的水墨表现**：斩杀瞬间的强震动应配合视觉效果系统的"血液粒子/刀光"，形成综合冲击。震动方向随机，但幅度受控（±8px 内）
- **死区无可见边框**：正式游戏中死区不可见（仅调试模式显示），玩家只感知到"相机稳定"而非看到边界
- **像素对齐**：`roundPixels=true` 确保水墨线条锐利，无亚像素模糊

**音频协调需求：**
- **斩杀震动 + 音乐戛然而止**：镜头强震动应与音频系统的"音乐戛然而止，只剩刀鸣"精确同步（同一帧触发）
- **重击震动 + 打击音效**：弱震动配合刀刃碰撞音效，增强打击感

> **注**：具体粒子、刀光、血液的视觉规格由视觉效果系统 GDD 定义；音效规格由音频系统 GDD 定义。相机仅负责震动的时机和幅度。

## UI Requirements

相机系统无直接 UI，但影响 HUD 定位：

- **HUD 固定于屏幕空间**：武器耐久、操作提示等 HUD 元素固定在屏幕坐标（不受相机平移影响），由 HUD 系统使用独立的 UI 相机层（`scene.cameras.add`）渲染
- **相机震动不影响 HUD**：镜头震动仅作用于世界空间相机，HUD 层不震动（避免耐久条抖动难以阅读）

> **注**：HUD 布局由 HUD 系统 GDD 定义，相机系统仅提供"世界相机 / UI 相机分离"的架构约束。

## Acceptance Criteria

**相机跟随：**

**GIVEN** 相机绑定玩家为跟随目标，**WHEN** 玩家移动，**THEN** 相机以 lerp=0.1 平滑逼近玩家位置（探索状态）。

**GIVEN** 相机 (100,100)、玩家 (200,100)、lerp=0.1，**WHEN** 执行一帧跟随，**THEN** 相机新位置为 (110,100)。

**死区：**

**GIVEN** 玩家距屏幕中心 200px（死区半宽 240px），**WHEN** 死区检查执行，**THEN** camera_shift=0，相机保持静止。

**GIVEN** 玩家距屏幕中心 300px（死区半宽 240px），**WHEN** 死区检查执行，**THEN** camera_shift=60，相机平移 60px 将玩家追回死区。

**固定缩放：**

**GIVEN** 游戏运行中，**WHEN** 查询相机缩放，**THEN** zoom 恒定为 1.0，全程不变（无动态缩放）。

**相机边界：**

**GIVEN** 关卡宽 2000、视野半宽 640、相机目标 x=1800，**WHEN** 边界钳制执行，**THEN** 相机 x 被钳制为 1360，视野不露出关卡外。

**GIVEN** 关卡宽 1000（小于视野 1280），**WHEN** 相机初始化，**THEN** 相机居中于 500，显示整个关卡，禁用平移。

**镜头震动：**

**GIVEN** 玩家斩杀敌人，**WHEN** 触发 `shake('strong', 120)`，**THEN** 相机震动 intensity=0.012，持续 120ms 后归零。

**GIVEN** 同一帧触发斩杀 + 环境机关震动，**WHEN** 震动处理，**THEN** 取最高强度档（0.012），不叠加。

**GIVEN** 震动进行中场景切换，**WHEN** 场景 shutdown，**THEN** 震动偏移立即清除，无残留泄漏到新场景。

**战斗静止：**

**GIVEN** 玩家附近有敌人激活，**WHEN** 战斗系统调用 `setCombatMode(true)`，**THEN** 相机 lerp 从 0.1 降至 0.04，柔化平移瞬态。

**GIVEN** 玩家与敌人在死区（480×270）范围内周旋，**WHEN** 双方走位不超出死区，**THEN** 相机完全不动，背景真正静止（美术方向"背景几乎静止"达成）。

**GIVEN** 典型对决的周旋范围，**WHEN** 在 zoom 1.0 下测量走位足迹，**THEN** 足迹应落在 480×270 死区内（可测试的美术方向保证）。

**GIVEN** 敌人反复进出激活范围，**WHEN** lerp 频繁切换，**THEN** 切换受 500ms 冷却限制，相机速度不抖动。

**玩家死亡镜头：**

**GIVEN** 玩家被斩杀，**WHEN** 死亡瞬间触发，**THEN** 相机冻结 80–120ms（hitstop），停留约 400ms 后切换到 death 场景，全程无震动。

**边界情况：**

**GIVEN** 玩家（跟随目标）被销毁，**WHEN** 相机更新，**THEN** 相机停在当前位置不崩溃，等待场景切换。

**GIVEN** 玩家瞬间传送（重生），**WHEN** 相机检测到长距离位移，**THEN** 相机立即 centerOn 目标（跳过 lerp），无长距离滑动。

**GIVEN** 关卡边界数据缺失，**WHEN** 相机初始化，**THEN** 使用默认边界 1280×720，相机居中，输出警告，不崩溃。

**性能：**

**GIVEN** 相机每帧更新（跟随+边界+震动），**WHEN** 游戏 60 FPS 运行，**THEN** 相机系统处理耗时 < 0.2ms/帧（< 1.2% 帧预算）。

## Open Questions

| 问题 | 负责人 | 目标解决时间 |
|------|--------|-------------|
| 战斗状态的判定标准是什么（"附近有敌人激活"的具体范围/条件）？ | 战斗系统设计 | 战斗系统 GDD 阶段 |
| 斩杀瞬间是否需要短暂的命中停顿（hitstop）配合震动？ | 战斗系统 / 视觉效果系统 | 视觉效果系统 GDD 阶段 |
| Boss 战是否需要特殊相机行为（如镜像战 Boss 的取景）？ | Boss 系统设计 | Boss 系统 GDD 阶段（Vertical Slice） |
| 关卡系统的相机边界如何与地图分块预加载协调？ | 关卡系统设计 | 关卡系统 GDD 阶段 |
| **无预警死亡的公平性**：静止相机 + 仅跟随玩家意味着敌人可能从盲区边缘进入并致命一击。需测试死区边距是否给出足够反应帧，让死亡感觉是"我判断失误"而非"我根本没看到"。 | 战斗系统 / 关卡设计 | 战斗系统 GDD 阶段（玩测验证） |
| 玩家死亡镜头的 hitstop 时长与停留时间的精确调优（80–120ms / 400ms 是初始值）。 | 视觉效果系统 / 战斗系统 | 垂直切片玩测阶段 |
