# 《无归》继续开发指南

先读[项目现状](PROJECT_STATUS.md)与[第一章体验说明](CHAPTER_ONE_PLAYTEST.md)。2026-11-13：第一章已有六座院落、18 栋可进入建筑、24 战与五位剧情小 Boss，接入心诀构筑与三处彩蛋；具体位置与边界见[院落探索规格](../design/gdd/chapter-one-exploration.md)。

## 1. 先体验，再选一项修改

1. 按首页启动项目，从选章进入第一章；理解移动方向就是朝向。
2. 试普通斩、重斩、突进斩、格挡/弹反、闪避和换刀。
3. 至少通过演武坪；故意失败一次，比较歇脚点重试与从头重开的区别。
4. 观察竹刺预警和师兄两刀之间的区别；完成章终和刷新保存。
5. 记录一条具体反馈：设备 → 地点 → 操作 → 期待 → 实际。

优先修读招、手感或节奏中的一个问题，不一边调首领一边复制五章。

## 2. 运行结构

```text
src/main.ts
  ├─ TitleScene / ChapterSelectScene   标题、卷宗、解锁
  ├─ PreloadScene                     本地资源、加载失败重试、序幕
  └─ BattleScene                      战斗装配与固定步循环
       ├─ TouchControls → PlayerController
       ├─ Collision + EnemyAI + WeaponManager → CombatSystem
       ├─ HazardField → HAZARD 命中候选 → CombatSystem
       ├─ ChapterJourney → 歇脚点、死亡数、用时
       ├─ GameSession → 跨场景进度存储 / 会话音量
       └─ components/ → ChapterStage / BattlePanels / BattleAudio
```

`src/scenes/boot-scene.ts` 是未注册的历史占位。原 `src/widgets/` 三个草稿已经按原字节归档到 `design/reference/ui-exports/`，实际场景不依赖另一套 Widget API。`.claude/` 是开发工具模板，不是游戏运行代码。

## 3. 修改入口

| 目标 | 入口 | 回归 |
| --- | --- | --- |
| 首章路线、敌人、出生点、补给、机关参数 | `src/config/chapter-one-config.ts` | `tests/unit/level/level_progress_test.ts`、浏览器首章 |
| 建筑、门洞、支路、建筑遗闻与小 Boss 对白 | `chapter-one-config.ts`、`chapter-stage.ts`、`battle-scene.ts` | `chapter_route_test.ts` 校验 18 栋进出与全部路段；浏览器检查靠近出场 |
| 其他章节配置 | `src/config/level-config.ts` | 只对实际接好的章更新完成状态 |
| 地图与实体断墙、歇脚点显示 | `src/gameplay/level/types.ts`、`src/scenes/components/chapter-stage.ts` | 舞台图元与碰撞共用坐标 |
| 竹刺周期与重叠 | `src/gameplay/environment/hazard-field.ts` | `tests/unit/environment/hazard_field_test.ts` |
| 歇脚点、重试统计 | `src/gameplay/level/chapter-journey.ts` | `tests/unit/level/chapter_journey_test.ts` |
| 敌人读招、两刀连段与守式 | `src/gameplay/ai/enemy-ai.ts`、`src/config/enemy-config.ts` | 首章 encounter.config 覆盖种类默认；`tests/unit/ai/` |
| 武器耐久、距离、攻击节奏 | `src/config/weapon-config.ts`、`src/gameplay/weapon/` | `tests/unit/weapon/`、攻击扇区测试 |
| 玩家移速、闪避、重斩/突进斩 | `src/config/player-config.ts`、`src/gameplay/player/` | `tests/unit/player/` |
| 键位、触控布局 | `src/config/input-bindings.ts`、`src/config/touch-config.ts` | `tests/unit/input/`、实际双触点 |
| 解锁和保存受阻回退 | `src/gameplay/level/level-progress.ts`、`game-session.ts` | `tests/unit/level/`；必须跨场景共用实例 |
| 引导/暂停/死亡/结算 | `src/scenes/components/battle-panels.ts`、`battle-scene.ts` | 桌面/横屏截图和状态断言 |
| 音量、音乐与合成音 | `src/scenes/components/battle-audio.ts`、`src/config/audio-config.ts` | `tests/unit/scene/battle_audio_test.ts`、实际试听 |
| 角色、刀光、相机与打击感 | `src/gameplay/animation/`、`src/gameplay/feel/`、`src/config/feel-config.ts` | 动作/特效测试与视觉回归 |
| 本地资源 | `public/art/runtime/manifest.json`、`src/data/common.ts`、`preload-scene.ts` | `tests/unit/assets/runtime_assets_test.ts`、浏览器请求 |

## 4. 必须保持的架构规则

1. **每个固定 tick 推进后立刻运行对应逻辑。** 不再先推进一批时钟，再让多次逻辑读同一个帧号；见 ADR-001/010。
2. **死亡与胜利只有 CombatSystem 一个权威。** 机关给命中候选，同帧同目标只死亡一次；UI 不宣布过关；见 ADR-002/010。
3. **动作统一读快照。** 前摇、有效帧、后摇与朝向锁定保持一致；见 ADR-003。
4. **武器管耐久，HUD 只消费结果。** 不另造严重程度阈值；见 ADR-004。
5. **世界和 UI 分相机。** 地表、机关、角色交世界相机；按钮、面板交 UI 相机；见 ADR-005。
6. **歇脚点与持久保存分开。** ChapterJourney 负责当前旅程；LevelProgressStore 负责章节解锁；GameSession 负责跨场景共享；见 ADR-007/010。
7. **生命周期显式拆除。** 暂停隐藏输入，shutdown 清事件/计时器/解锁回调；不要让下一次场景复用已销毁的 Text。

完整记录在 `docs/architecture/` 的 ADR-001 至 ADR-010。新玩法决策同步 GDD/ADR，旧阶段日志保留历史语境。

## 5. 每次修改后的验证

```powershell
git status --short
pnpm test --runInBand
pnpm typecheck
pnpm build
git diff --check
```

扩图版当前为 **45 套 / 418 例通过**，本轮扩图前基线是 45 套 / 415 例；最终类型检查、构建与副本回滚记录见本轮 `VERIFICATION.txt`。画面、输入或流程改动还需启动开发服务器并执行：

```powershell
$env:ACCEPTANCE_URL = 'http://localhost:5173/'
pnpm test:chapter-one
```

检查报告 `status: PASS` 与截图，不仅看退出码或文件存在。该工具读取开发构建的只读快照，通过实际按键/触摸推进；生产构建没有这个观察器。浏览器模型验证不等于真实手机手感、听感与长时性能。

## 6. 可直接复用的下一次任务说明

```text
先阅读 README.md、docs/PROJECT_STATUS.md、docs/CHAPTER_ONE_PLAYTEST.md、
docs/DEVELOPMENT_GUIDE.md 与 design/gdd/chapter-one-exploration.md。
这次只围绕我提供的一条第一章玩测反馈做一个可验收改进，先复现并说明修改入口。
保持一击必杀、唯一战斗权威、歇脚点语义和现有测试/类型检查质量要求。
先补复现测试再修改；不要同时扩第二至六章，不更换引擎。
完成后执行 Jest、全量类型检查、构建与首章浏览器验收，打开相关截图。
用中文说明改动、实际证据、仍待玩家确认的体验以及下一项工作。
```
