# v7审阅页交接与目视记录

2026-12-01。新增 `tools/build-bell-sequence-v7-review.mjs`、`tools/verify-bell-sequence-v7-review.mjs` 与 `review-2026-11-28/bell-sequence-v7-review.html/.json`。旧v6 builder/page/verifier、v7模型/计划、主文档和索引未改。页面保持用户/美术pending、productionApproved=false，不提供审批按钮或生产接线。

最终隔离无头运行 `bell-sequence-v7-ui-03`：**6/6 PASS、exit0**。所有命令均通过已有 `run-spatial-v6-command.mjs` 执行，实际argv/退出码/stdout/stderr/脚本前后SHA留在同日 `bell-sequence-v7-ui-*-build.*` 和 `bell-sequence-v7-ui-*-runtime.*`。最终build是04，runtime是03。不是对已打开浏览器的控制，没有CUA或桌面操作。

页面读取唯一冻结v7：plan `c3f45d508e326f49c9fbe0014671eed17e9fb1da19c1a81af3c12bd20274e59d`、module `4b30e29ca8f061f62721ddc0bb401b62a32255ab267dd581ec393fee0d13898e`。packet绑定27项直接输入/来源记录、采样模块、构建器、验证器、browser-cdp/headless-runtime、命令记录器、独立报告、TypeScript包及转译源码。历史记录中的旧运行哈希不递归冒充本轮模块依赖。runtime另绑定生成HTML/JSON与Chrome实际二进制SHA、版本、独立临时profile/端口/参数；运行后变化列表为空、浏览器诊断为空、临时profileRemoved=true。

显示内容：

- XY/XZ/YZ默认全楼总览，覆盖原地面、架、栏柱和所有器物；可切机构近景，明确标出画幅外组件未删除。111移动、151固定、73支撑及17有限人体逐件绘制；包络叠加可开关。
- 带孔盒在三视图只画外轮廓及孔道虚线。槽放大图按y=595.5切XZ材料截面，用evenodd扣除有限孔；另画板孔x955.2与固定孔x957.4的局部YZ端面。XZ垂直显示比例为水平的3倍，页面明确说明；YZ端面等比例。
- 完整44长/r1刀鞘、固定孔座、实体托条、移动孔均实际绘制。显示实际/请求板深，8000ms为0.4/2。孔中鞘截面与孔余隙可区分，验证读取Canvas实际材料/空孔/刀鞘像素，未只断言渲染标记。
- 5500ms前不画玩家；页面明确inactive不代表完成楼梯躲闪。之后仅显示全44脚本玩家包络，未伪装成有限玩家手姿或玩法成功。
- 同一9秒时钟，播放/暂停/重置、50ms键盘步进、手动滑条、相位下拉、预设相位按钮；默认不播放。视图失焦、窗口失焦、隐藏均暂停。运行测试实证为本页原生focusout暂停，未将其夸大为OS切换窗口实测。

实际CDP检查：无JS seek、DOM赋值、dispatchEvent或虚拟时间。用Input.dispatchMouseEvent/KeyEvent点击、原生select/range、Space/R/箭头、纵向/横向滚动。页面最终记录84个received事件；其中21个click/keydown/input/change均isTrusted=true，含原生滑条input和下拉change。完整RAF播放跨越12个相位边界各一次，连同初始相位共13相位；手动seek另外记录，不算完成前段。暂停保持时间、终点停9000、重置清phase traversal、失焦保持时间均通过。390×844无全页水平溢出；槽面板使用明确局部横向滚动显示孔端面。

失败历史保留：

| 记录 | 实际结果 / 修复 |
|---|---|
| ui-01-build | exit1：首次构建递归追历史记录，误把旧interior-study执行SHA当当前输入。修为严格验证直接输入/声明来源记录，不改旧证据。此轮无页面产物。 |
| ui-01 runtime | FAILED，1项通过。压板0.4时刀鞘已贴孔上缘，像素测试错误地从该接触区采“空孔”。改为真实下侧余隙，仍要求材料/孔/鞘三者像素有别。保留截图、输入、源码与旧产物快照。 |
| ui-02 runtime | FAILED，5项通过。像素读回触发Canvas性能warning；修为明确willReadFrequently。实际目视另发现板孔端面越界覆盖纵剖区，修为面板内裁切并标“局部端面”。失败目录未覆盖。 |
| ui-03 runtime | PASS，6项通过。最终截图已实际用view_image检查，端面越界消除，孔材料/刀鞘/托条清晰可见，窄屏显示与滚动一致。 |

实际目视文件：`01-overview-inactive.png`（完整总览与inactive）、`03-slot-bore-rest-retained.png`（实际0.4/请求2、纵剖、两孔端面及托条）、`07-narrow-slot-endfaces.png`（窄屏局部横滚）。另留第三摆、原生播放第三摆、末端和窄屏控件截图。画面可用作几何审阅；不含最终美术或真实物理，不把机构二维投影重叠说成实体碰撞。

冻结SHA：

| 文件 | SHA256 |
|---|---|
| build-bell-sequence-v7-review.mjs | 2adcaed548f4a56592bb83c928024d5048ea34d9d17c2f2679e3dcb6b8412fa9 |
| verify-bell-sequence-v7-review.mjs | f1801ac5629bc99ec0aee2d2a1334901bb40065e3584d3b6e5660cc2b8bcebeb |
| bell-sequence-v7-review.html | 07b720595caefda73fd40200304a43754c8a303f848ed62cbd299310a02cdb6c |
| bell-sequence-v7-review.json | f85a641221461681efd0896077515657fff120661e85009cfc7c7cf54cca906b |

`verification.json`是实际运行明细，`received-trusted-events.json`与`sent-cdp-inputs.json`分别记录收到/发出的输入，`final-state.json`是结束状态。完整冻结文件及证据hash见本目录freeze.json。Dewey可在当前冻结文件上独立审查；本轮UI PASS不扩大其先前12项几何通过范围，也不关闭玩家避让、有限手姿、自由转动、扶柱送钟、承载、M01或人类/美术审批。
