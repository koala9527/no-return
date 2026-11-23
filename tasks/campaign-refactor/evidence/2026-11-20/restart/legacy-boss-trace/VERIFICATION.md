# 旧首章第八遭遇诊断（独立 headless）

日期：2026-11-20。对象：`http://127.0.0.1:4179/` 的旧入口 encounter 8「竹影守卫」。范围是诊断，不改游戏/玩法/原验证器，不跑完整 24 场。

## 复现次数及地址

- 14:00 回归基地址可用：隔离脚本 preflight 得到 HTTP 200、最终 URL `http://127.0.0.1:4179/`、`text/html`。Vite listener 由 `node ...vite.js --host 127.0.0.1 ...` 提供。
- 两个 Chrome 均由现有 `browser-cdp.mjs` 创建 headless=new 独立临时 profile；没有 Computer Use、桌面或既有浏览器会话。每轮真实键盘/鼠标输入，先按旧流程开始游戏、完成菜单和 encounter 1–7（含原有首章进度、一次真实卡牌重抽及检查点危险区重试），然后只运行 encounter 8。未进入 encounter 9；未运行完整 24 场。
- 首次按要求 1 次；首次未重现死亡后，追加 1 次有界重复。总计第八场 2 次，无更多重跑。
- 为保证驱动行为相同，`chapter-driver.mjs` 是原文件的证据副本，仅在 `setKeys` / `fight` 增加只读记录钩子；导航、战斗策略、所有 CDP 输入顺序与时长未改。`browser-cdp.mjs` 和 `verify-chapter-one.mjs` 未改。原 `tools/lib/browser-cdp.mjs`、`tools/lib/chapter-driver.mjs`、`tools/verify-chapter-one.mjs` 当前均 `git diff --exit-code HEAD -- <file>` 退出 0，SHA-256 见 `source-hashes.json`。

## 第一轮执行凭据

命令（cwd `C:\Code\GameProject\no-return`）：

```powershell
$env:ACCEPTANCE_URL='http://127.0.0.1:4179/'; node "C:\Code\GameProject\no-return\tasks\campaign-refactor\evidence\2026-11-20\restart\legacy-boss-trace\trace-encounter-8.mjs"
```

输入：一次隔离 headless run；真实输入完成 1–7；对第八场记录 30 轮环形缓冲；不注入状态、不更换战术、不重跑。Literal stdout 为 `run.txt`，最终逐轮数据为 `trace.json`。结果：`DEFEATED`、exit 0。第八场共采样 55 轮，保留最后 30 轮；12 个 CDP 键事件均 ACK resolved（键事件含逐项 ACK，8 个发生于保留窗口）。Fight start：`boss=true`、敌方 `guard=true/state=Idle`、已击败 7、玩家到敌人距离 547.494。

## 有界重复凭据

命令（cwd `C:\Code\GameProject\no-return`）：

```powershell
$env:ACCEPTANCE_URL='http://127.0.0.1:4179/'; node "C:\Code\GameProject\no-return\tasks\campaign-refactor\evidence\2026-11-20\restart\legacy-boss-trace\bounded-repeat-1\trace-encounter-8.mjs"
```

输入：唯一有界重复；相同隔离 driver、准备流程和第八场环形记录；不改策略、不改源码。Literal stdout 为 `bounded-repeat-1\run.txt`，逐轮 trace 为 `bounded-repeat-1\trace.json`。结果：`DEFEATED`、exit 0。第八场共 53 轮，保留最后 30 轮；12 个 CDP 键事件均 ACK resolved。Fight start：`boss=true`、敌方 `guard=true/state=Idle`、已击败 7、距离 548.951。

## 最小 30 轮 trace schema

两个 trace JSON 的 `fight8.samples` 都恰好保留最后 30 个真实 driver poll。每轮含 frame、round、静态 `bossFlagPassedToDriver`、敌人 guard/state/action/phase/framesInPhase/位置/朝向、距离、facingDot、driver 所选按键、该轮实际送出的 keyDown/keyUp 与 CDP ACK，以及玩家 alive/state/action/phase/position/facing/speed/parrying/invincible。完整样本在 `trace.json` 和 `bounded-repeat-1\trace.json`，没有从快照反推或人工补造轮次。

两次观察到同一相位轨迹：

```text
null:null:guard=true
沉锋:startup:guard=true
沉锋:active:guard=true
沉锋:recovery:guard=false
```

两个 fight-start 都取 `boss=true`，所以本次没有跑入“将某个 opening-frame 的 `guard=false` 固定为非 Boss 分支”这一假设分支。在捕获的 Boss 分支中，驱动每轮重新读 `enemy.guard`；有效 guard 时以实际方向+KeyL 逼近并格挡；两次在攻击 startup/active 期间保持 `Blocking`。进入 recovery 的 `guard=false` 后发送方向键和 KeyJ，之后玩家存活且 `defeated=8`。交手时距敌约 65–71 px，facingDot 约 .92。两个终态帧分别 3050、3046，敌人 Dead。

## 与原始失败快照对照

既存记录 `../legacy-browser-final/browser-verification.json` 是前七项通过后第八战失败；原验证器输出仍保持 `FAIL`，未被覆盖。失败快照：player dead/Disabled，speed 104，位置 `(6644.69,3437.43)`、朝向 `(1,0)`；敌方 `guard=true`, `Attack/沉锋/active`，位置 `(6657.54,3479.14)`、朝向 `(-.448,-.894)`。中心距离 43.65 px；玩家朝向与敌人方向点积 .294（约 73°），没有 active hazards。

与两次新追踪相较，旧失败发生于更近距离、玩家未正面看向攻击者且未格挡的状态；这与近身逼进策略、朝向/攻击相位交错是相容的，但并不能证明因果。现有旧失败快照没有 fight-start `enemy.guard` 或当时键/ACK ring，因此不能确认静态 `boss` 标记曾否在开放帧取 `false`。本次两次从 Idle/guard=true 成功，不能排除旧长跑时基于先行移动而不同的起手时序。

## 结论

此次两次隔离复现均**未重现**死亡；有限重复已用完。证据确认本次不是复现到了“静态 guard=false”分支：两次静态 Boss 标记都为 true，动态 guard 在 recovery 解除，策略于该阶段攻击。旧死亡与未格挡的近距离方向错位相符；候选仍包括旧长流程起手时序造成的静态 guard 分类差异及近身策略输入时序/朝向，但现有数据不能在二者间定因，也不支持据此改玩法逻辑或放宽验证条件。保持原 `verify-chapter-one.mjs` 失败证据，不声称通过。

## 证据文件

- `trace-encounter-8.mjs`：单次 headless driver/trace 脚本，含 `single-run.started` 一次性标记。
- `browser-cdp.isolated-copy.mjs`：隔离浏览器 helper 副本。
- `chapter-driver.source-copy.mjs`：被插桩前、字节相同的 driver 原副本。
- `browser-cdp.mjs` / `chapter-driver.mjs`：运行使用的隔离副本。
- `trace.json`、`run.txt`、`failure.png`：第一次完整逐轮输出及 CDP 终帧截图（截图文件名沿用通用终态捕获命名，第一场的实际战斗结果是击败）。
- `bounded-repeat-1\trace.json`、`run.txt`：唯一一次有界重复。
- `analysis.json`：两次数据与旧失败快照的机器可读对照。
- `source-hashes.json`：隔离脚本、原脚本的 SHA-256 和源文件未改验证。
