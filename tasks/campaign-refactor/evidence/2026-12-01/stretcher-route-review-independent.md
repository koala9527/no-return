2026-12-01，只读审查 `tools/build-stretcher-route-review.mjs` 和 `tools/verify-stretcher-route-review.mjs`：**未发现阻断当前冻结担架候选预览的具体缺陷，现有runtime01的4/4、419次观测与保存页面、packet、模块及plan一致。** 两项非阻断问题如下。没有改作者文件、重跑浏览器或修改旧证据；本轮仅新增本报告。CLI执行保存页面脚本的最小显示反例不算浏览器验收。

| 级别 | 具体问题 | 影响与建议 |
| --- | --- | --- |
| P3 | builder第34、42–43行：seek仅增加计数并改时间，没有分割visited/playedMs的连续播放片段，UI仍显示“已连续经过阶段”。 | 在CLI VM中执行保存HTML原脚本（惰性DOM/canvas替身，无浏览器），先原速推进100ms，再拖到turn-7起点43047.846889952154ms并推进100ms，结果visited为turn-0、turn-7，playedMs=200，seeks=1，UI却写“已连续经过阶段2/29”。建议改为“已播放触及阶段”，或seek后将连续片段证据独立计数。runtime01的seeks=0且playedMs=duration，未受此缺陷影响。 |
| P3 | verifier第25–27、32行：“native time/原速”只检查自报逻辑timeMs增量和以同一增量计算的位移速度；deadline只有超时上界，没有独立单调墙钟与逻辑时钟比值断言。 | 若未来页面误改为2倍advance，220ms外部轮询对应约440ms逻辑增量，仍满足delta<1500；位移对逻辑时间的120world/s界限及playedMs=duration也都可能通过。建议对不含暂停/seek的完整播放段记录外部单调起止并核对逻辑时钟增量，保留合理调度误差。这是测试缺口；当前源码没有倍速，实际运行也没有加速见证。 |

审查初读时发现关键转角截图的可选记录风险；**最终复核的当前verifier第32行已明确 `assert.equal(turnCaptured,true)`，与最终读取的runtime绑定匹配，故不列为现存缺陷。** 本次turnCaptured确为true，turnWitness为turn-7/t44215.3ms，`02-former-red-turn.png`实际存在且已用本地图查看：担架在414,748转角旋转，黄色运输预留、白色本体和两紫色完整脚框可见，绿转弯台与旁侧红石包络区分清楚。没有把包围盒的视觉重叠误报为实碰撞。

声明与实现的对应关系：

- 页面明确写“编排路线、平面占位、非手部接触/负重/生产地形”，verifier的limits也明确不是手动操控搬运。真实Space/R和按钮只驱动play/pause/retry；运输位置/朝向由冻结timeline按smoothstep计算。这种预定路线播放不应称真人搬运或实际抬持操作通过，当前文案没有这样宣称。
- build先核对plan来源哈希并要求 `validateStretcherRoute(plan).clear`，再输出HTML及packet；页面session再对私有克隆求证，unsafe证书不允许播放。图像仅作统一缩放/平移背景，地面和独立障碍来自明确ground，未通过像素亮暗、遮罩、缩小脚框或场景切换造通路。这里不调用真实玩家resolveMove是该编排运输候选的明确范围，不是单人真实输入路线测试。
- 平移使用真实多边形端点凸包扫掠；转动使用中点形状加位移/角半径保守界限，未决区间失败。两carrier仍是世界轴40×40脚框，未旋成窄条混入180×44运输预留。该模块的平面证明不证明坡高、骨骼、握持或负重；本轮只核对build/verify如何消费证书，不重做Parfit整套证明。
- 原速播放取RAF `now-last`，每帧上限100ms；卡顿会舍弃超出部分、延长墙钟播放时间，未见时间加速或瞬间跳到下一phase。seek明确暂停并另记次数，retry清visited、playedMs和seeks。当前验证从retry零点连续播放，不调用seek或直接写位置。
- 原生输入辅助模块browser-cdp/headless-runtime均已纳入runtime sources；收到10条trusted输入记录，包括Space、R、按钮和blur。所有观察使用只读getter，没有位置/层/时间注入。公开snapshot深拷贝记录，未见存档、剧情事实或游戏进度写入。

对实际runtime01记录的独立核对：

1. packet.plan与冻结 `exterior-rescue-v3.json`深相等，HTML内嵌packet一致，两段interior/transport转译输出与当前模块一致。runtime sources和sourceBindings全部匹配，stdout/stderr哈希匹配execution，实际退出码0，browserDiagnostics为空。
2. 419次观测的center、angle、phaseId逐条用冻结timeline独立smoothstep公式重算均一致；每个保存carrier多边形的世界X/Y宽度都为40。这里只是对保存轨迹/尺寸作一致性核对，不用它冒充新增连续避障证明。
3. 最终时间、duration和playedMs均为98222.009569378ms，seeks=0、visited=29、center=[780,940]。整次运行从11:57:18.827Z到11:58:59.885Z约101.058秒，包括启动、暂停/重试、失焦与布局操作；与98.22秒片段相符，没有本次跳时或加速反例。
4. 原生暂停冻结、R回起点、完整播放、失焦暂停、视图/结构开关与390px无横溢检查有实际记录。没有实测拖动时间轴、手动转向、人物手脚动画、触屏搬运或狭路自由操控；不将其列为4/4包含的内容。

最终审查绑定：

| 文件 | SHA256 |
| --- | --- |
| tools/build-stretcher-route-review.mjs | e654dc925f2469cf0fbbe57bbf0e518c1b969f337fe612196e4153b7b999d3c9 |
| tools/verify-stretcher-route-review.mjs | 4d09ad5b3fd283c53624052db98e8b005efc477f3d5c2a861c82ce2579676322 |
| tools/lib/stretcher-route-study.mjs | 4481d549dc5e073ce114ffc3c2bbf368d5b89252478994013a90e83c489909c6 |
| exterior-rescue-v3.json | 9196654d9ac89faf7f63235f6389b13798b6f1658647f5a8f91a756ea6c0985e |
| stretcher-route-review.html | 36974e5ab75dae0e02ee90c39c1cc21ea082ad0bc62a866586d345f51fbb4462 |
| stretcher-route-review.json | 20e5ea62ecda8f6d493b00688d7c85f9097365846109b05356e133980c9004e5 |
| stretcher-route-review-runtime-01/verification.json | 843fef0b45f80acea13c67e5d22e664dc68d36be6b83f616d0cc47153a21db61 |

结论限于冻结A案的编排运输预览与证据消费方式。新增分圃、转弯台、盖沟面仍需用户/美术审阅，M01–M04仍pending，首次玩家0/5不变。
