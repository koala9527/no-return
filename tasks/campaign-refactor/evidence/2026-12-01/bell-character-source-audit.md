# M01 钟楼角色源码与尺寸来源审计

日期：2026-12-01，Asia/Shanghai。状态：`source-audit-not-character-approval`；`userReview: pending`、`artReview: pending`、`productionApproved: false`。本轮只新增此MD及同名JSON，未改源码、素材、旧计划或v5。

**结论：现有实际battle路径没有可以直接继承的三维人体骨架。88高、扶柱17/15、持槌24/24都是候选代理，均不是已批准或从当前素材测得的骨长。** 可直接复用的是当前精灵的来源、脚点、方向和显示变换契约，以及独立的44/40平面移动参考框。若要成为同一个阿阙，应在同一份有素材哈希的角色profile中明确建立骨架，所有动作消费同一组骨长、关节和手掌形状；不能只把两段成功记录拼接。

结构化参数、文件行号、38份来源SHA、逐帧实际alpha结果、三个有限取样结果及候选profile建议见 [bell-character-source-audit.json](bell-character-source-audit.json)。JSON SHA256：`7acde6193a23a3e9b5ae0e008428896d78fedf4cb0943a77ddbc01275cd97b92`。

## 当前实际显示路径

1. [main.ts:38](C:/Code/no-return/src/main.ts:38) 注册正常入口的 `PreloadScene → BattleScene`。
2. [preload-scene.ts:51](C:/Code/no-return/src/scenes/preload-scene.ts:51) 明确使用本地 `/art/actors/player/sheet-transparent.png`，每格128×128，纹理key `fighter_directional`，注释写明替代旧armed立绘纸偶。
3. [battle-scene.ts:448](C:/Code/no-return/src/scenes/battle-scene.ts:448) 玩家和敌人都实例化 `FighterAvatar`，使用同一张方向帧；[1094](C:/Code/no-return/src/scenes/battle-scene.ts:1094)再次明确不使用旧纸偶。[1160](C:/Code/no-return/src/scenes/battle-scene.ts:1160)对敌人额外应用种类显示倍率。
4. [fighter-avatar.ts:55](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:55)使用脚点origin；[108](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:108)按动作快照取整格帧、移动视觉根、旋转/缩放身体并单独放置武器。没有肩—肘—腕骨链、双手约束或世界Z。

| 参数 | 源码事实与单位 | 对本轮的含义 |
| --- | --- | --- |
| 单帧128、脚Y114、倍率1.16 | [animation-config.ts:13](C:/Code/no-return/src/config/animation-config.ts:13)；帧单位是源像素。origin为`(0.5,114/128)`，推得脚点`[64,114]`。 | 是当前视觉锚，不是实测双脚接触面。 |
| 整帧显示148.48 | `128×1.16`，二维world显示单位，未计pose、敌人container和camera。 | 含透明边；不能当身高、身体宽或足框。 |
| 显示方向4行 | [action-choreography.ts:66](C:/Code/no-return/src/gameplay/animation/action-choreography.ts:66)：下/左/右/上，`frame=row×4+column`。 | 通用配置octantCount8不等于当前身体有8行方向帧。 |
| 敌人container倍率1/1.08/1.18 | [enemy-config.ts:88](C:/Code/no-return/src/config/enemy-config.ts:88)，grunt/elite/boss。 | 同一素材的表现倍率，不改变移动40框，也不能赋予阿阙身高。 |
| shadowWidth76 | [fighter-avatar.ts:102](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:102)。 | 影子参考宽，非躯干/足框测量。 |
| 武器视觉锚与72长 | [fighter-avatar.ts:128](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:128)：`handX=fx×radius−fy×8`、`handY=fy×radius−47`；[151](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:151)按纹理最长边缩到72。 | 名为hand的变量只是独立武器摆放点，不能作为肩高、双手握点或臂长来源。72也不是攻击距离60。 |
| camera1→1.055 | [feel-config.ts:95](C:/Code/no-return/src/config/feel-config.ts:95)；[main.ts:24](C:/Code/no-return/src/main.ts:24)另有viewport FIT。 | 改屏幕尺寸，不改变骨长、世界足框或物理Z。 |

身体实际还叠加呼吸/动作压缩与旋转：[action-choreography.ts:94](C:/Code/no-return/src/gameplay/animation/action-choreography.ts:94)的idle比例，[131](C:/Code/no-return/src/gameplay/animation/action-choreography.ts:131)的dodge压扁/旋转，均是表现。`liftPx`在[avatar:125](C:/Code/no-return/src/gameplay/animation/fighter-avatar.ts:125)用于二维Sprite的Y偏移，不是物理离地高度。主审阅页应分别显示“素材可见轮廓”和“候选Z体积”，不要让sprite压扁自动减小暴露体。

## 实际素材读取与测量范围

本轮通过`view_image`查看两张现有图，再用CLI `sharp`读取RGBA。没有修改图片，没有按亮度提取路径/碰撞，没有手工虚构肘腕坐标。

| 素材 | 实际结果 | 来源限制 |
| --- | --- | --- |
| [运行时sheet](C:/Code/no-return/public/art/actors/player/sheet-transparent.png) | 512×512 RGBA；SHA `695b7a16371f6f0c464410f06d726895774acd78a49e1afcb878732c6c5bca3e`；4×4整人方向/步态帧。 | 可见发髻、围巾/衣袍和四肢，未提供可分离的肘腕标记或骨架。 |
| [npc/clean.png](C:/Code/no-return/public/art/actors/npc/clean.png) | 128×128 RGBA；SHA `7982b5a001a62b52a156ebbe5dc071c8e23a07a76e704cc7d106efb6071a7497`；目视为带兜帽、杖/火焰的角色。 | [pipeline-meta.json:5](C:/Code/no-return/public/art/actors/npc/pipeline-meta.json:5)标`role:sage`；所查src中没有此文件的加载引用，不能凭目录名认定是阿阙。 |

测量定义：每个128格逐像素读取alpha，分别检查`alpha>0`与`alpha>127`；bbox采用半开区间`[minX,minY,maxX+1,maxY+1]`。两个阈值的bbox完全一致，像素计数不同，逐格结果保存在JSON。

- 运行时16格的Y边界均为`[15,114)`，高99px；宽范围47–60px。frame0为`[37,15,91,114]`。
- 中性pose、container1时，可见轮廓高`99×1.16=114.84`，宽54.52–69.60个二维world显示单位；整帧高148.48。相对脚点，整帧上边距132.24，下方透明余量16.24。
- npc/clean整张alpha范围为`[21,6,107,121]`，86×115px，包含装备；该素材没有已核实的battle倍率，因此本报告不把它换算成阿阙世界高度。
- [player pipeline-meta:10](C:/Code/no-return/public/art/actors/player/pipeline-meta.json:10)记录4×4、cell128、feet对齐；`shared_scale:false`、`scale_strategy:fit`、`component_mode:largest`。这支持“处理后的显示轮廓”，不能反推同一人的未经缩放原始身高或骨长。frame0元数据`aligned_bbox`与本次读取一致。

**114.84不等于三维Z身高。** 它是有衣物和发髻、经过逐格fit的二维投影轮廓；未有从sprite纵向到世界Z的标定。本轮不把88改为114.84，也不把128当身体。6144/1254假设下，88/S=17.9609375原图px、114.84/S=23.4390234375原图px，只是两种显示量尺的算术对照，不构成三维高度同一性。

## 旧纸偶 rig 可以提供什么

[rig-config.ts:49](C:/Code/no-return/src/config/rig-config.ts:49)提供两套1024²静图裁片/pivot：wugui根`[485,900]`，grunt根`[470,845]`。部件只有head、torso、前/后整臂、前/后整腿、weapon；[20](C:/Code/no-return/src/config/rig-config.ts:20)和[84](C:/Code/no-return/src/config/rig-config.ts:84)没有upperArm/forearm/elbow两段结构。`armFront`/`armBack`是前后两条臂的绘制部件，不能误读为上臂与前臂。crop的w/h也不是骨长。

`rig-config.ts:11–17`声称源图alpha边界曾实测，并承认部件矩形重叠、躯干残留静止臂像素。这些是源码自述；本次没有取得并重测对应1024²远端原件。[common.json:89](C:/Code/no-return/src/data/common.json:89)保留旧静图URL，[char_wugui_armed.json:3](C:/Code/no-return/src/data/char_wugui_armed.json:3)和[char_grunt_armed.json:3](C:/Code/no-return/src/data/char_grunt_armed.json:3)另有400格动画元数据，均不是当前battle加载的128方向sheet。不能将三种坐标混用。

对`src`的CharacterRig/RIG_SPECS/setBaseScale引用搜索只找到定义及其局部引用，没有`new CharacterRig`或实际setBaseScale调用；当前battle调用链已直接确认使用FighterAvatar。这个结论限本次检查的仓库源码，不声称任何外部旧版本都没用过纸偶。

即使以后考虑复用旧纸偶，也须先单独校准，而不是拿其注释当物理骨架：

- [character-rig.ts:83](C:/Code/no-return/src/gameplay/animation/character-rig.ts:83)累加父链rotation/offset/scale，但[96](C:/Code/no-return/src/gameplay/animation/character-rig.ts:96)仍按部件pivot减root放置，没有把子pivot相对父pivot的向量随父旋转。因此不能视为完整的刚性层级骨链。
- [character-rig.ts:38](C:/Code/no-return/src/gameplay/animation/character-rig.ts:38)使用crop相对比例设置origin。项目安装的Phaser [Crop.js:50](C:/Code/no-return/node_modules/phaser/src/gameobjects/components/Crop.js:50)明确crop不改变对象尺寸；[Origin.js:193](C:/Code/no-return/node_modules/phaser/src/gameobjects/components/Origin.js:193)用origin乘完整width/height。两者不能直接证明注释所称“绕源图关节”。本轮未运行此旧渲染器，也不把它报成当前battle实测显示故障。

## 平面移动框、受击范围、身体Z应分开

[battle-scene.ts:62](C:/Code/no-return/src/scenes/battle-scene.ts:62)的22/20虽然命名RADIUS，在[309](C:/Code/no-return/src/scenes/battle-scene.ts:309)及[769](C:/Code/no-return/src/scenes/battle-scene.ts:769)传入的却是XY半尺寸；[move-resolver.ts:40](C:/Code/no-return/src/gameplay/collision/move-resolver.ts:40)生成44×44/40×40环境AABB。这是脚点周围平面阻挡参考，不是角色实体宽度/鞋底实测或圆球。

相同22/20还分别作为目标半径传给[attack-sector.ts:6](C:/Code/no-return/src/gameplay/collision/attack-sector.ts:6)的二维距离/角度判定，[battle:949](C:/Code/no-return/src/scenes/battle-scene.ts:949)可见调用；它与环境AABB是不同用途，没有骨骼局部受击box。[collision/types.ts:3](C:/Code/no-return/src/gameplay/collision/types.ts:3)的`AABB.height`是平面Y长度，不是世界Z；[CombatantView:18](C:/Code/no-return/src/gameplay/combat/types.ts:18)也没有Z、肢体或肩高。

[chapter-one-graybox.ts:101](C:/Code/no-return/src/config/chapter-one-graybox.ts:101)的阿阙记录绑定剧情、招式、地点和spawn，但没有素材/rig字段。本报告不把旧spawn投影给彩图，也不将旧enemy40升格为阿阙批准身体尺寸。

## 88、17/15、24/24的明确来源与不一致

| 项目 | 字面来源 | 判断 |
| --- | --- | --- |
| 88高 | [bell-mechanism-v2.md:39](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.md:39)：明确为44两倍的初始立体代理，未从精灵/批准骨骼测得；[JSON:1283](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json:1283)写`basisHeight:new-design`。 | 可以保留为历史假设，但不能声称是实际source身高或必然保守包住真人。 |
| `[240,336]` | [held-v4:463](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v4.json:463)，地面240到板顶248的支持假设联合体，再加88。 | 96高的完整包络，不是把人体改成96；脚支持仍未验证。 |
| 扶柱17/15 | [pillar-v3:76](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-pillar-grip-v3.json:76)明确为88代理上的新设计比例，非实测人体、批准sprite或拟合骨架。 | 长度固定，直臂上限32；还有45°–150°候选肘角约束，并非都能达到直臂上限。 |
| 持槌24/24 | [held-v3:449](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v3.json:449)及[held-v4:468](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-held-strike-v4.json:468)保持等长两段IK，手臂/手半径3。 | 最大直臂48，是32的1.5倍；未有素材来源证明应该用这组。 |
| 肩位 | 扶柱为root+[8,8,64]；持槌双肩XY为root+[0,±12]，绝对Z308。 | 持槌肩相对248脚面为60，相对240为68；与扶柱64并不一致。肩位可随姿态变，但必须由同一骨架、支持高度和连续躯干姿态解释，不能无记录切换。 |
| 手与肘 | 扶柱上臂r2.25/前臂r1.75/腕r1.5、有限5×3×8掌盒、投影world-up pole；持槌统一r3臂+球手、XZ特定垂向pole。 | 不只是臂长差异；换手形、杆径、pole/关节角会改变柱、槌、刀鞘接触及占地。 |

有限取样使用冻结v4 SHA `59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c`，geometry SHA `96b54ae526e18b276c96bc0fa2334aa9192604b47959c4cc59670e4e673c44b9`。仅取三个已列时间，另外用`hypot(dx×S,dy×S,dz)`重算肩到手距离，没有启动连续audit：

| clip / t | 两侧肩手距离world | 与17+15=32比较 |
| --- | ---: | ---: |
| pre / 0ms | 32.187222763832814 | 超0.187222763832814 |
| post / 5800ms | 32.187222763832814 | 超0.187222763832814 |
| post / 8400ms | 34.8257948621308 | 超2.825794862130799 |

这证明**保持v4肩位/握点原样只换17/15会失去可达性**，甚至不需要考虑肘角约束。它不证明17/15在所有新姿态都不可能，也不证明24/24的人体、负重或整段净空已批准。本轮不改根位、肩位、手位来追求通过。`bell-held-geometry.mjs:130`当前只接受等长臂，若未来选择不等长的统一候选，也不能把17/15无声塞入该模块。

## 可复用的候选来源建议

建议以当前 **`fighter_directional` + `ANIMATION_CONFIG.avatar`** 作为共同的视觉参考契约，候选profile可命名`aque-runtime-sheet-anchored-rig-source-proposal`。先绑定已读取的PNG SHA、128格、脚点[64,114]、1.16基础倍率、前/侧/后参考帧0/4/8/12；这是对已有显示的明确复用，不等于批准此形象就是阿阙。若人类另选阿阙专属素材，应换成明确批准的素材来源再标注。

这份候选profile需有一组贯穿抱槌→放槌→扶柱→返回→托槌→送钟的不变骨长/半径/手形；每阶段只引用同一`rigId/hash`并改变连续姿态。建议字段在JSON中已列出；**本轮worldHeight、肩rest offset、上下臂长度、手掌形状、pole、肘限位、坐姿骨盆及2D→Z标定均保持null/pending**，不伪装从源码取到了数值。88和两套臂长只留在`legacyComparisons`，不作新骨架默认批准值。

后续需要人类/美术审阅的具体内容：

1. 当前整帧角色能否作为阿阙的外形参考，或需独立素材；明确不是NPC目录里的sage自动获选。
2. 在选定前/侧/后图上人工标脚、肩、肘、腕、头部基准与不可见区域，标注像素及不确定性。二维投影骨段长仍不能自行等同三维长度，需另行选择可审阅的投影/身体比例假设。
3. 选择一次统一的身高/骨长/手形、关节限位和肩—骨盆关系；明确坐在半层、收脚、踩板、失衡扶柱、托稳槌的连续动作及脚支持。正文[89–107](C:/Code/no-return/design/narrative/01-blood-night.md:89)要求这些动作，但没有数值人体标定。
4. 再由主流程使用同一profile复核实际root交接、有限臂可达、握点/柱面/留鞘/静态框接触和连续体积。旧17/17或23/23不能自动继承为统一角色通过；任何新RED保留，不能因24/24更易到达就把它选成事实。

本轮来源文件在写入JSON前全部重读哈希一致。只运行CLI读数、两张现有图查看和三个geometry取样；未运行浏览器、游戏、全套测试或连续碰撞审计。没有建立新v5，没有修改旧计划，没有人体/物理/艺术或生产审批。
