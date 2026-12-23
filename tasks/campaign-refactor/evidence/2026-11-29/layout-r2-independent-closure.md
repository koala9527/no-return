# 血夜 v11 布局 r2 局部缺陷独立关闭

日期：2026-11-29（Asia/Shanghai）。审阅者：Agent。范围：仅复核 `arena-temple` 西南倒木已知交叠的修订，不进行全图净空或生产验收。

**结论：可以关闭先前报告中“正殿场地圈入倒木北端”的这一处局部标注缺陷。r2 将边界合理退至可见木料北侧；这不代表整个场地、其他路线或四场玩法通过。**

已重新用 `view_image` 实际查看 [01-blood-night-v11.png](C:/Code/no-return/design/validation/ink-maps-2026-11-20/revisions-2026-11-28/01-blood-night-v11.png)，读取并对照[原布局 JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review.json)、[r2 布局 JSON](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-review-r2.json)及[先前独立审阅](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-independent-review.md)。另在内存将原边界与 r2 边界叠在原图局部，和未叠线图放大对照，未写衍生图片。

原凹角横边是 `(494,451) → (576,451)`，倒木近竖向木料顶端约伸至 `y443`，见证点 `(500,447)` 位于可见木料上。r2 仅将最后两个顶点的 y 从 `451` 改为 `435`，新的横边位于该木料顶端北侧的露明地面，没有为了排除一个点而把边界移到木料的另一处。作为局部保守退让，这一修改合理；不是木料精确分割，也不是角色安全边距。

本次独立计算结果与 r2 修订记录一致：

- `(500,447)`：原多边形内为 `true`，r2 内为 `false`。
- 鞋带公式面积：`31676 → 30364` 原图像素平方，减少 `1312`；这些是结构多边形面积，不是已测可走面积。
- 对整幅 1254×1254 图像的像素中心作两版多边形集合比较：新增 `0`、移除 `1312`；所有移除中心均位于 `[494,435,82,16]` 条带内。此计算只用几何，不用亮度阈值或图像分割认定地面。
- JSON 递归差异仅涉及日期、修订／追溯元数据、上述两个顶点及 `arena-temple.groundEvidence`。其余三个 arena、主路／支路、portal、gap、顺序和 checkpoint 与原版相同。更新后的地面证据明确限制为已知局部修正，不再声称全场逐像素避障。

已读取[原结构验证记录](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-28/blood-night-v11-layout-verification.json)与 [r2 验证记录](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/layout-r2-verification.json)。**原始结构 `PASS` 仅是源绑定、字段、引用／坐标及待审状态的数据检查，不检查图像语义交叠。** 原版结构 PASS 与后来发现倒木交叠并不矛盾；不能将该 PASS 追溯解释为视觉净空、通行或 M01 通过。本次独立复算支持 r2 的局部几何结果，也不扩大其含义。

以下边界继续保留：

- `gap-gate-south`、`gap-gate-north` 均仍为 `polyline: null`、`status: ambiguous`；未自动连接被门楼遮住的端点，主线仍未闭合。
- 五个 checkpoint 全为 `ambiguous`，六条主路及一条支路的 `clearanceStatus` 全为 `ambiguous`。竹梢擦边、钟楼石墙窄缝、门下地面、山门东出口及担架转弯、各场动作余量仍未证明；不承诺其他图像空间全净空。
- 世界转换仍未建立，角色比例、碰撞／出生、机关和运行验证未增加。殿前候选与正文殿内交手的对应仍待人工裁定。
- `status: proposal-not-approved`、`userReview: pending`、`artReview: pending`、`productionApproved: false` 均未变。局部缺陷关闭不是用户／美术批准，也不批准 M01 或任何生产配置。

实际文件 SHA-256 已独立复算；v11 的 PNG 元数据为 1254×1254，原／r2 的图源路径、哈希与尺寸均匹配。r2 的原 JSON 及先前独立审阅哈希引用也与实际文件一致。

| 对象 | SHA-256 |
| --- | --- |
| 原布局 JSON | `416ffd1414fb072469aa0496132bd7cb94a12005d3ebd7245a303d90965885d0` |
| r2 布局 JSON | `a42a2bfcfc609476e8c67b7b8c7a44d0bc51ebaa21d1214ee2c5647f124b35b5` |
| v11 PNG | `37d5f4a852f201668bee0fb62f30d87bc68b9e4761b0b42c82384c3929c1df00` |

本次仅新增此报告；未修改 JSON、PNG、历史证据或其他文件，未执行会落盘的既有验证脚本，未使用 Computer Use、桌面或浏览器，未进行游戏运行测试。
