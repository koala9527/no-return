**南门净空独立页面 QA：PASS**

执行：2026-11-29T13:54:39.738Z → 2026-11-29T13:54:42.202Z。

仅使用新建隔离配置的 headless 浏览器，file URL 与真实CDP鼠标/键盘操作；没有使用现有浏览器、桌面或Computer Use。页面渲染验证不批准物理、武器、世界大小、M01或美术。user/art pending，productionApproved false。

- PASS Source bindings, full proposal data, pending flags, 19 phases and separate original image
- PASS Real CDP slider at 50%, door rotation, NPC arc, full AABBs and 360 independent sweep subpaths
- PASS Arc-length path across unequal segments and real endpoint button
- PASS 170 versus source 60, angle-event contours, slab first-hit oracle and whole guard in pillar shadow
- PASS Both attack phases bind independently; recovery/window/return clear every attack visual
- PASS All three branches rebuild exact floors/walls; no new door, actor, attack or phase leakage into old failures
- PASS No automatic playback; 390px controls, real narrow selection/slider and reset remain usable
- PASS No browser errors, no remote requests and all bound inputs unchanged during QA

浏览器已关闭；隔离profile清理状态：true。

限制：只检查所列关键相位和三分支切换，不是全游戏回归；170是压力刀域，60只作现有配置对照；源attack-sector无墙遮蔽。柱影解析条件依赖固定刀源，平台净空不等于全平台安全。

来源哈希、交互状态、射线检查与启动参数见verification.json，字面输出见stdout.txt/stderr.txt，截图见本目录PNG。
