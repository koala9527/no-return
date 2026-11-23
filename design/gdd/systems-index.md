# Systems Index — 《无归》

> **阅读提示（2026-11-13）：本页主要记录设计规划和 2026 年 7 月的评审状态，不是当前实现完成率。**
> 代码现已有第一章六段、24 场的可通关切片，接入心诀组合和三处可选彩蛋；其余五章仍为原型。最新核对见[项目现状](../../docs/PROJECT_STATUS.md)。下方旧百分比与“下一步”作为历史记录保留。

十关小说改编的路线、四十位 Boss 和心诀卡面见[十关改编规格](campaign-ten-chapters.md)，实施依赖与验收见[十关重构计划](../../tasks/campaign-refactor/plan.md)。

2026-11-20 已按计划启动多智能体实施，[本轮执行与证据](../../tasks/campaign-refactor/execution-2026-11-20.md)分别记录基线、数据契约和地图工具状态。[十章统一水墨地图](../validation/ink-maps-2026-11-20/README.md)是地图生成验证输出；生成、切片、高清化和游戏内实测各自验收。

**游戏类型：** 武侠动作 / 一击必杀 / 俯视角
**引擎：** Phaser 3 (TypeScript)
**核心卖点：** 一刀生一刀死 + 武器会损坏 + 环境即武器

---

## 系统枚举

| # | 系统名称 | 分类 | 层级 | 优先级 | 状态 |
|---|---------|------|------|--------|------|
| 1 | 碰撞检测系统 | Foundation | Foundation | MVP | Revised |
| 2 | 输入系统 | Foundation | Foundation | MVP | Revised |
| 3 | 场景管理系统 | Foundation | Foundation | MVP | Revised |
| 4 | 相机系统 | Foundation | Foundation | MVP | Revised |
| 5 | 武器系统 | Combat | Core | MVP | Revised |
| 6 | 战斗系统 | Combat | Core | MVP | Revised |
| 7 | 玩家控制系统 | Player | Core | MVP | Revised |
| 8 | 动画系统 | Presentation | Core | MVP | Revised |
| 9 | 敌人 AI 系统 | Combat | Core | MVP | Revised |
| 10 | HUD 系统 | UI | Presentation | MVP | Revised |
| 11 | 环境机关系统 | Combat | Core | Vertical Slice | Not Started |
| 12 | Boss 系统 | Combat | Feature | Vertical Slice | Not Started |
| 13 | 视觉效果系统 | Presentation | Presentation | Vertical Slice | Not Started |
| 14 | 音频系统 | Presentation | Presentation | Vertical Slice | Not Started |
| 15 | 关卡系统 | Level | Feature | Vertical Slice | Not Started |
| 16 | UI 系统 | UI | Presentation | Vertical Slice | Not Started |
| 17 | 剧情系统 | Narrative | Feature | Alpha | Not Started |
| 18 | 存档系统 | Meta | Feature | Alpha | Not Started |
| 19 | 结局分支系统 | Narrative | Presentation | Alpha | Not Started |
| 20 | 教学系统 | Meta | Polish | Full Vision | Not Started |

---

## 依赖映射

### Foundation（基础层）— 零依赖
- **碰撞检测系统** — AABB/圆形碰撞、分层检测
- **输入系统** — 键盘/手柄输入、按键映射
- **场景管理系统** — 场景加载、切换、资源管理
- **相机系统** — 俯视角相机、跟随玩家、边界限制

### Core（核心层）
- **武器系统** ← 输入系统
  - 武器耐久、武器类型（长刀/短刀/双刀/长枪/重刀）、切换、拾取
- **战斗系统** ← 玩家控制系统、武器系统、碰撞检测系统
  - 一击必杀核心逻辑、攻击判定、伤害计算
- **玩家控制系统** ← 输入系统、碰撞检测系统
  - 移动、普通攻击、重斩、冲刺斩、格挡、弹反、闪避
- **动画系统** ← 玩家控制系统、武器系统
  - 角色动画、武器动画、受击/死亡动画
- **敌人 AI 系统** ← 碰撞检测系统、战斗系统
  - 敌人行为树、攻击模式、距离判断
- **环境机关系统** ← 碰撞检测系统、战斗系统
  - 悬崖、滚石、火海、竹刺、毒沼、冰面等致命环境

### Feature（功能层）
- **Boss 系统** ← 敌人 AI 系统、战斗系统、武器系统
  - Boss 特殊机制（剑圣连续拔刀、刀鬼耐久、机关师、武林盟主镜像）
- **关卡系统** ← 场景管理系统、敌人 AI 系统、环境机关系统、Boss 系统
  - 6 个章节的关卡数据、敌人配置、场景布局
- **剧情系统** ← 关卡系统
  - 对话触发、剧情推进、过场动画
- **存档系统** ← 关卡系统、剧情系统
  - 进度保存、章节解锁、结局记录

### Presentation（表现层）
- **HUD 系统** ← 武器系统、玩家控制系统
  - 武器耐久显示、操作提示
- **UI 系统** ← 场景管理系统、存档系统
  - 主菜单、暂停菜单、章节选择、设置界面
- **视觉效果系统** ← 战斗系统、动画系统
  - 水墨风格渲染、血液粒子、刀光特效、慢动作
- **音频系统** ← 战斗系统、剧情系统
  - 背景音乐（古琴、笛子、二胡）、音效（刀鸣、击打）、Boss 战京剧锣鼓
- **结局分支系统** ← 剧情系统、存档系统
  - 三个结局的触发条件、结局播放

### Polish（打磨层）
- **教学系统** ← UI 系统、玩家控制系统、战斗系统
  - 操作教学、机制引导

---

## 推荐设计顺序

依赖优先 + 优先级排序：

### MVP（最小可玩版本）
1. **碰撞检测系统**（Foundation，瓶颈 — 7 个系统依赖）
2. **输入系统**（Foundation）
3. **场景管理系统**（Foundation）
4. **相机系统**（Foundation）
5. **武器系统**（Core，核心卖点 — 武器会损坏）
6. **战斗系统**（Core，核心卖点 — 一击必杀）
7. **玩家控制系统**（Core）
8. **动画系统**（Core）
9. **敌人 AI 系统**（Core）
10. **HUD 系统**（Presentation — 武器耐久可视化）

### Vertical Slice（第一章完整体验）
11. **环境机关系统**（Core，核心卖点 — 环境即武器）
12. **Boss 系统**（Feature — 师兄战）
13. **视觉效果系统**（Presentation — 水墨风格）
14. **音频系统**（Presentation — 音乐戛然而止）
15. **关卡系统**（Feature — 第一章《血夜》）
16. **UI 系统**（Presentation — 主菜单、暂停）

### Alpha（6 章完整体验）
17. **剧情系统**（Feature — 章节推进）
18. **存档系统**（Feature — 进度保存）
19. **结局分支系统**（Presentation — 三个结局）

### Full Vision（打磨）
20. **教学系统**（Polish — 新手引导）

---

## 高风险系统

| 系统 | 风险类型 | 缓解措施 |
|------|---------|---------|
| 碰撞检测系统 | 瓶颈 — 7 个系统依赖 | 优先设计，保证接口稳定 |
| 战斗系统 | 核心机制 — 一击必杀平衡难度 | 早期原型验证，充分测试 |
| 武器系统 | 核心卖点 — 耐久机制可能过于惩罚 | 可调参数暴露，玩测迭代 |
| 视觉效果系统 | 技术风险 — 水墨风格实现复杂 | Shader 原型验证，备选方案准备 |

---

## 里程碑定义

### MVP（最小可玩版本）
**目标：** 验证核心玩法 — 一击必杀 + 武器耐久 + 基础战斗  
**完成标准：**
- 玩家可以在一个测试场景中战斗
- 一刀可以杀死敌人，敌人也可以一刀杀死玩家
- 武器有耐久，损坏后可以拾取敌人武器
- 5 种基础武器类型可切换，特性明确

**系统数：** 10 个  
**预计时间：** 4-6 周

### Vertical Slice（垂直切片）
**目标：** 第一章《血夜》完整可玩，包含视觉/音频体验  
**完成标准：**
- 第一章从头到尾可通关
- 环境机关可以杀人
- 师兄 Boss 战完整实现
- 水墨风格视觉呈现
- 音乐音效完整

**系统数：** 16 个  
**预计时间：** 8-12 周

### Alpha（全功能）
**目标：** 6 章完整体验 + 3 个结局  
**完成标准：**
- 6 个章节全部可玩
- 剧情完整推进
- 存档/读档正常
- 3 个结局可达成

**系统数：** 19 个  
**预计时间：** 16-24 周

### Full Vision（完整愿景）
**目标：** 打磨 + 教学优化  
**完成标准：**
- 所有系统打磨完成
- 新手引导流畅
- 性能优化达标

**系统数：** 20 个  
**预计时间：** 20-28 周

---

## 进度追踪

**当前阶段：** 系统设计（Systems Design）— **MVP 10/10 已独立评审（2026-07-20）**
**评审结果：** 10 NEEDS REVISION / 0 需重构（敌人AI 补跑后从 CD-only APPROVED 翻转）。10 份裁决一致判「骨架稳固、契约层定向修订、非重构」。逐系统详情见 `design/gdd/reviews/`。
**下一步：** 大量阻塞为**跨系统契约**（Frame-Clock ADR、事件归属、severity 传播）→ 先 `/create-architecture`（输入清单见 `docs/architecture/pre-architecture-contract-todo.md`），而非逐个改 GDD。`/gate-check systems-design` 在阻塞消解前仍会 FAIL。

| 优先级 | 已设计 | 总数 | 完成率 |
|--------|--------|------|--------|
| MVP | 10 | 10 | 100% |
| Vertical Slice | 0 | 6 | 0% |
| Alpha | 0 | 3 | 0% |
| Full Vision | 0 | 1 | 0% |
| **总计** | **10** | **20** | **50%** |

---

## 下一步行动

MVP 10/10 已独立评审（2026-07-20，逐系统 verdict 见 `design/gdd/reviews/`）→ **10 NEEDS REVISION / 0 需重构**。10 份一致判「骨架稳固、契约层定向修订、非重构」。

1. **架构优先** → `/create-architecture`，先立 Frame-Clock & Hit-Stop ADR + 事件总线归属 ADR（输入清单：`docs/architecture/pre-architecture-contract-todo.md`）
2. **传播契约** → `/propagate-design-change`（severity + getActionStateView + 输入设备契约 → ADR + 控制清单）
3. **修 GDD 单点 bug** → 战斗 Formula 1 方位反 / 输入死区负半轴 / 武器双刀 wear 冲突 等（可与架构并行）
4. **全部就绪** → 重跑 `/gate-check systems-design`
