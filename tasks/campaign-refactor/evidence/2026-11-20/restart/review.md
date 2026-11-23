# 《血夜》空间灰盒独立复核

日期：2026-11-20。审查者：quality_review。基线 HEAD：`2fb60c55df42fc3e6d4d7660210f422e7c9e9846`。证据来自该基线上的共享未提交工作区，未改共享源文件，仅新增本记录。

当前结论：灰盒边界 P2 与旧菜单重复原生 Enter P2 均已关闭。边界经独立四边复测；菜单经独立 RED 同对象追踪、最终 gate 接线审查、四项轻量 CLI 检查及 root 提供的真实短浏览器 GREEN 证据闭环。此次最终复核没有启动浏览器、使用 CUA 或操作用户桌面。完整旧首章最终 20 项与生产浏览器结果由 root 串行补充，本记录不提前声称它们通过。

## 已关闭：P2 世界边界钳制可将角色推入贴边墙

位置：`src/gameplay/level/campaign-graybox.ts:143–146`。

`makeMoveResolver` 先按超出世界边界的临时 X 位置检测 Y 碰撞，随后 `clamp` 将 X 推回世界内。这个额外位移没有再次做碰撞检测，因此一个通过 `validateGrayboxSpec` 的地图可以令角色落入实墙。当前首章墙体离边界较远，所以正常主路不触发；移动帮助函数对受支持的有效几何仍存在该缺陷。

最小复现（在内存中深复制灰盒，不写源文件）：

```ts
const spec = JSON.parse(JSON.stringify(CHAPTER_ONE_GRAYBOX));
spec.chapter.map.collisions.push({ x: 43, y: 150, width: 20, height: 200 });
validateGrayboxSpec(spec); // []
stepGrayboxActor(spec, { x: 22, y: 127 }, { x: -1, y: 1 }, 16);
// { x: 22, y: 129.94156420973604 }
```

角色半径为 22，输出右边缘是 44，脚底碰撞盒下边缘是 151.94156420973604；两者均进入墙体 `{ x:43, y:150, width:20, height:200 }`。复现命令为 `@'<内存 TypeScript require hook 与上述代码>'@ | node`，退出 0，字面输出：

```json
{"issues":[],"from":{"x":22,"y":127},"input":{"x":-1,"y":1},"deltaMs":16,"output":{"x":22,"y":129.94156420973604},"penetratesWall":true}
```

建议：把每步请求位移先限制在世界中心点范围内，再传给生产碰撞解算器；或把边界作为同一次轴分离解算的障碍。增加同一反例的回归测试，确认边界与墙碰撞同时生效。

### 修复后独立复测

移动源码 SHA-256：`0FFA8888A0D85236D2FCA6337A311DFA5DECD1FDB7B33313C21569C54084457B`。实现已改为每小步先钳制目标位置，再把有限位移交给生产碰撞解算器，末尾不再额外推移。

独立内存反例四边对称验证均通过，命令 `@'<内存 TypeScript 加载器与四边 fixture>'@ | node`，退出 0：

```json
{"side":"left","issues":[],"from":{"x":22,"y":127},"result":{"x":22,"y":127},"penetratesWall":false}
{"side":"right","issues":[],"from":{"x":8170,"y":127},"result":{"x":8170,"y":127},"penetratesWall":false}
{"side":"top","issues":[],"from":{"x":127,"y":22},"result":{"x":127,"y":22},"penetratesWall":false}
{"side":"bottom","issues":[],"from":{"x":127,"y":8170},"result":{"x":127,"y":8170},"penetratesWall":false}
```

无贴边墙时，左边界输入 `(-1,1)` 仍从 `(22,127)` 滑至 `(22,129.94156420973604)`，滑动未丢失。随后独立运行 `pnpm test --runInBand tests/unit/level/campaign_graybox_test.ts`，1 套／25 项通过，退出 0，包含四边反向滑墙。

## 已关闭：P2 旧菜单对同一个原生 Enter 事件重复确认

这是旧版已有缺陷：独立复现前 `git diff --exit-code HEAD -- src/scenes/battle-scene.ts src/scenes/components/chapter-menus.ts tools/lib/browser-cdp.mjs` 退出 0。无需打完十六场；在原有首章开场抽卡即可复现。整个过程用真实 CDP 键鼠输入，没有设置战斗进度、注入卡牌或直接切换菜单。

复现流程：

1. 打开开发入口 `http://127.0.0.1:4179/`，由标题点击章节选择，再点第一章；跳过加载、收起引导，停在第一张抽卡菜单，等 400ms。
2. 只读计数器用 WeakMap 给原生 KeyboardEvent 分配对象 ID；窗口捕获监听只记 native keydown/up；在当前页面已有的 `ChapterMenus.prototype.handleKey` 外透明包一层，记录同一入参事件的对象 ID、`repeat`、`timeStamp` 和调用前后 `snapshot()`，然后原样调用原函数。未拦截事件或修改游戏状态。
3. `Emulation.setCPUThrottlingRate({ rate: 6 })` 后，在一个 Node turn 内 `Promise.all([b.key('Enter', true), b.key('KeyX', true), b.key('Enter', false), b.key('KeyX', false)])`，即发送四个真实键事件，然后等 400ms。

字面关键输出：

```json
{
  "native": [
    {"eventId":1,"type":"keydown","code":"Enter","repeat":false,"timeStamp":14605.5},
    {"eventId":2,"type":"keydown","code":"KeyX","repeat":false,"timeStamp":14605.89999999851},
    {"eventId":3,"type":"keyup","code":"Enter","repeat":false,"timeStamp":14606.09999999404},
    {"eventId":4,"type":"keyup","code":"KeyX","repeat":false,"timeStamp":14606.09999999404}
  ],
  "menuCalls": [
    {"eventId":1,"code":"Enter","repeat":false,"before":"draft","after":"loadout"},
    {"eventId":2,"code":"KeyX","repeat":false,"before":"loadout","after":"loadout"},
    {"eventId":1,"code":"Enter","repeat":false,"before":"loadout","after":null}
  ],
  "state":{"frame":4,"panel":null,"owned":["light-step"],"events":[{"frame":0,"name":"CARD_CHOSEN:light-step"},{"frame":0,"name":"RESUMED"}]},
  "browserErrors":[]
}
```

一次原生 Enter keydown（对象 ID=1）被菜单处理两遍；事件 `repeat=false`，所以现有 `event.repeat` 防护没有效果。这直接排除了“CDP 发出了两次 Enter keydown”，并证明抽卡后等待 `loadout` 超时的真实机制。该次短复现命令 `@'<浏览器开场、计数器与上述四事件>'@ | node --input-type=module`，退出 0。

源码因果链：Phaser `KeyboardManager.js:194–196、214–216` 在每次 down/up 后都 push 到同一 queue 并立即 `MANAGER_PROCESS`；`KeyboardPlugin.js:744` 从 queue[0] 遍历，777 行去重仅比对上一处理事件，异键插入后旧 Enter 不再与 prev 匹配；queue 直到 `KeyboardManager.js:262–264` 的 POST_STEP 才清空。`BattleScene.onKeyboard` 的唯一防重只有 `event.repeat`，`ChapterMenus.handleKey` 的 Enter 又根据当前视图调用当前 confirm，于是同一事件先选牌，后关闭行囊。

最小修复建议：在拥有菜单生命周期的 `BattleScene.onKeyboard` 入口，对原生事件对象用实例级 `WeakSet<KeyboardEvent>` 幂等去重，再进入当前路由；先 `has`、再 `add`，随后保留原有 repeat 及业务判断。这样能区分真实的下一次 Enter 和框架重放，不依赖墙钟去抖或吞掉新按键；实例字段初始化不会保留事件强引用。同样用真实输入回归上面短流程，要求单次原生 Enter 之后行囊保持打开，下一次全新 Enter 才恢复战斗。

注意：`CARD_CHOSEN` 与 `RESUMED` 同一个 masterFrame 本身不是根因证据，因为菜单暂停时帧钟不走；真正证据是同一个原生事件对象 ID=1 在两个视图分别被处理。旧长流程失败与这条机制高度一致，但没有该次原始事件追踪，不能仅凭同帧日志断言它的精确 DOM 事件排列。

### 最终 gate 修复复核

- `src/gameplay/input/keyboard-event-gate.ts` 使用实例 `WeakSet` 记录已接收的原生对象。`accept` 先拒绝重复对象，再记录并拒绝长按事件；不写原生对象、不用时间窗口、不强引用事件。相同键名／相同时间戳的新对象仍可通过。
- `BattleScene.onKeyboard` 在读取当前菜单、确认 overlay 或打开面板之前调用 gate，阻断了同一事件在视图变化后再次解释的路径。gate 作为场景实例字段，scene.restart 不会把刚触发重开的旧对象变成新事件；现有 shutdown 监听清理保持。
- `CampaignMapLabScene.bindInput` 在 `keys.add` 和 M/F/R/E/Enter/Escape 的副作用之前调用独立 gate；keyup 仍未经过 gate，单独重复删除幂等，原有 blur/shutdown 清理保持。被重放的旧 down 不会在 up 之后重新添加移动键，也不会重复切图或开关对白。
- 已读 `tests/unit/input/keyboard_event_gate_test.ts` 四项：异键插入后重放同对象、同键同时间戳新对象、长按后新按下、冻结对象无修改。用内存 TypeScript 编译器和 `node:assert/strict` 对最终实际 helper 独立运行同四组输入，字面结果如下，退出 0；未另跑全量 Jest 或启动浏览器：

```text
PASS same native event after interleaving
PASS new event with same key/timestamp
PASS repeat and subsequent fresh press
PASS frozen event unchanged
GATE_REVIEW_PASS: 4 checks
```

已读取 root 的实际 `restart/menu-input-green/menu-input.json`（该目录真实文件名不是 browser-verification.json）、`restart/menu-input-green.txt` 及 `tools/verify-menu-input.mjs`。报告 `status=PASS`、`diagnostics=[]`：6x throttle 的同一 Node turn 真实 Enter/X 四事件后仍是 `panel=loadout / menus.view=loadout`，仅新增一张 `roaming-dragon` 且仅有一次 `CARD_CHOSEN`，没有 RESUMED；脚本随后单独真实 Enter 并等待 `panel=null` 才设 PASS。日志字面结果：

```text
MENU INPUT PASS: one physical Enter selects once; a separate Enter resumes
```

结合先前同一个原生 Enter 对象两次调用的独立 RED，以上源码及真实 GREEN 足以关闭本 P2。没有发现新的阻断问题。父智能体报告完整 Jest 为 49 套／478 项通过；本复核未重复运行该总套件。

最终审查 SHA-256：

```text
keyboard-event-gate.ts    8848B0394D933DB5116FA48E2C26EDC58F882467186B466C5700FE09D3586F01
battle-scene.ts           1763A455CEB341D4A26C6426808F94AC9856CCBCB0AF1654F177CA6ABF90155D
campaign-map-lab-scene.ts 0B056F92B1C255196A64CDCC5322FBDB33BE5CF74E0BFAD879852FD705215191
```

## 后续独立记录：第八战真实浏览器复验死亡（检查数 7，不是 20）

root 提供的 `restart/final-legacy-browser.txt` 与 `restart/legacy-browser-final/browser-verification.json` 表明：前 7 项验证通过，第 8 战「竹影守卫」尚未击败，随后玩家被近战命中死亡；当前最终浏览器报告必须保留失败，不能算完整旧首章验收。

可直接从失败快照证明：

```text
scene=BattleScene, encounter=8, defeated=7
PLAYER_DIED:MELEE at masterFrame=3778
player pos=(6644.6909,3437.4288), facing=(1,0), speed=104, alive=false
enemy pos=(6657.5433,3479.1416), guard=true, Attack/沉锋/active
```

死亡瞬间最近一次快照约 6 帧之后，玩家至敌人的向量为 `(12.8524,41.7128)`，距离约 `43.65px`；以玩家 `(1,0)` 朝向衡量敌人所在方向，点积约 `0.294`，角度约 `73°`，而真实格挡正面弧是 `60°`。敌人朝向 `(−0.4477,−0.8942)`，基本朝向玩家。危险区全是 dormant，没有 active hazard。故快照能确定这是**敌人正面近身攻击、玩家没能正面朝向并化解**，而不是竹刺死亡。`speed=104` 与阻挡移动倍率 `(200×(0.4+0.12))` 数值一致，提示可能仍在阻挡移动（不证明具体键入）。

当前验证驱动 `tools/lib/chapter-driver.mjs:79–110` 有两个足够解释此失败、但尚不能从最终快照区分的可疑点：

1. `tools/verify-chapter-one.mjs:101` 在进入 `fight` 前只读取一次 `s.enemy.guard`，传成 `boss`；`fight` 后续把这个快照值当整场静态分支。第八敌人配置是 `guardOutsideOpening: true` 的单段招式「沉锋」，而 `EnemyAI.is_blocking()` 在结束该次末段 recovery 的开放帧会动态返回 false（`nextAttackIndex===0`），其余阶段则返回 true。若起手恰落在开放帧，`boss` 固定为 false，之后即便报告里 guard=true，驱动也持续走普通追脸／出刀分支，完全不检查动态 guard。该起手快照没有被失败报告记录，故属于尚待验证的可能性。
2. 若起手 `boss=true`，guard 分支会在近距离、朝向点积低于 `.91` 时持续选择 `[..., 'KeyL']`；这里方向键正是向敌人移动。失败时位置只隔约 `43.65px`，面向误差却仍达 `73°`，敌方攻击正处 active。证明的是该策略可能把角色压进敌人攻击范围，且没有以正面弧或攻击阶段作为成功门槛；快照不足以证明是哪一次按键转换滞后、朝向尚未更新或运动被挡。

**结论：根因对真实战斗/自动验证器尚不够分辨，不据此修改游戏或声称是 gate 回归。** 现有证据优先支持验证驱动的近战防守策略/起手状态处理问题；没有逐轮输入 trace、fight 起始 guard 值及死亡前朝向／招式样本，就不能把它升级成确定代码缺陷。

最小诊断建议（不重跑长篇）：针对 `fight(target=8)` 单独保留一段有界环形 trace，只记每轮时间和 `boss` 起手值、`enemy.guard/state/action/phase`、目标距离、`facingDot`、`direction(dx,dy)`、所选物理按键及实际 keydown/up、`player.state/facing/speed`；在 `PLAYER_DIED` 或 Lost playable state 时把最后约 30 轮一并输出。使用既有第八战入口/对照种子复现一次。若确认 `boss=false` 但 guard 翻转，则按稳定“敌方配置有无 guardOutsideOpening”设策略并在每轮依实际 guard 决定攻击/防守；若 `boss=true`，先停止朝敌人逼近，明确等待敌人 recovery 再反击，或用侧撤避开攻击，并以格挡角 ≤60° 作为验证标准。定位前不改游戏逻辑。

### 灰盒按键释放残留风险（仅静态审阅，非阻断）

灰盒的 `keydown` 经 `KeyboardEventGate`，`keyup` 仍直接 `keys.delete`。Phaser 3.90 在 POST_STEP 之前逐渐积累队列、每个原生事件到来时从队列头重放；同一键连续快速 `down → up → down` 时，如果每次 MANAGER_PROCESS 都处理截至当前的整个队列，旧 keyup 在较新的 down 之前重放，最终可能删掉当前按住状态。内存复刻 queue 顺序得到无关第二方向按键后当前 `keys=[]`，而让 down/up 共用 Gate 则保留最新 `KeyD`；但本复刻不是 Phaser 真实队列/真实按键实验，也不证明用户设备会落在相同帧内。本任务明确不再启动浏览器，因此将它记为 **FYI 待真实短输入回归**，不是已确认问题或本轮 gate 阻断项。若之后处理，给 keyup 也用同一 gate，并覆盖快速松开后重按方向键不丢失移动的最小复现。

## 已独立通过的检查

- `pnpm test --runInBand tests/unit/level/campaign_graybox_test.ts`：1 套／21 项通过，退出 0。涵盖四场数据、实际路线、隔墙接头、NPC 围墙、四检查点、非法输入、长帧、薄墙、滑墙、世界边界。
- 使用内存 TypeScript 加载器，从实际 `playerStart` 连续步进 `approach-gate → approach-archive → approach-bell → approach-temple → temple-to-evacuation → evacuation-to-exit`，各接头精确一致，依次抵达 `(4096,6200)`、`(2200,4000)`、`(6100,3500)`、`(4096,1500)`、`(6400,6200)`、`(6400,7500)`。未在路线之间传送。
- 分别给阿禾、胡杏娘及四处检查点加内存围墙，验证器均返回对应 `UNREACHABLE_NPC` 或 `UNREACHABLE_CHECKPOINT`。
- 在独立 Chrome 测试配置中用真实输入验证：灰盒启动、全图切换、全图键盘行走、鼠标归位、返回旧标题，控制台／网络错误 `[]`。
- 960×540 横屏、两个触点同时按左／上，实际位移 `dx=98.61042469850918`、`dy=98.61042469850963`，随后真实键盘走近阿禾并打开／关闭对白正常。
- 在隔离 Chrome 配置预置实际 `legacy-final` V1 夹具，包装 `Storage.prototype.setItem/removeItem/clear` 计数；进入灰盒、移动、归位、开关阿禾对白、两次切图、返回旧标题后，原存档字节完全一致，写入记录 `[]`，旧六章完成状态保持，浏览器错误 `[]`。
- 已读取场景作者的真实浏览器绿灯报告（11 项），并目视检查其 `01-start.png`、`02-overview.png`：相机视口与 HUD 分离、全图完整可见、操作控件位于画布内。

## 验收边界

当前是独立故事空间灰盒，不代表高清水墨地图、正式遮罩、门锁剧情结算或真实 Boss 战已完成。`main.ts` 用 `import.meta.env.DEV` 保护动态导入，静态实现应在生产裁掉；首次检查时 `dist` 是 12:04:52 的旧构建，当时没有将它当成本轮构建证据。root 已接手最终 build／生产标题浏览器／完整旧首章串行验收；这些最终结果应引用 root 的新报告。本审查只独立执行前述聚焦测试与短复现，没有执行完整 Jest、typecheck 或 build。
