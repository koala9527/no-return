# Session State — Active

> **当前阅读入口（2026-11-13）：[项目现状](../../docs/PROJECT_STATUS.md) / [第一章体验说明](../../docs/CHAPTER_ONE_PLAYTEST.md) / [继续开发指南](../../docs/DEVELOPMENT_GUIDE.md)。**
> 下文是 2026 年 7 月的历史记录，“Current Task”“100%”“Next Steps”等保留当时语境。当前第一章包含六段、24 场遭遇、九张组合心诀和三处可选彩蛋；第二至六章仍为原型。修改版单测、类型与构建最新记录见项目现状，勿把下方旧计数当成当前状态。

## Current Task
剩余未实现部分收尾 2026-07-23 — **⑩ D31 设备字形契约 + 死亡四步 VFX 序列**。✅ 完成,**263/263 单测绿(25 套件)** + 0 类型错误 + 构建 + 无回归。
- **D31 设备契约**(ADR-006):`src/config/input-bindings.ts`(数据驱动,含 **'touch'** 类型)+ `src/gameplay/input/input-device.ts`(InputDeviceManager:getActiveDevice/getBinding 缺帧回退 / notifyDiscreteInput 切换 / notifyAxis 死区不切 / setDeviceOverride / onGamepadDisconnect / INPUT_DEVICE_CHANGED)。8 单测。HUD 拾取提示接 `getBinding('Pickup').key`(绝不硬编码)。
- **死亡四步序列**(ADR-001 D3 / 动画§7 / D28):`src/gameplay/animation/death-sequence.ts`(入体定格 5→化墨归白→去饱和→回色→DEATH_ANIM_COMPLETE,shakesOnExit 敌震/玩家凝止)。6 单测。集成:PLAYER_DIED→deathSeq.start,玩家标记随 whiteFade 化墨归白淡出,respawn 重置。
- 累计:src **54** .ts · **25** 套件 · **263** 测试。

## MVP 完成度(逻辑 + 集成层 100%)
**所有非美术资源可实现的部分已全部完成**:10 系统逻辑 + 抢刀闭环 + 弹反/格挡回路 + D31 设备契约 + 死亡 VFX。全 6 ADR 契约落地。
- git(feat/mvp-implementation):`50e68a8` MVP 里程碑 · `fbdd517` 拾取闭环 · (待提交)D31+死亡序列。
- **真正剩余 = 需美术/音频资源 + 新阶段**:精灵表/楷体字体(动画/HUD 占位)· 死亡 shader(化墨/去饱和)· Vertical Slice +6 系统(环境机关/Boss/VFX/音频/关卡/UI)。

## Prior Task (拾取 ⑨)
2026-07-23 — ⑨ 武器拾取闭环。✅ 完成(`fbdd517`)。

## Prior Task (HUD ⑦)
Presentation 2026-07-22 — ⑦ HUD 耐久(ADR-004 severity)。✅ 完成(见下方 Session Extract)。

## Prior Task (架构攻坚)
架构攻坚 2026-07-21 — 修订 player-control.md（机械修复 + ADR 契约传播）。仅改此一文件。
- 依据：`design/gdd/reviews/player-control-review-log.md`（8 blocking + 8 recommended）、`docs/architecture/decision-agenda.md`（机械修复 #69-78 + #42/#43）、ADR-001/003/004（003/002/005 文件未落盘但 agenda + ADR-001/004 引用其编号与契约）。
- 施加：i-frame 差一[3,12]、AC10 缓冲现实、min_move_speed_clamp 旋钮、性能 AC 拆分、依赖刷新+enemy-ai、accel_frames、加性接口(is_invincible/is_parrying/is_blocking + getActionStateView)、删 PLAYER_PARRIED/PLAYER_DIED 自发布、状态机补全、补 AC、per-action 帧、朝向连续向量(ADR-003 D12)、闪避运动学(B4)、闪避取消承诺张力(D14)、单键弹反派生(D15)、缓冲单一消费者(D13)、Blocking→Attacking + parry_fail_recovery(ADR-004 D21)、consumeDurability 唯一调用方=combat(#42)。
- Status → 「Revised — 架构攻坚 2026-07-21」。

## Prior Task
MVP 10 GDD 独立评审（/design-review 批量,workflow 编排）— ✅ 完成（敌人AI 补跑复核中）

## Status
✅ 10/10 独立评审完成（2026-07-20）：**10 NEEDS REVISION / 0 需重构**（敌人AI 补跑后从 CD-only APPROVED 翻转）。10 份一致判「骨架稳固、契约层定向修订」。逐系统 verdict → `design/gdd/reviews/`；跨系统架构待办 → `docs/architecture/pre-architecture-contract-todo.md`。

## MVP 进度
**设计 10/10 + 独立评审 10/10**。门禁 `/gate-check systems-design` 仍 FAIL（10 NEEDS REVISION）。下一步:先 `/create-architecture`（帧钟+事件总线 ADR）而非逐个改 GDD。

## HUD Sections — 全部完成
A. Overview · B. Player Fantasy · C. Detailed Design · D. Formulas · E. Edge Cases · F. Dependencies · G. Tuning Knobs · Visual/Audio(V0-V11) · UI Requirements · H. Acceptance Criteria(AC-01..47) · Open Questions

## Decisions Locked (this session)
- HUD 哲学：**Minimal-diegetic**；耐久=递减水墨笔触（左下·UI 相机）、持续自适应显著度、为余光设计。
- 玩家幻想：**第二证人**（余光·知而不看），非重复武器 GDD 的「借来的时间」。
- 耐久分级由武器系统预计算 **severity 枚举** 承载（三处齐声同帧翻转），HUD 不分桶。
- F2 危急脉冲：**恒定率**（≤1.5Hz），非加速心跳。
- 断裂=**边缘晕染**非中央闪光；斩杀节拍 HUD **屏息**；空手=**空笔**空心字符。
- 渲染模型更正：**in-scene UI 相机**（遵相机 GDD「HUD 层不震动」），非独立 HUD Scene。

## Files Modified (this session)
- `design/gdd/hud-system.md` — 新建，全 11 节完成，CD APPROVED
- `design/gdd/systems-index.md` — HUD→Designed，MVP 10/10 (100%)，下一步→gate-check
- `design/registry/entities.yaml` — 新增 durability_percent(公式) + durability_warn_yellow(30) + durability_warn_red(10)，ref_by 加 hud-system

## Next Steps
1. **独立评审** → 新会话 `/design-review design/gdd/hud-system.md`（勿本会话）
2. **传播 severity 契约**（🔴阻塞实现）→ `/propagate-design-change`：武器系统 `DURABILITY_CHANGED{…,severity}` + `WEAPON_PICKED_UP{…,current,max,severity}` + `getCurrentDurability()` 快照含 severity + weaponId→图标映射
3. **MVP 门** → `/gate-check systems-design`
4. 可选：`/consistency-check` 跨 GDD 数值核对

## Open Questions（HUD 关键遗留 — 详见 GDD Open Questions）
- 🔴 severity 契约传播（阻塞 HUD 实现）
- 🔴 拾取目标归属（谁发布 PICKUP_TARGET_CHANGED + 优先级规则）
- 🔴 三处齐声/无障碍玩测（pulse+刀身裂+刀鸣校准，灰度/色盲签核）
- 🟠 PLAYER_DIED 唯一发布者 · 斩杀事件具名 · 输入设备查询接口 · 事件总线归属 ADR
- 🟠 系统索引依赖图须补 HUD←相机/场景/输入/战斗/视觉效果（producer）
- 🟠 艺术圣经 V9 裁定清单（色值/飞白双义/图标语言等）

## Session Extract — /review-all-gdds 2026-07-18
- Verdict: **CONCERNS**
- GDDs reviewed: 10
- Flagged (contract propagation, NOT redesign): weapon-system, input-system, combat-system, player-control, enemy-ai, camera-system, systems-index
- Blocking issues: None (no cross-GDD contradictions; Frame-Clock & Hit-Stop Authority = architecture ADR, not a GDD blocker)
- New warnings tracked: block-dominance → weapon-system Open Q; telegraph-determinism → enemy-ai Open Q（并修复 enemy-ai 重复 Open Questions 占位符）
- Method caveat: consistency + scenario passes were main-thread synthesis (2 agents timed out / 429) — re-run fresh for full independence
- Recommended next: `/propagate-design-change`（severity + 契约）；优先 Frame-Clock ADR；10 个 MVP GDD 独立 `/design-review`（新会话）后再 `/gate-check systems-design`
- Report: design/gdd/gdd-cross-review-2026-07-18.md

## Session Extract — /propagate-design-change 2026-07-18
- Outcome: **Nothing to propagate** — hud-system.md is a NEW GDD (not in HEAD) and no ADRs exist yet (skill targets GDD→ADR).
- Decision: HUD-introduced contracts (severity 枚举、getActiveDevice/INPUT_DEVICE_CHANGED、PICKUP_TARGET_CHANGED 归属、唯一 PLAYER_DIED 发布者、ENEMY_KILLED、getActionStateView) **DEFERRED 到 /create-architecture**（其正当归宿；已完整记录于各 GDD Open Questions + 跨评审报告）。
- **真正的门阻塞**：10 个 MVP GDD 独立 `/design-review`（新会话逐个）→ `/gate-check systems-design` → PASS → `/create-architecture`（届时形式化上述契约为 ADR + 控制清单）。

## Session Extract — /setup-engine 2026-07-20
- 引擎配置已对齐：CLAUDE.md 技术栈（Phaser 3.x / TypeScript 5.x / Vite）、@import → phaser/VERSION.md、docs/CLAUDE.md 指针、新建 docs/engine-reference/phaser/VERSION.md（LOW 风险，含 UI 相机/BitmapText/共享图集/tween 拆卸等本项目要点）。
- 无 Phaser 专家 agent → 路由维持 general-purpose / gameplay-programmer（技术偏好既定）。
- **遗留（follow-up）**：~~coding-standards.md 的 CI 段仍列 Godot/Unity/Unreal 测试命令~~ → **已由 /test-setup 解决**（改为 Phaser `npm test`）。

## Session Extract — /test-setup 2026-07-20
- 已搭建 Phaser/Jest 测试骨架：tests/{unit,integration,smoke,evidence} + README、jest.config.js、tsconfig.json、package.json（仅测试 devDeps）、.github/workflows/tests.yml；更新 coding-standards.md CI 命令→Phaser；.gitignore 加 coverage/。
- **已验证通过（GREEN）**：npm install（280 包）+ npm test → **4/4 通过**（HUD F1 示例测试）。
- ⚠️ **环境问题**：本机 `npm` 命令损坏（其 shim 把 npm-cli.js 解析到失效路径 D:\microsoft\Anaconda\...\nvm4w）。node 正常（C:\nvm4w\nodejs）。绕过办法：`node "C:/nvm4w/nodejs/node_modules/npm/bin/npm-cli.js" <cmd>`。用户宜修复 nvm4w/npm 的 PATH。
- 现已生成 package-lock.json → CI 可改用 `npm ci`。

## Session Extract — /art-bible 2026-07-20
- 已创作 **design/art/art-bible.md**（全 9 节 + 裁定台账），收敛各 GDD 既有墨语并正式化。
- **AD-ART-BIBLE 门：CONCERNS → 已解决 → APPROVED。**
- 关键裁定：最终 7 色板（宣纸#E7DFCC / 焦墨#1B1712 / 淡墨#6E655A / 赭#9E6B3C / 朱砂#A6231A / 干朱#5E2A24 / 月白#E9EDEE）；单一 `INK_CINNABAR=#A6231A` 令牌；墨分五色 α 阶梯＝HUD α 阶梯；钤印**左下角**签名母题；**楷**主字/行楷标题；一笔图标＝刀光缩影；空手＝空笔环；灰度/色盲**常驻门**；环境即武器 diegetic 语法（朱砂武装端＋运动＝活＋蓄墨预告）。
- **HUD V9 全 7 项 + 动画 VA-6 开产前置项**已在圣经中裁定。
- 修正：弹反＝**纯月白无红**（已传播至动画 §VA-3）；毒沼越界赭绿加 §4/§9-8 交叉引用；补 §8 拖尾≤2帧衰减、§5 高速墨迹夸张上限。
- 交接项（未执行）：KTX2/Basis 管线 + 楷体授权 → technical-artist/生产；两处 shader（刀光 alpha、死亡去饱和）→ technical-artist。
- 📌 圣经已批准 → 可运行 `/asset-spec` 从 GDD+圣经生成逐资产规格。

## Session Extract — pnpm 切换 2026-07-20
- 本机 `npm` 与 `pnpm` 直连 shim 均坏（nvm4w 指向失效 Anaconda 路径）；**corepack 可用**。
- 项目已切到 **pnpm（经 corepack）**：package.json 加 `packageManager: pnpm@11.15.1`；删 package-lock.json 并 gitignore；已生成并提交 pnpm-lock.yaml；CI 改为 `corepack enable` + `pnpm install --frozen-lockfile` + `pnpm test`；tests/README + coding-standards 命令改 pnpm。
- **实测**：`corepack pnpm install`（278 包）+ `corepack pnpm test` → **4/4 通过**（pnpm v11.15.1）。
- 本机运行：`corepack pnpm <cmd>`（或 `corepack enable` 后直接 `pnpm`）。

## Session Extract — /design-review MVP 批量独立评审 2026-07-20
- **workflow 编排**（每 GDD 独立 subagent context → 满足门禁「新会话独立」）：主批 42 agent（33 成功 / 9 断连或卡死）+ 补跑相机·武器综合（2/2）+ 补跑敌人AI 专家（4/4,翻转 APPROVED→NEEDS REVISION）。约 1150 万 token。
- **结果 10 NEEDS REVISION / 0 需重构**（敌人AI 补跑后翻转,证补跑之值）；10 份一致「骨架稳固、契约层定向修订」。
- 落盘：`design/gdd/reviews/<system>-review-log.md`（10 份全）；systems-index 状态列 → Needs Revision；架构待办 `docs/architecture/pre-architecture-contract-todo.md`。
- **跨系统头号根因**：Frame-Clock & Hit-Stop Authority ADR（6 系统指向）、PLAYER_DIED 双发布者、severity 契约未传播、getActionStateView 接口未承诺、耐久阈值 66/33 vs 30/10。
- **单点致命 bug**：战斗 Formula 1 方位向量写反（已污染 entities.yaml）、输入死区负半轴算错、武器双刀 wear 1.5/1.2 冲突、相机公式4 小关卡钳制反转。
- **下一步**：`/create-architecture`（先帧钟+事件总线）→ `/propagate-design-change` → 修 GDD 单点 bug → 重跑 `/gate-check systems-design`。

## Session Extract — 碰撞检测实现 2026-07-22
- B 全架构攻坚完成:6 ADR + control-manifest + Foundation 4 epics;gate-check systems-design CONCERNS(接受推进)。
- **碰撞检测系统 5 story 核心逻辑实现 + 42 单测全绿**:src/gameplay/collision/{overlap,collision-groups,target-selection,hit-ledger,pickup-target,line-of-sight,size-guard}.ts + tests/unit/collision/。
- Phaser 场景装配(阻挡解算 integration + attack collider/pickup 接线)待 BattleScene。
- main 上 4 commit:f3c7bab 设计 / 2237c5b 架构+脚手架 / 54ed44a epics / c3f22ec 碰撞实现。**单一分支**(无 feature 分支)。
- 下一步选项:碰撞 Phaser 场景集成 / 下一 Foundation 系统(输入·场景·相机) / Core(战斗·武器·玩家)。

## Session Extract — 帧时钟 + 输入核心实现 2026-07-22
- **6 ADR Accepted 后首批实现代码**(延续碰撞的纯逻辑 + Jest 套路,不碰 Phaser 场景)。范围经 AskUserQuestion 定为「帧时钟 + 输入核心」。
- **FrameClock**(`src/core/frame-clock.ts`,ADR-001 D1/D2):`FIXED_DT_MS=1000/60`(全文件唯一 ms 字面量)、`MAX_ACCUM_MS=250`(≤15 步螺旋钳);IFrameClock 接口 + 类;masterFrame 单调、逐实体计数器惰性注册于当前 master、GLOBAL/WORLD_VISUAL 冻结源(+priority、dominantFreeze DeathHold100>KillStill50)、`step()` 测试缝、`advance(deltaMs)` 累积器。冻结语义:源在 `master<expiresAt` 活跃,恰在 `master===expiresAt` 释放(=KILL_FREEZE_EXIT/震动锚点)。多敌公平已单测:击杀者 husk 冻结,玩家计数器仍推进。
- **输入死区**(`deadzone.ts`,F1):`sign(raw)·(|raw|−dz)/(1−dz)`,负半轴符号正确(修评审 bug);dz→1 除零守卫钳到 safeMax=0.25。工作例 0.4→0.2941 / −0.8→−0.7647 单测锚定。
- **输入缓冲**(`input-buffer.ts`,ADR-003 D13):每动作独立单槽(Dodge/Attack 互不挤掉)、`is_valid=(now−f)<window`(严格<)、`consumeBufferedAction` 唯一消费者=player-control、覆盖自身槽、window=0 禁用、reset。旋钮入 `src/config/input-config.ts`。
- **测试**:72/72 全绿(9 套件,新增 3 套 30 例);新增源文件严格模式 0 类型错误。
- ⚠️ 本机 `corepack pnpm test` 现会触发重装(pnpm deps 状态检查判定 node_modules 与 lockfile 漂移,且 `@types/node` 实缺)→ 无 TTY 中止。**绕过**:`node node_modules/jest/bin/jest.js` 直跑(已全绿)。修复需 `corepack pnpm install`(设 CI=true 或补 @types/node)。
- 未提交(待用户指令)。单一分支 main。

## Session Extract — 打击感 / 立体感 / 动作贴图 2026-07-27
- 诊断:三项抱怨都是**最后一公里没接线**,不是设计缺失。hit-stop 已由 combat 发 KILL_FREEZE_ENTER/EXIT 且 FrameClock 已实现逐实体冻结,渲染层从未读;震动错锚在命中帧(ENEMY_KILLED);environmentProps 恒空、无影子/视差/暗角;animation-selector 无消费者且无图集(美术阻塞)。
- 新增纯逻辑层 `src/gameplay/feel/`(无 Phaser、无 Math.random、无墙钟):
  - `impact-feel.ts` 憋→炸→回:freeze 期只定格+白闪+冲击环;**释放帧**才切割闪线+墨溅+震动+满额击退;`suppress=true`(玩家死亡路径)→ 凝止无震无溅无击退(ADR-005 D28)。冻结帧数由 combat 传入,feel 不拥有。
  - `telegraph-decals.ts` 敌人 telegraph 贴地扇形(充能填充 + 末段 imminent 帧奇偶闪烁)+ 玩家 active 挥砍残影;帧数全取自 authoritative view,绝不自计时。
  - `ground-shadow.ts` 影心 y **不随** liftPx 移动(只缩小+淡化)—— 立体感单点主因。
  - 旋钮全入 `src/config/feel-config.ts`(表现值;不含权威 gameplay 数值)。
- BattleScene 接线:三层绘制序(ground depth2 影+扇形 / 角色 depth10+ / air depth14 刀弧+墨溅+闪线)、KILL_FREEZE_ENTER/EXIT 订阅、震动改锚释放帧、战斗 zoom lerp(DeathHold 时跳过)、视差双层跟随 scroll、暗角(UI 相机)、石柱 prop 遮挡、掉落武器影子、respawn 时 impact.reset()。
- 修:`pView.state === 'Attack'` → `pView.action`(EntityState 无 Attack);敌人相位判断去掉 `'telegraph'`(getActionStateView 已按 ADR-003 对称映射为 startup)。
- 补装缺失的已声明依赖 `@types/node@22.10.2`(tsconfig types 里声明但未安装 → TS2688)。
- **验证**:tsc --noEmit 新增/改动文件 0 错(`src/widgets/*` 3 文件 TS2307 为 9e89b46 遗留、与本次无关);Jest **300/300 全绿**(27 套件,新增 feel 2 套 37 例)。
- 未提交(待用户指令)。分支 feat/mvp-implementation。
- 仍缺(非本次范围):音频未接(`consumeSfx()` 已产出 'impact'/'kill_ring' 但无播放器,项目零 load.audio);KILL_FREEZE_ENTER 载荷无 signedAngle → 墨溅侧偏当前传 0(中性);精灵图集 + animation-selector `setFrame()` 消费(美术阻塞,禁用 anims.play() 以免与判定帧漂移)。
