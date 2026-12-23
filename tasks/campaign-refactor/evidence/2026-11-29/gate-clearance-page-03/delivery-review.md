**南门净空独立页面交付与修复记录**

记录时间：2026-11-29T14:40:51.530Z。最终关键页面检查8/8 PASS；这是Agent页面与几何展示检查，人类/艺术pending、productionApproved false。

独立入口：[gate-clearance-review.html](C:/Code/no-return/tasks/campaign-refactor/review-2026-11-28/gate-clearance-review.html)。配套JSON保存完整v2提案及来源绑定。没有改主index、build-campaign-review、旧相位页、原提案JSON/MD或图像。

实现：原7px与旧9.5px各有静态/北一步/南一步三项反例；新33px使用完整variant、19阶段、新门铰及三块固定框。分支每次从自身完整几何重建。手动阶段/滑条/端点按钮，无自动播放。v14在独立图像区完整展示，不作为候选地面底图。

刀域：170world/80°压力域与现有60world/60°长刀参照并列说明；刀源为候选手枢轴，非引擎已接入位置。射线采用真实多边形边相交的首次正交点，加入角点事件；QA用不同的slab算法独立比对固定90°门下各射线。完整容差脚框、柱影轮廓与33px平台分别显示，非攻击相位清空全部刀域/影区/guard。实体柱墙/门框在刀域之上保持可见。

验证使用本机Chrome独立headless进程、新profile、file URL与CDP鼠标/键盘。未连接现有浏览器；profile清理完成=true。未运行游戏或完整回归。浏览器错误0，所有请求为file/data。

**证据链**

- gate-clearance-page-01：RED，脚本模板换行转义错误导致初始化失败。字面错误、截图、当时构建器/验证器/HTML快照均保存。随后改用String.raw保持内嵌脚本转义，验证器正则也同步处理。
- gate-clearance-page-02：自动检查8/8 PASS；实际view_image查看桌面/窄屏截图后发现柱影内部描边过密及蓝影盖柱。visual-review.md和pre-visual-fix快照保留。
- gate-clearance-page-03：修正仅描外轮廓，实体保持在影区上方；新断言检查影区无内部stroke、外轮廓数量、绘制顺序。最终8/8 PASS。实际查看02-column-shadow-full-box.png与06-narrow-controls.png，柱体可见、条纹消失，390px控制与失败对照可读。

**覆盖限制**

- 检查全部19阶段条目与完整数据绑定，但仅实际操作所列关键相位，并非每相位所有时间点穷举。
- 原7px/旧9.5px是独立失败对照，未伪装成完整新门战斗分支。
- 正向/反向分支切换、相位清域、弧长中点、45°门/随门弧、终点返程、360独立扫掠子路径、44/40脚框与窄屏操作均核验。
- 当前attack-sector无墙遮蔽；显示截断不会改变游戏。170刀域与80突进失败、门挡刀未完成继续明确保留。
- 没有重新批准6144世界尺寸、NPC体型、动作接触、M01/M04或B门槛。新底层、墙肩与门框仍需美术重绘。

**当前交付哈希**

| 文件 | SHA-256 | bytes |
| --- | --- | --- |
| tools/build-gate-clearance-review.mjs | 3f3c6551c545905a93a5b6fb8c622191657078531c0712c278233027a96af22f | 24695 |
| tools/verify-gate-clearance-review.mjs | f2a6c90b05efcb84be4f89e93f40896588f22b44eee0bb573c3f3ae7a6b1f365 | 19845 |
| tasks/campaign-refactor/review-2026-11-28/gate-clearance-review.html | 028696318e0639cea2f8e2f42f6cae2a617688ae80955ddc20ad404d7f6d6a45 | 370538 |
| tasks/campaign-refactor/review-2026-11-28/gate-clearance-review.json | 70c54b2eab5848005aa104cd72c7c09f68916598a0826b62d9f8daf2b5c130ea | 759806 |

原提案SHA-256仍为276e0ae62677e0de4a3b37e14062cea5d2bf5531672b70c77ea6c1ecb38319cb；v14仍为390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8。绑定文件在QA前后及交付时一致。详细交互结果见本目录verification.json，字面输出见stdout.txt，截图见01–06 PNG。

复建：node tools/build-gate-clearance-review.mjs。复测：node tools/verify-gate-clearance-review.mjs --out <新的evidence子目录>；既有证据目录会被拒绝覆盖。
