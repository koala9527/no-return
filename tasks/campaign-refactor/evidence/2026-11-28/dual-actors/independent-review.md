审查时间：2026-11-28，Asia/Shanghai。范围为双角色候选场景、新验收脚本及主线程已保存的证据；本轮只新增本文件。未启动浏览器、未使用 Computer Use 或桌面/现有浏览器控制，未重新运行 Jest、构建或浏览器验收，未修改实现、输入资产或历史日志。

结论：以当前源码和 **runtime-02** 为准，未发现本次双角色改动在其声明的“真实键盘输入及实际显示 depth”范围内产生可确认的 false PASS，未发现把观察体升为真实 NPC/Boss 或把候选升为 production 的路径。旧版 `same roof hides ...` 的像素证据夸大已经关闭；启动失败 launchInfo 丢失也已在当前源码关闭。现有 PASS 不能扩写为自动像素遮挡验收、完整输入/生命周期验收或 M04 生产通过。

**审查中发现的历史问题及最新关闭状态**

1. **原 P2：检查名称把 depth 断言写成实际隐藏。已关闭，保留旧证据。** [runtime-01.log](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-01.log:3) 的第三项仍是 `same roof hides the rear actor while front actor retains later display depth`。其断言仅比较人物脚底 Y 与屋檐锚、人物与前景 depth；PNG 保存不是像素断言。复核方式是对照该日志与当前 [assertRoofSide](C:/Code/no-return/tools/verify-map-dual-actors.mjs:62)：没有读取截图、核对不透明像素重叠或计算被挡像素。因而即使画面不可用，只要数值排序满足，旧名称代表的“隐藏”结论也不能从断言推出；这是名称超出证据范围，不是本轮发现渲染实际错误。

   当前 [第119行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:119) 已改为 `rear actor sorts before the roof while front actor retains later display depth`，[第13行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:13) 明确声明 `no automated pixel-visibility proof`。runtime-02 的日志及 JSON 已使用新名称和 scope。原断言保留，并增加了计划 depth 与实际 sprite/image depth 一致性检查（第51–76行），没有弱化。后续引用应使用 runtime-02 的准确表述，原 runtime-01 不应覆盖改名。

2. **原 P2：openBrowser 拒绝时启动诊断未被收进报告。已在源码关闭，失败路径未在本轮注入重测。** 浏览器创建完成后才加入 `browsers` 和 `launches`，见 [第82行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:82)。因此启动/CDP 建连失败时，原先只从成功创建的浏览器收集诊断会遗漏 helper 已挂在异常上的 executable/profile/PID/stderr/cleanup 信息。当前 [第163行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:163) 已保存 `error.launchInfo`；与 [browser-cdp 第123行](C:/Code/no-return/tools/lib/browser-cdp.mjs:123) 和 [headless-runtime 第192行](C:/Code/no-return/tools/lib/headless-runtime.mjs:192) 的清理后重新抛出路径一致。runtime-02 仅证明正常退出路径，不证明这个失败分支经过实测；也没有证据显示本次发生进程泄漏。

**当前证据支持什么**

- [场景第564行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:564) 与第567行分别调用 `add.sprite`，两个人物持有独立 position/facing/walkMs；[update 第192行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:192) 只推进当前控制对象，同时把两个 sprite 各自的坐标/帧写回。脚本在每段行走后断言非活动人物坐标与保存值完全相等。这里的“独立”有源码和实际键盘移动证据。
- [场景第572行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:572) 把两个 actor 和前景加入同一排序，使用实际 `setDepth`。人物按脚底 Y、前景按 anchor Y 排序；等 Y 时前景先绘，人物之间用 actorId 稳定破平。快照分别读取 [sprite.depth](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:268) 与 [foreground image.depth](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:289)，当前工具也校验其与 depthOrder 一致，故不只是检查一份未应用的排序计划。
- [switchActor](C:/Code/no-return/tools/verify-map-dual-actors.mjs:42) 发出真实 CDP Tab keyDown/keyUp（VK=9），随后断言活动人物改变；未通过 inspector 写状态。runtime-02 包含 player→companion→player 两次切换、两者的正反穿越以及非活动人物保持静止。

runtime-02 的选中屋檐组为 `south-gate-front-roof`，anchor Y=6968、两个前景片。下表数值来自保存的 JSON，Y 四舍五入至三位；截图为本审查直接打开的本地 PNG。

| 截图/阶段 | player Y / depth | companion Y / depth | 图像观察与可得结论 |
| --- | --- | --- | --- |
| [01-both-front](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/01-both-front.png) | 7035.679 / 14 | 7078 / 15 | 屋檐前可见两个相近、重叠的黑色人物形体；与双方位于前侧一致。 |
| [02-player-behind-companion-front](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/02-player-behind-companion-front.png) | 6749.694 / 12 | 7078 / 15 | 屋檐前只见一个人物；与快照及排序相符，单独的“另一个看不见”不能自动证明不可见的原因。 |
| [03-companion-behind-player](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/03-companion-behind-player.png) | 6749.694 / 13 | 6692.339 / 12 | 两个人物均不可见。角色间 depth 已反转，但该图没有可观察的角色相互像素遮挡，不能充当相互遮挡反转的图像证明。 |
| [04-companion-returned-front](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/04-companion-returned-front.png) | 6749.694 / 12 | 7073.668 / 15 | 前侧恢复一个可见人物；HUD 控制对象为观察体、脚底 Y=7074，与报告一致。 |
| [05-player-returned-front](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/05-player-returned-front.png) | 7130.984 / 15 | 7073.668 / 14 | 前侧再次可见两个重叠人物形体，实际 depth 次序再次反转。 |

两个人物使用相同 texture/tint，镜头随当前活动人物变化。01/05 中单靠像素不能可靠标识谁遮住谁，跨图直接差分也会混入镜头变化。03 的 HUD 现在显示观察体 Y=6692；runtime-01 的03/04中曾显示静止主角 Y=6754的历史不一致，不适用于当前 HUD 实现和 runtime-02。当前 [hudText 第612行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:612) 取活动 sprite，runtime-02 的03/04与各自快照吻合。

**仍需保持的证据边界与可操作建议**

| 项目 | 当前结论与具体建议 |
| --- | --- |
| 像素可见性 | 当前范围声明已经准确，不要求为了本次 depth 验证增加像素门槛。如果将来要宣称“两个角色相互像素遮挡正确”，应另选双方都可见、轮廓确有重叠且身份可辨的观察点，并留对应像素证据；03不能复用为该结论。 |
| JSON 可独立复算性 | [第110行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:110) 等检查只保存 player/companion，未保存该时刻的 `fragments`/`depthOrder`。因此 JSON 足以复算 actor↔actor 的符号次序，却不能单独复算屋檐 image 的实际 depth 比较。下一次自然迭代可在相关检查保存选中组各前景片的实际 depth、完整排序及 activeActorId；本轮不需补跑。 |
| 源码与服务的绑定 | runtime-02 保存的五个本地文件 SHA256 与审查时文件全部一致，并记录运行前后未变。[第16行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:16) 的 hash 清单没有覆盖所有纹理、helper 或实际 HTTP 返回内容；`ACCEPTANCE_URL` 可指向其他服务。故该记录证明本地这些文件稳定，不是任意外部 URL 与本地源码同版本的证明。主线程此次记录为本地 4179；复用到其他服务时应保留服务版本信息，不能把本地 hash 自动当成远端版本证明。 |
| 工具运行边界 | 当前文件顶层 [第80行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:80) 会直接启动浏览器，未实现 `--dry-run` 参数分支。调用者不能把 `node tools/verify-map-dual-actors.mjs --dry-run` 当只读配置查看；它仍会执行验收。本审查没有执行此命令。需要只读检查时读取源码/既有报告即可，无须为本次任务新增参数。 |

这些是证据使用及后续增强建议，不是本轮新发现的阻断性实现缺陷，也不构成新增人类审批要求。

**键盘、清理和默认入口核对**

| 路径 | 源码事实、已覆盖范围与未覆盖范围 |
| --- | --- |
| Tab 重复输入 | [场景第623行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:623) 同时要求 ready、Tab 未锁存、`!event.repeat`；切换后清空旧方向并锁存 Tab，keyup 解除。即使重复 keydown 未带 repeat，锁存也抑制再次切换。方向键使用 Set，不会因重复 keydown 累加位移速度。未发现直接的双切换错误；8项检查只包含正常短按，未覆盖长按 Tab、方向键按住时切换或焦点丢失后的输入序列。 |
| 焦点与监听器 | BLUR 清空键集合；[cleanup 第654行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:654) 移除同一 keydown/keyup/BLUR handler，删除自己拥有的 inspector，移除自己追踪的纹理。新增 companion 没有独立全局监听器。停止后重入、加载中关闭再重入未由本批浏览器脚本验证，不把正常浏览器退出等同于场景生命周期测试。未据此推断已存在泄漏或重入故障。 |
| 浏览器退出 | [工具 finally 第165行](C:/Code/no-return/tools/verify-map-dual-actors.mjs:165) 等待公共清理再写报告；helper 将清理异常改为 FAIL。runtime-02 记录独立临时 profile、`--headless=new`、本地调试端口、exitCode=0、profileRemoved=true，diagnostics=[]。它支持本次正常清理成功，不代表强杀、崩溃、启动失败各路径都在本次测过。 |
| 跨 PC 与输出目录 | 工具复用公共启动 helper；显式 CHROME_PATH 优先，没有新增旧 PC 可执行文件硬编码。ACCEPTANCE_OUTPUT 必须是新叶目录，已有目录会拒绝，省略时创建唯一临时目录，见 [helper 第63行](C:/Code/no-return/tools/lib/headless-runtime.mjs:63)。runtime-02 只实测本机 Chrome，不能据此宣称所有 PC/Edge 均经本轮验证。报告里的绝对路径是该次机器的记录。 |
| 默认入口 | [src/main.ts 第38行](C:/Code/no-return/src/main.ts:38) 普通配置仍以 TitleScene 开始；第44–49行只有 DEV 且 `campaignTileLab=1` 才加载此实验场景。该文件相对工作树基线无 diff。工具强制加该查询参数，因此其8/8不覆盖普通入口；旧单角色6/6也运行候选 URL。源码检查和 build 支持未把默认入口改成双角色实验，未声称本批另测过默认入口浏览器流程。 |

**候选、原始输入和生产声明**

[场景第245行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:245) 仍声明 candidateOnly、unreviewed、pending，collisionRegistered=false、productionSpawnAnchor=false；companion role 明确为 `independent-rendering-probe-not-production-npc`。HUD/警告保留未审候选、非正式遮罩、非 NPC/Boss、不能据此宣称 M04 通过等内容。新工具第91–95行实际断言候选、碰撞/出生边界和 companion role，report classification 明确不是 production acceptance。未接入 NPC AI、战斗/碰撞或生产出生点。

只读重算 polygon-audit/run-tFfRmF/input-hashes.json 中 design/ 下全部 **38个文件**的 SHA256，均与该审计记录一致，包含 layout、manifest、候选原图/遮罩及切片。当前场景 [第454行](C:/Code/no-return/src/scenes/campaign-map-tile-lab-scene.ts:454) 仍先在内存中 trim nearest-neighbour fringe 再提取前景；截图 HUD 的忽略数为1228。因而这些图像是该候选预览处理路径的证据，不能包装成“原始4096遮罩所有白像素已严格归属”或正式精修遮罩通过。没有生成修正遮罩或更改任何输入。

**既有验证结果核对（全部来自主线程文件，本审查未重跑）**

| 文件 | 读取结果 |
| --- | --- |
| [runtime-01.log](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-01.log) / runtime-01.exit.txt | 8/8 PASS，退出码0；历史名称问题保留。 |
| [runtime-02/browser-verification.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/runtime-02/browser-verification.json) / runtime-02.log / runtime-02.exit.txt | 8/8 PASS，5张截图，退出码0，diagnostics=[]；05:48:14.381Z–05:48:28.980Z。 |
| [jest.log](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/jest.log) / jest.exit.txt | 51 suites、499 tests PASS，退出码0。 |
| [typecheck-final.exit.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/typecheck-final.exit.txt) / typecheck-final.log | 退出码0，日志为空；早一轮 typecheck.exit.txt 也为0。 |
| [build.log](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/build.log) / build.exit.txt | 85 modules、构建成功，退出码0；保留日志中的大于500kB chunk 提示，不将其记成错误。 |
| [single-actor-regression.log](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/dual-actors/single-actor-regression.log) / single-actor-regression.exit.txt | 旧单角色6/6 PASS，退出码0；JSON diagnostics=[]，浏览器正常退出、profileRemoved=true。 |

**复核版本指纹（SHA256）**

| 文件 | 本次读取的 SHA256 |
| --- | --- |
| src/scenes/campaign-map-tile-lab-scene.ts | `4b0483c69d4ff4c49232d9a546ecf929ff2deec14d2e708ca739229d487236c8` |
| tools/verify-map-dual-actors.mjs | `a1c45522b3f4c2cd4594733f735d05c99362318733da36d3b967f541cbb58ece` |
| src/gameplay/level/campaign-occlusion.ts | `1ca29a1e8d2d3f3442d3f6e606b8720ff9936e7107f67fad9ba7ae41dafa0e39` |
| chapter-one-layout.json | `c9cc4ac91a71a6eb2ad0793d258cd65fc0caf96a51f7a68e14a688792507274c` |
| chapter-one-4096-tiles/manifest.json | `d7e9359d09ec8b860c599f96f356cababaf3d3d59a67fa182eeff7024a3886ad` |
| src/main.ts | `43433c1ec353a1ce98e3f60fe42f913435c8814d2701d44dabd5e2f6a2e96e3b` |
| runtime-01/browser-verification.json | `0e7eb36a20e29a568737f2d2a9bd198c24e5fa0e3445dead59999b7478fddba7` |
| runtime-02/browser-verification.json | `ddf8f540fb3ce9e54a6b00a8c7e037d933b62bc1cadf25a0ad3a7a98842d4a95` |

前五项均与 runtime-02.localSourceHashes 一致；该报告记录 localSourcesUnchangedDuringRun=true。历史报告和图片原样保留。
