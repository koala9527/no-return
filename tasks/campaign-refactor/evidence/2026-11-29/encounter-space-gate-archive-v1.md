# M01 南山门／藏经楼遭遇空间候选 v1

日期：2026-11-29，Asia/Shanghai。独立 Agent 设计；仅本 JSON/MD 是本轮新增文件。状态 **proposal-not-approved**，userReview/artReview **pending**，productionApproved **false**；B 门槛、M01/M04、尺寸、碰撞、出生与运行均未批准。

**结论：藏经楼保留原案、两条书架、五柱及基线新东墙后，存在一组装入两盆与灰带的连续双人时序路线。南门存在不碰柱的偏置门扇和侧贴柱路线，但原西南柱背后的7px缝装不下玩家；严格柱后方案需要局部退让门肩。两场都未证明真实招式、动作节奏或可玩性。**

JSON已提供可绘制的 bounds/polygons/positions/path、按秒排列的阶段、门板旋转、整个扫掠并集、完整脚框包络、基线副本、失败方案、实际自检结果和内存复算函数。三个选项共34阶段（南门基线12、南门墙肩修订12、藏经楼10）；不把分支的条件通过覆盖到原失败。

## 1. 来源与量尺

本轮实际用 view_image 打开 v14 原 PNG。南门四柱、墙脚、南北横线和南阶可辨，门扇/闩/铰尚未画入；藏经楼保留西侧两架、偏北书案与五柱，两盆和灰缝尚未画入。横线的低门槛身份、室内东墙/门/窗沟仍是人工提案。没有从亮度、白区、遮罩或旧灰盒坐标提取几何，也没有采用 v15/v16 的删柱缩架回退。

| 来源 | 绑定 |
| --- | --- |
| v14 原图 | design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v14.png，实读1254×1254；SHA 390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8 |
| 结构基线 | interior-structure-proposal.json；SHA 9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17；JSON内存入本次南门/藏经楼原始单元，避免并行钟楼改动影响本案含义 |
| 文字要求 | design/narrative/01-blood-night.md:35、43、45、61、71、73；design/gdd/campaign-ten-chapters.md:35、37、52、53 |
| 审计／审阅 | interior-grounding-review.md、visual-review-01-v14-independent.md、interior-structure-proposal.md、spatial-scale-source-audit.json/.md；各SHA在JSON sourceFiles |
| 本JSON | SHA 785e343e1e212a7989441dc450188f8abff5487db06965b337da5a52fdc1a062 |

全部空间坐标为1254原图连续像素，左上原点，x东/y南，bounds=[x,y,w,h]；不是CSS像素，不加半像素偏移。6144是等比世界宽假设，s=6144/1254=4.899521531100478世界单位/图像px。

- 玩家44×44 AABB→8.98046875×8.98046875图像px，half=4.490234375。
- 旧enemy40×40 AABB→8.1640625×8.1640625图像px，half=4.08203125。**仅参照，不批准罗回/段素身体、速度或出生。**
- 两体同轴并排宽17.14453125px；身体不重叠要求对应中心轴分离至少8.572265625px，不能拿此数代替通道总宽。
- 44/40来自 battle-scene.ts:62–63 与 makeMoveResolver（move-resolver.ts:40–51）的脚点居中矩形；不是圆，也不是128帧×1.16显示尺寸。200来自 player-config.ts:12，3帧加减速在14行。220是卡牌条件值、260是灰盒值，本案不用它们抬高容量/速度。
- 长刀60/60°与短刀45/50°来自 weapon-config.ts:14、20，均标玩测占位。仅用于近身距离对照，不把现有近战中心角判定说成门板/柱遮挡，也不实现制腕。

正文只确定关系，不规定这些数值。JSON的 narrative-requirement 表示正文要求；visible-feature 表示 v14目视依据的人工近似基线；**所有新增尺寸、坐标、时长、姿态、左右选择均是 new-design 假设**。表内数值不是人类批准，也不是实测建筑尺寸。

## 2. 南门：门扇、两次接近及真实柱后缺口

选用门内铰点(613,1043)，单扇35长、2厚，0°沿东闭合、90°向北内开。闭扇范围[613,1042,35,2]；开扇[612,1008,2,35]。从保留的西南柱东面加实体铰座[598,1042,15,2]，铰心只允许机械接合盒[611.5,1041.5,3,3]，角色无任何穿透豁免。这是新增构造，原PNG没有画好；不是静默缩短原本已批准的门。

35px约171.48世界单位，厚2px约9.80。满口50px单扇失败在下表保留。新铰相对南门肩向内14px、向东15px；闭门、铰座和柱限制穿越，东边剩2px小缝不够任何参照角色通过。整个0–90°摆动用360个保守凸多边形并集记录，包括厚度；反向关闭沿同一集合。总bbox只供显示视口，不能代替实际扇形并集。固定柱/墙/非floor和铰盒外支座均无扫掠相交。

罗回闭门参照位置约(631.1262,1051.4524)，在门洞地面内；转门时脚点绕铰以半径20、角度theta−25°连续移动，全程在门板同侧，不能瞬移穿扇。开门后沿短线到(624,1034)托门。选择面东，自身右肋在南侧(624,1038)，左手/闩参照随门旋转到(613,1031)；手臂接触和持门姿态尚待动画/美术核实。脚框合法不证明肩真的抵得住门。

玩家第一轮从(623,1105)到阶位(620,1075)，接近(620,1050)，内摆时退回阶位；回闭后经(604,1075)到西南柱东南侧(604,1049)。第二摆时在此等候，门全开/罗回托门后，从(604,1049)→(619,1049)→(619,1045)，绕铰心南端进入门板东侧，最后原路方向退至南阶。这个版本是**侧贴柱可走见证，柱后避横刀仍ambiguous**。

基线西南柱[584,1036,14,14]的南边y1050到门肩y1057只有7px，玩家宽8.98046875px，缺1.98046875px。尝试柱南参照(591,1054.75)时，完整脚框实际撞南门肩，不能因为脚点在白区就记通过。

可供预览切换的最小局部修订：只在x584–598，把原南墙肩内缘y1057退到y1059.5，削出[584,1057,14,2.5]，保留[573,1057,11,9]及[584,1059.5,14,6.5]两个墙段。柱基完全不动，floor也不增加。9.5px缝下，柱南站位两侧各余0.259765625px；**这非常窄，只是容量见证，不能推出手感通过或设为硬门槛**。此分支从(604,1054.75)横移至(591,1054.75)避柱，窗口从该点→(619,1054.75)→(619,1045)。必须明确标“墙肩修订”，不能在基线预览中偷用。

窗口设计时间：基线19px路长、稳态200下限0.46545秒，预览给1.2秒；柱后分支37.75px、下限0.92478秒，预览给1.3秒。这些只是脚框演示时间，未含真实输入、加速、攻击停步及刀招危险。0.8秒摆门、0.4秒提示/挪步、对白占位1秒同样是新假设。对白必须等用户确认，不能按1秒自动跳过。

## 3. 藏经楼：两盆、空盆左拇指和案南路线

保留原两架、五柱、整张书案[170,520,27,49]及基线新东墙/门；**没有只留下桌脚让身体穿桌，也没有搬到东廊战斗**。东廊(240,579)仅作为同门进出参照。

| 新设计对象 | 原图候选几何／含义 |
| --- | --- |
| 西侧有灰盆 | 立盆[166,601,8,8]；倒盆[163,610,12,5]；倾倒整个两矩形凸包一直占位 |
| 东侧空盆 | [190,601,8,8]；拇指点(190,605)，整个序列保留实体盆 |
| 段素开场 | (182,605)，面南，自身左=东、右=西；左拇指按东盆，离手后向西南(180,612)沉身 |
| 长砖缝/落灰 | 中线(164,617)→(203,617)；主带[164,615,39,4]，倒盆到灰带连接[166,612,8,7] |
| 无灰退位 | 玩家先在(182,624)，灰落后退至(182,634)，整个脚框均不接触落灰并集 |
| 案脚等候 | 玩家(204,575)，参照原桌东南角(197,569)；不是桌下通道 |
| 案边制腕 | 段素(188,575)，玩家(198,575)，腕点(191,568)落在桌面，身体都留桌外 |

盆尺寸8px约39.20世界单位。两口盆一空一有灰是本轮明确选择，正文并未批准空盆的前置来源。39px长缝约191.08世界单位是待画的局部砖缝，不能声称原图已存在该白缝。灰是读招/避让范围提议，不是本轮生产硬碰撞、减速或伤害；首落灰起完整范围保留到回门，玩家不能跨灰。段素可穿自己的灰区，其机制仍未实现。

玩家从(240,579)→(204,579)→(204,625)→(182,625)→(182,624)入室；段素始终在两盆间。灰落/右沉之后玩家退到(182,634)，随后(210,634)→(210,606)→(204,606)→(204,575)，绕灰东端并从空盆东侧、中柱西侧走到案脚。这个绕行长93px，稳态200下限2.278278秒，预览给2.8秒；有明显等待节奏，不能称已忠实复现正文的短促两刀。

段素原直斜线(180,612)→(193,581)会撞空盆，已留RED；最终候选先到(180,594)，再斜滑(193,581)，退回(188,575)。玩家等她退回后才从(204,575)到(198,575)，不是抢在同一窄口与对手互穿。两人最终脚框横向余量1.427734375px；玩家到腕点约9.8995px，即48.50世界单位，仅是姿态距离参照。手腕压案/刀脊接触未实现，当前长刀数值不能自动证明动作成立。

空盆东缘x198与中柱西缘x210形成局部绕角通口，12px参照宽减玩家8.9805还余3.0195；两人并排需要17.1445，差5.1445。方案明确用时序分离，不宣称自由交错。书架与桌之间x159–170仅11px，更放不下双人并排。若人类坚持在该缝并排，数学上至少把桌东移6.14453125px才达零余量；这会改原桌位置且压缩东通道，未选择、未验证、未执行。当前优先案南/案东分时路线，保留所有固定物。

仍未解决桌面纸堆与盆的视觉近邻、药圃隔墙声音/窗沟的远距矛盾、持刀/拇指姿态、两刀危险窗口和失败重试。图面读招也需要确认，不允许灰把手脚遮没。

## 4. 实际失败及连续包络检查

| 保留失败 | 具体冲突 | 本案处理 |
| --- | --- | --- |
| 门肩满宽50px扇 | 90°时[597,1007,2,50]与西北/西南柱正重叠 | 偏置铰座+35px叶为新增候选；柱保留 |
| 原柱南退位 | 7px缝小于玩家8.98046875px；路径撞south-south-wall-west | 原失败保留；局部门肩退2.5px分支待审 |
| 案架间双人并排 | 11px通道差6.14453125px；旧enemy框撞书案 | 不改架桌，交手改案南/案东有序路径 |
| 无灰点直返案边 | (182,628)→(182,579)横穿灰带 | 绕灰东端 |
| 段素右沉过西 | (182,605)→(178,610)脚框撞倒盆 | 保持盆，改(180,612) |
| 先前退步起点 | (182,618)已与新落灰重叠 | 从(182,624)开始，灰落后退至634 |
| 右沉后直斜回案 | (180,612)→(193,581)完整框擦空盆；连续检查25个区间报冲突 | 先北移至(180,594)，再斜回案侧；首轮RED完整保留 |

本轮自检没有运行游戏或真实resolveMove，也没有跑全套测试。独立几何方法为：对floor矩形并集求非floor补集；直线每段以两个端点完整AABB的凸包进行SAT相交检查，覆盖内部洞和接缝。双人同步检查每阶段720区间，以中点脚框再扩大“该角色全程路长/(2×720)”保证包含区间内全部位置（含折角）；罗回弧线路径按弧长上界。门板用角区间中姿态按2R·sin(delta/4)保守扩大，覆盖厚门全过程；倾盆阶段使用两端矩形的完整凸包，非只测末态。

因此结果不是稀疏取点的通行声称，也不是物理运行结果。SAT数值分离容差1e-9；严格正交叠为冲突。角色一直完整处于floor并集内，不仅脚点/四角。门铰接合豁免只适用门与支座，角色一律阻挡。所有阶段端点连贯；外退/回门也检查，没有图外传送。

第一次校验（JSON validationHistory保留字面输出和失败列表）：

```text
SOURCE v14 1254x1254 sha256=390fc6f24833add5d7892e73753ad726a37049196ed7b2ca33145a5ebde048c8
SCALE worldPerImage=4.899521531100478; playerWidthImage=8.98046875; oldEnemyWidthImage=8.1640625
DOOR full-angle conservative cells=360 failures=0; hinge-joint-outside failures=0
PROPS tipping-envelope-baseline failures=0; empty-basin-baseline failures=0
PATH exact-linear phaseChecks=34 failures=1
CONTINUOUS synchronized phaseChecks=34 intervalsEach=720 totalIntervals=24480 failures=25
CONTINUITY endpoint-discontinuities=0; preview-player-speed-over-200=0
RED full-width-door@90deg conflicts=south-column-nw,south-column-sw
RED baseline-pillar-back gap=7 required=8.98046875 deficit=1.98046875 collisionRecords=1
RED archive-desk-west gap=11 twoBodies=17.14453125 deficit=6.14453125 collisionRecords=1
RED straight-ash-return collisionRecords=1; initial-west-dip collisionRecords=1; ash-overlapping-retreat-start collisionRecords=1
RESULT UNRESOLVED_FAILURES remainingCandidateFailures=26; B_GATE_PENDING; USER_PENDING; ART_PENDING; PRODUCTION_FALSE
```

修订路线后最终校验（JSON validation含逐阶段明细与可内存复算函数）：

```text
GREEN-02 immutable baseline sha256=9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17
DOOR continuous-angle cells=360 failures=0; hinge-joint-outside failures=0
PROPS complete-tip-hull/empty/basin-pair failures=0
PATH exact-linear phaseChecks=34 failures=0
CONTINUOUS phaseChecks=34 intervalsEach=720 totalIntervals=24480 failures=0
CONTINUITY discontinuities=0; preview-player-speed-over-200=0
PRESERVED failedOptions=7; RED-01 literal output retained
RESULT CONDITIONAL_GEOMETRY_WITNESSES_PASS remainingCandidateFailures=0; B_GATE_PENDING; USER_PENDING; ART_PENDING; PRODUCTION_FALSE
```

期间一次检查器拼装产生“SyntaxError: missing ) after argument list”，未执行几何、未写文件；其字面错误与处理记录在validationExecutionErrors。修正内存脚本后才获得上述GREEN，语法失败不算设计通过。

## 5. 下一步预览与运行需要回答什么

预览可立即读取JSON，但必须同时展示原基线与失败方案。南门默认原墙肩，另设明确的“局部门肩退让”分支；不能默认把它设为生产结构。渲染门板角度、完整扫掠、铰座/柱/脚框、左右肋参照及完整返程；藏经楼同时显示两盆/倾倒包络、灰并集、案架柱、两人脚框与时序等待。

下一轮需要真实200基础控制器、44脚框及待定NPC身体，验证柱后横刀是否真被柱挡、铰侧进入窗口、旋转门的连续阻挡/推挤及回闭、盆旁拐角/案边停步、灰外退步和第二刀节奏。当前源码轴分离endpoint resolver不会自动处理旋转门，也没有本案制腕/动态门状态。需要另证暂停/重试不会把人夹进门盆，操作允许的基础动作确实能走完；不以本案秒数或零相交代替这些运行证据。

**建议：先预览藏经楼最终折线路线；南门并列展示侧贴柱可走版本与柱后局部修订版本，请人类裁定构造/叙事。** 两者都不越B门槛，不接生产出生、AI、damage、奖励或全章路网。没有缩角色、删除柱架、修改PNG、改变生产状态；钟楼连续梯段和runtime由主代理独立处理。

结束时源文件哈希复核：图源一致，结构基线一致；已绑定输入变化数0。仅本次两文件落盘，其他资料只读。JSON创建/复核时间采用真实2026-11-29记录，ISO字段为UTC、文档语境为Asia/Shanghai。

## 6. 给只读相位页的精确 renderer schema 指引

JSON内新增 rendererContract，以下为读取约定，不要求新增数据或接入游戏。只按原图1254坐标绘制，6144仅量尺。

**选择与结构差异。** 先按 encounters[].id 选 gate-south 或 archive，再选其 options[].id。基线从 baseline.capturedUnits 同id单元、同 encounter.layerId 的层读取；不要在实时正在变动的结构proposal上隐式重建本案。

| option ID | 结构／时序差异 | 不可混用的状态 |
| --- | --- | --- |
| gate-baseline-side-hug | 基线墙肩全部保留；共用新铰座/门扇；贴柱点(604,1049)，窗口1.2秒、19px | 不能声称柱后挡刀，不能偷用退让槽 |
| gate-pillar-recess-proposal | 按baselineRevision.targetObstacle精确删除south-south-wall-west，再添加retainBounds的两块墙肩；其他floor/柱/墙不动；柱南点(591,1054.75)，窗口1.3秒、37.75px | removedRegionBounds仅展示削去的墙脚，不是新增floor；保留0.259765625px单侧低余量警示 |
| archive-south-of-desk | 原baseline不改；添加props与ash；使用最终两盆间北移再斜滑的npcPath | 不采用failedOptions中的直斜线，也不能删除空盆/书架/整案 |

两南门option都添加 fixedHingeSupport.bounds。机械铰心盒不是角色通道。thresholds只作低槛标记，不能删柱/墙或添地。切换option应从基线重新派生几何，不能在上一次选项的可变数组上继续增删。

**时间与两体采样。** t单位秒，钳至[0,last.endSeconds]；选startSeconds≤t<endSeconds的phase，精确终点使用末phase。u=clamp((t−startSeconds)/durationSeconds,0,1)。playerPath总是存在；npcPath非null时用同一个按弧长分段的采样器：各段欧氏长度求和L，以uL找到所属段，再按段内剩余距离插值。不能按顶点序号均分时间。单点路径保持原位，零长段跳过。

若npcPath为null，必须读取npcMotion（当前仅door-follow-arc）：theta=doorAngles[0]+u×(doorAngles[1]−doorAngles[0])，phi=(theta+angleOffsetDegrees)×π/180；NPC脚点=hinge+[radius×cos(phi),−radius×sin(phi)]。罗回不是沿npcPath缺省直线移动，也不能因null隐藏。两个身体以各自脚点为中心画halfImage的AABB，不缩放为精灵帧宽，不用圆替代。

阶段衔接已检查相同末/首脚点；切分支可按同phase ID保留局部u，随后重新算t，或重置到开头，不能保留旧几何/旧灰状态。requiresHumanAdvance的对白阶段自动播放须暂停，1秒是滑条占位而非真实对白限时。末段结束保留末姿态，不自动把NPC从末位插值回开场；整个option重新播放才完整复位。

**门扇采样。** theta按phase.doorAngles线性变化；door.localBounds四角(u,v)按x=hx+u cosθ+v sinθ、y=hy−u sinθ+v cosθ变换。bolt.localPosition用同一变换。fullSweep.polygons是360个保守凸多边形的并集，作为完整扫掠淡色叠层；不能将所有顶点串成一个polygon，也不能拿fullSweep.bounds当真实扫掠。当前实体门与整程扫掠分开显示。不要悄悄加缓入缓出，因为双人时序检查绑定的是线性theta。

**盆与灰。** 按当前phase直接派生：upright使用filled-brazier.uprightBounds；tipping在该phase局部u对uprightBounds和tippedBounds的四个分量线性插值，并可一直显示完整tippingSweepPolygon；tipped固定用tippedBounds。这是顶视形状演示，不是刚体翻倒/物理模拟。empty-brazier.bounds每阶段固定，不跟着有灰盆倾倒。ashActive=true时画ash.regions的两个完整面，seamPolyline只是线索；从a-tip-right-dip起即为true，至a-return-door仍保留。不能仅用细中心线表示占灰范围，也不能因倾倒u=0或进入返程就自动清灰。拖动滑条须由所选phase重算，不依赖之前是否触发过事件。

**反例与标签。** failedOptions独立保留静态或自有path反例，不拼进成功候选时间线；validationHistory的RED与最终条件几何结果并列。positions内手、肋、腕只作姿态参照，不能发明命中box或自动NPC朝向动画。页面必须标“编排／候选，非真实战斗；user/art pending；productionApproved false”，并保留原7px缺口、11px双人不足和修订槽低余量说明。本轮不新增UI、不改生成包，不扩大检查范围。
