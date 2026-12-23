审阅日期：**2026-11-29，Asia/Shanghai**。首读约14:18，修复及最终内存核验至14:29。对象是 [build-campaign-scale-study.mjs](C:/Code/no-return/tools/build-campaign-scale-study.mjs)、现有 scale-study.html／json，以及[源码量尺审计](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-11-29/spatial-scale-source-audit.md)对应实现。

结论：**未发现当前四向裁帧、脚点、148.48显示倍率、44脚框或图像—世界—相机换算错误。发现近战／环境受击说明容易误导，以及加载完成前方向键会抛异常；已仅修改 builder 修复。** 已生成包保持原字节，主代理重建后才会得到这些修正。本结论是源码与内存算式审阅，不是页面视觉验收、游戏运行验收或世界尺寸批准。

审批仍为 `userReview: pending`、`artReview: pending`、`productionApproved: false`；`collisionVerified/runtimeVerified/worldSelectedOrApproved` 均为 false。

**发现与已做修复**

| 发现 | 证据、影响 | 当前处理 |
| --- | --- | --- |
| P2：实线蓝圆“受击目标参考”与刀程扇形并列，缺少中心夹角、玩家／敌人半径及环境机关AABB的区别 | 修复前builder第76、99–100行只画半径22圆和60／60°扇形。实际[attack-sector.ts:18](C:/Code/no-return/src/gameplay/collision/attack-sector.ts:18)允许距离加目标半径，但26行仍只测目标中心夹角；[battle-scene.ts:949](C:/Code/no-return/src/scenes/battle-scene.ts:949)对敌人用20，对玩家用22；[hazard-field.ts:59](C:/Code/no-return/src/gameplay/environment/hazard-field.ts:59)对环境机关用脚部AABB。若凭蓝圆与扇形相交判断，则会错误扩大角度，也会把旧敌人20当成玩家22。 | [builder:92](C:/Code/no-return/tools/build-campaign-scale-study.mjs:92)、96明确绿框同时供移动与环境机关受击参考，蓝圆改虚线；解释距离≤刀程＋目标半径且中心夹角≤半角。写明长刀对旧敌人中心距上限80，A/B都是玩家规格量尺，B不代表敌人判定体。只解释，不新增命中模拟。JSON增加`rulerSemantics`。 |
| P3：图片未加载完即按方向键，actorA尚未初始化 | 修复前builder第107行直接`actorA.x += ...`；延迟Image.onload的Node内存复现得到`TypeError: Cannot read properties of undefined (reading 'x')`。图片失败后也可能继续遇到同一问题。 | [builder:125](C:/Code/no-return/tools/build-campaign-scale-study.mjs:125)和126对指针／键盘入口加入`if(!ready)return`。加载前输入不改变位置；未增加游戏或物理行为。 |

另做同范围说明修正：

- [builder:97](C:/Code/no-return/tools/build-campaign-scale-study.mjs:97)保留200无卡基础，新增从实际`CARD_CATALOG.light-step`读取1.1倍并展示220条件速度；260明确为灰盒／无碰撞切片来源。原版没有把220当200，问题是原版未明确解释220的条件。新增乘积在展示参数处保留6位小数，避免JS把220显示为220.00000000000003；未修改游戏数值。
- 身体帧、脚框、刀程和基础移速的文字由已读取参数生成，统计处不再另写44常量；标出黑色脚点十字。没有用128／148.48帧宽作为身体碰撞，也没有给44脚框或60刀程再乘1.16。
- [builder:98](C:/Code/no-return/tools/build-campaign-scale-study.mjs:98)明确相机仅是固定查看中心的名义viewport/zoom，不含跟随、前看、死区、边界钳制或HUD。未更改原换算逻辑。
- `sourceBindings`由11项增加到18项，新增卡牌及显示／碰撞／受击／卡牌组合语义源文件哈希。读取源码绑定并不自动证明未来版本仍保持同一语义，变更后仍须重审。

**逐项独立核对结果**

| 项目 | 核对结果 |
| --- | --- |
| 真实精灵及朝向 | 实际使用`view_image`查看[512²精灵表](C:/Code/no-return/public/art/actors/player/sheet-transparent.png)：四行是下／左／右／上；与[action-choreography.ts:66](C:/Code/no-return/src/gameplay/animation/action-choreography.ts:66)一致。builder北row3、东row2、南row0、西row1，第0列裁128²，未镜像或错行；北角−π/2、东0、南π/2、西π与Canvas的Y向下相符。 |
| 脚点与显示缩放 | 原点`(64,114)`、倍率1.16，故中性帧为148.48²。绘制左上`x−74.24z,y−132.24z`，帧内脚点回算恰为逻辑点`(x,y)`；与[fighter-avatar.ts:55](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:55)一致。透明边缘没有被当成碰撞。当前是中性定格，不含攻击／闪避编舞。 |
| 脚部／受击范围 | 玩家移动是中心±22的44² AABB，[battle-scene.ts:309](C:/Code/no-return/src/scenes/battle-scene.ts:309)与[move-resolver.ts:40](C:/Code/no-return/src/gameplay/collision/move-resolver.ts:40)一致。环境机关对玩家也使用44²；近战蓝圆仅是半径参数示意，不能当成通用受击轮廓。修复后说明区分成立。 |
| 基础数值 | 200基础、220轻身条件、50无阻挡闪避、80无阻挡突进、长刀60／全角60°、玩家22／敌人20与源码一致。方向键固定10世界单位是量尺位移，不模拟每秒200；没有将260代入正式角色尺。 |
| 图像与世界 | 定义`s=W/1254`，原图坐标以`s×z`绘入Canvas；整张底图设计宽为`W×z`。角色／脚框／刀程以世界长度乘z，不能再乘s。当前实现正确。随着W增大，同一角色覆盖的原图像素变少；这不是角色显示比例丢失。 |
| 相机及CSS | 这是相机裁切视窗，不是整图缩略尺，因此世界长度乘z正确；名义视野`1280/z×720/z`。CSS将整张Canvas等比缩放后，指针用`canvas.width/rect.width`和`canvas.height/rect.height`还原设计坐标，再除`s×z`；双向换算在测试组合中一致。不会把CSS像素当世界单位。 |
| 尺寸／缩放切换 | 世界宽度切换保留A/B原图坐标，所以现有A/B世界间距会随W变化；reset时才重新设B距A110世界单位。界面未声称该间距始终固定，不判为bug。它们不代表已确认出生点或敌人站位。 |
| 图像来源与状态 | 首读时HTML内嵌packet与现有JSON一致，11项已有来源SHA均匹配实际文件。v13/v14原图SHA和1254²尺寸由builder的内存前半段再次核验。原图坐标和标记未转换为碰撞／可走区，审批false/pending未被修改。 |

**字面验证结果与方法**

没有执行builder末尾`mkdir/writeFile`。仅在CLI内存中截取末尾写盘段之前的源码，依赖注入只读`readFile`、TypeScript及sharp，生成待检查字符串；随后用Node VM、惰性Image对象和记录Canvas调用的桩运行客户端。没有打开浏览器、DOM渲染器、桌面或游戏，也没有写临时脚本、测试文件或生成包。

修复前的既有页面脚本，Image.onload保持未完成：

```text
PRELOAD_ARROW: TypeError: Cannot read properties of undefined (reading 'x')
LEGEND_EXPLICIT_ENVIRONMENT_AABB: false
LEGEND_EXPLICIT_CENTER_ANGLE: false
```

当时另一次粗略`/220/`匹配得到true，但匹配的是含哈希的整份HTML，不能作为220文案证据；此结果未用于结论。修复后检查的是完整的可见说明字符串。

修复后内存Canvas记录与交互算式：

```text
PRELOAD_INPUT: PASS (keyboard and pointer ignored until ready)
RULER_TRANSFORMS: 96/96 PASS (2 maps x 3 worlds x 2 zooms x 4 directions x 2 CSS widths)
```

96组涵盖v13/v14、W4096/6144/8192、zoom1/1.055、四向裁帧、CSS宽640/1280；断言源裁剪、148.48帧大小、脚点还原、44方框、22圆、60扇形角度、方向键10单位与Shift指针放置B的逆变换。这里的96不是浏览器用例或物理测试。该批随后在新增220的严格数值断言遇到浮点尾数：

```text
+ actual - expected
+ 220.00000000000003
- 220
```

仅将新增展示乘积规范到6位小数后，重新检查该变化影响的参数／可见文字与语法，没有重复全套或扩大验证：

```text
PARAMETERS_AND_LEGEND: PASS (200 base / 220 light-step / player 22 / enemy 20 / 60+20=80; approvals pending)
MELEE_COUNTEREXAMPLE: {"targetAtDistance50Angle40":{"circleIntersectsDrawnSector":true,"sourceAccepts":false},"targetAtDistance81Angle0":{"playerRadius22":true,"enemyRadius20":false}}
EXISTING_GENERATED_FILES: UNCHANGED (HTML and JSON SHA-256 match initial read)
SOURCE_BINDINGS: 18; CLIENT_SYNTAX: PASS; NO_OUTPUT_FILES_WRITTEN
```

近战反例直接在内存转译并调用现有`isTargetInAttackSector`：中心距50、角40°的半径22圆确实碰到所画30°半角扇形侧边，但源码拒绝，因为中心角越界；中心距81、角0°时半径22通过、旧敌人半径20拒绝。这证明新增说明是在排除实际误读，未改变命中规则。只调用几何纯函数，不执行游戏物理。`node --check tools/build-campaign-scale-study.mjs`也成功（exit0，无输出）。

**文件指纹与交接范围**

| 文件／时点 | SHA-256 |
| --- | --- |
| builder首读 | `32f239d5160f8dc1662943bc5559ea7cd7c67928198e37cc2960787e2cd41189` |
| builder本次修复后 | `f2917a769ba337851512279b5f22da7d3df0147025d9d580fd18afe3663f6ff6` |
| 原有scale-study.html，首读与结束一致 | `fa1e5bb1cebd82c1fd761537b8be49ae57bcc78c59e95514140de6fb516a21d3` |
| 原有scale-study.json，首读与结束一致 | `f61683d3460534610d75b3c37b7d05509faf2f751eebdf19b0bd687ba052f1a5` |

本次写入仅为builder与本报告；其他文件只读，无提交。主代理需自行重建后再做实际页面验证；磁盘现有HTML／JSON仍含修复前说明与加载输入问题，不能宣称已更新。

覆盖限制：未查看网页实际排版、缩放栅格质量、字体、移动端手势或真实网络加载；Canvas桩只验证参数与调用，不证明浏览器画面。未重审v13/v14室内地面或锚点位置，也未确认钟楼半层和三摆可实现。相机是固定中心名义视野，卡牌与受击只是量尺参考，未运行真实动作／碰撞／游戏；所有世界尺寸、场地及生产审批继续pending。除已修复问题外，本次指定范围未发现其他明确错误。
