# 供桌取灯独立审阅页：隔离 QA 与图面复核

日期：2026-11-29。制作／验证与截图复核：Agent。真实用户／美术均 pending，生产未批准；没有新增人类参与者。

已新增 [temple-contact-review.html](../../../review-2026-11-28/temple-contact-review.html) 和 [同名数据包](../../../review-2026-11-28/temple-contact-review.json)。旧四场相位页、index、build-campaign-review、原提案及图片均保留。最终机器结果见 [final-verification.json](final-verification.json)，完整原生 CDP 操作、关键状态及清理结果见 [qa-02/verification.json](qa-02/verification.json)。

## 页面交付

- 旧方案保留灯 `(625,184)`、沈脚点 `(625,216)` 及 **156.7846889952153** 世界单位的未闭合缺口；旧模式无新构件、无虚构手点，也没有把原灯与台座重叠标成新支撑例外。
- 新方案读取原 v2：灯初始 `(627,208)`；连体承灯面 `[621,188,12,23]`、托架 `[623,204,8,7]`。原供桌／台座 `[570,168,111,43]` 始终完整显示与参与投影交集检查。
- 29 个主阶段、5 个取消阶段全部可选；手动滑条按折线弧长查看位置。伸手→抓持→原位提起→抽离 `(627,208)→(627,213)→(629,214)`→旧路线无跳点。取消按钮只在抽离终点启用，反向退回完整新初态。「下一阶段」只在阶段终点启用；任意相位／方案选择明确是独立审阅跳转。
- 44／40 完整脚框、18 灯底座、26 灯外包络、假设手标记、静态供桌、新承灯面和托架各有独立图例。原供桌没有被挖空；橙斜线交集逐条列出自身支撑例外，红斜线保留未解决投影冲突。携灯者投影接触另分类；演员脚框没有支撑例外。
- `lift` 为无单位的 0→1 状态比例；原位提起时灯 XY 固定，实际灯高显示未知。抓持在接触阶段终点切换，上提开始解除支撑，下降结束恢复支撑，再由下一阶段松手。没有用屏幕向上偏移伪装真实高度，也没有自动播放／骨骼／物理／动画通过宣称。
- 右侧仅原 v14 同范围裁取，无新家具或角色叠图。1254²图片与6144²世界假设明确分开。局部近景外的玩家仍在全殿定位小图和坐标状态中可见。窄屏改为上下排列。

## 实际执行与结果

```powershell
node --check tools/build-temple-contact-review.mjs
node --check tools/verify-temple-contact-review.mjs
node tools/build-temple-contact-review.mjs
node tools/verify-temple-contact-review.mjs --out tasks/campaign-refactor/evidence/2026-11-29/temple-contact-page-01/qa-02
```

上述命令均退出 0。构建的字面命令、起止时间、stdout、stderr、退出码保存在 [build-execution.json](build-execution.json) 及同目录日志；页面 QA 的对应记录保存在 `qa-02/execution.json`、`stdout.txt`、`stderr.txt`。再次执行验证器须提供新的 `--out`，已有证据目录会被拒绝。

最终 **9/9 检查通过**：34 个阶段的起终点及相邻边界核对、170 个姿态样本、12 条旧路线逐点保留、3 个负向控制；另通过真实 CDP 鼠标点击和 Home／方向键／Enter／PageUp 操作 select 与 range，共记录56项控件操作。没有通过 DOM 赋值、合成 change/input 或页面状态 setter 来驱动待测控件。

关键浏览器见证包含伸手中点 `(627.5,210.591796875)`、提起50%时灯仍在 `(627,208)`、抽离中点沿第一折线段、准确接上旧携带点 `(629,214)`、取消五阶段完整退回、旧新切换不泄漏支撑例外、后续阶前受支撑后松手、柱脚 `(546,284)` 及最终回门槛。页面静置350ms和窄屏滚动均不推进姿态。

负向控制保留：沈脚点 `(625,200)` 仍与台座冲突；灯移到承灯面之外不能获支撑例外；抽离路径中的外部障碍也不能获例外。当前姿态交集显示不是另一套连续扫掠或真实物理认证。

1440px与390px页面无水平溢出，浏览器诊断为0，页面不请求外部网络。新启动 headless 浏览器使用独立临时 profile，最终 `profileRemoved: true`。12项原文件在本轮QA前后哈希相同。没有 Computer Use、桌面、已有浏览器、代码提交或子代理。

`qa-01` 首轮也为9/9，完整保留。实际看截图后发现旧缺口画布文字对比度偏低，最终改深色，并限制「下一阶段」只能从终点进入；另补了高度／支撑明细截图，触发 `qa-02` 最终复测。没有覆盖第一轮证据。

## 实际截图复核

本轮用 `view_image` 实际查看原 v14 和页面截图。最终复核文件：

- [提起50%／支撑交集明细](qa-02/02b-lift-support-details.png)：灯和手标记都仍与承灯面有投影交集；旁列交集数值，明确实际灯高未知，不误报无碰撞。右侧 v14 没有画新增承灯面。
- [切回旧缺口](qa-02/06-old-gap.png)：新构件消失，灯回到 `(625,184)`，旧156.78文本和红色交集保留。
- [390px上下排列](qa-02/08-narrow-reference.png)：图例与原图分开，旧缺口文字对比度已改善，无横向裁切。窄屏图内标注较小，精确数值仍由下方文字状态提供。

其余关键截图及机器坐标见 `qa-02/01-supported.png`、`02-lift-half.png`、`03-withdraw-half.png`、`04-old-route.png`、`05-cancel-return.png`、`07-narrow-top.png` 与 `verification.json`。

## 哈希与证据边界

| 文件 | SHA-256 |
| --- | --- |
| tools/build-temple-contact-review.mjs | `b63c6b0ee476f45e7adeb1758b907afe60e2f75339a6c89188e06d74b55c040b` |
| tools/verify-temple-contact-review.mjs | `fe599f3c146167ef1b778a550832033643306fec2fe164faf6f9df78ab8ce8f7` |
| temple-contact-review.html | `4c99754aef2c9efe5b089f563846fbb904d2e905996ca38ae5a169d8b862f036` |
| temple-contact-review.json | `840b0f66bf57d3d4c6ff4b6e027ccd265971278ec0336338d9484a1943a31016` |
| 原 temple-lamp-contact-v2.json | `608501db435b85ddf4e22d0ffb394870e1bb76fb47c4051860dcfd9e9580df2e` |
| 原 v14 PNG | `390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8` |

本页只落实人工可审阅的候选点列和接触顺序。真实肩／肘／腕、臂长、手性、灯高、抬升净空、动作时长及新家具美术仍未闭合；26外框是候选量尺。新设计仍需真实用户／美术审阅。原 v1 缺口未被追溯改成通过，v17及其他新修图未用于本页。没有重新声称581断言／1664解析器调用在本轮执行，也没有把页面QA变成完整章路线、Boss、出生、高清或生产批准。
