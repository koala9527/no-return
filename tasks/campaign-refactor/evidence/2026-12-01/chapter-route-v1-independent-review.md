2026-12-01，只读独立审查结论：**未发现阻断当前冻结 exterior-route-v1 路线的具体缺陷。runtime02的25/25、1235次观测与当前源码、plan和页面一致，可作为该候选指定路线的技术证据。** 下列三项为非阻断的接口、证据和显示问题，不要求重开本轮冻结数据；不把本结论升级为M01生产或人类验收。

本轮只读审查 `tools/lib/chapter-route-study.mjs`、`tools/build-chapter-route-study.mjs`、`tools/verify-chapter-route-study.mjs`，沿调用链核对真实resolver、interior/surface适配器、浏览器输入辅助模块及Parfit的plan/check证据。对保存的观测作独立几何复核，并对内存副本作三个小型输入反例探测。实际查看已有PNG，没有启动浏览器、桌面或CUA，没有重跑完整路线或旧单测套件。唯一新增文件为本报告；未改源码、plan、旧证据或主文档。另行设计、未接viewer的分圃v2不在本轮范围。

具体问题：

| 级别 | 位置与发现 | 当前影响与建议 |
| --- | --- | --- |
| P3 | `tools/lib/chapter-route-study.mjs:10`、`:38`、`:52`：门的 `layerId/initialState` 没有校验或消费，landmark层名也未校验。内存副本把门层改成half仍被接受，实际extra仍加在ground；声明initialState=open仍初始化closed；把起点landmark层设为absent-layer也被接受，初始visits变空。 | 当前冻结plan恰为ground/closed且所有层有效，所以不影响本轮通行。未来接入新plan时应支持这些字段或显式拒绝非当前值，并验证landmark引用层。三个反例均未写回文件，原plan及model.units序列化内容保持不变。 |
| P3 | `tools/verify-chapter-route-study.mjs:17`：runtime02记录了页面、packet、builder、verifier和packet来源，却未绑定 `tools/lib/browser-cdp.mjs` 与 `tools/lib/headless-runtime.mjs` 的运行时哈希，也没有逐条原始按键事件日志。 | 现读辅助代码确实使用CDP Input.dispatchKeyEvent，未见坐标注入；但是不能把当前读到的辅助模块字节等同于run02时已哈希冻结的字节。未来证据至少补两个辅助模块绑定；本次保留现有证据，不倒填旧记录。 |
| P3 | `tools/build-chapter-route-study.mjs:70`：实验门和landmark标记无条件绘制，不按当前layer筛选。实际 `06-04-bell-5-half.png` 左上仍有ground门的红块。 | 仅显示层混杂，门碰撞仍正确限制在ground。后续可在异层隐藏或明确标注；不能把此红块当成half层实际门障碍。 |

冻结与证据有效性：

- 当前plan哈希为 `c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc`。packet的plan/proposal与冻结原件深比较相等，HTML内嵌data又与packet完全相等，没有另藏一套更宽通路。页面中六段转译代码与当前overlap、resolveMove、PLAYER_CONFIG、interior、surface、chapter模块的TypeScript转译输出逐段匹配。
- runtime02的sources与sourceBindings均匹配当前文件；Parfit final-verification中的绑定及ownArtifacts也匹配，含旧失败plan、脚本快照和报告。runtime02实际命令是 `node tools/verify-chapter-route-study.mjs --out tasks/campaign-refactor/evidence/2026-12-01/chapter-route-runtime-02`，Node v24.21.0，退出码0；stdout/stderr哈希与execution记录匹配。Chrome使用独立headless临时profile，记录退出码0、profileRemoved=true、browserDiagnostics=[]。
- runtime01仍为FAIL/exit1，原错误是 `Route timeout y:786 at {"x":624.1338975694443,"y":786.3155381945026}`。runtime02在近目标时松键让三帧加速衰减，再短按校正；仍采用0.3px目标误差，没有降低几何标准或写入目标位置。Parfit初轮17PASS/5FAIL与4条历史断路见证也保留；run004为25PASS/0FAIL。这与浏览器25项检查是两组不同证据，不合称50个独立玩法测试。

位移、图面与副作用审查：

1. 唯一chapter unit的ground为起点层，101块floor/93障碍，half和stair分层保留；transitions为空，只有4条y轴walkConnections。session没有暴露selectUnit或interior.interact，F只开关额外门碰撞。除显式R/reset回南起点外，未见位置赋值入口、房间传送或按XY强选层。测试行程中没有reset，最终路线结束后才测reset。
2. 输入从canvas keydown进入key集合，RAF以60Hz固定帧调用session.move，再经surface走原坡面斜长预算和真实resolveMove的X后Y碰撞。完整44world脚框与200world/s普通移动、三帧加速保持。pause后session不推进walk或时钟；blur/hidden清输入并暂停。源码未用landmark位置或itinerary替代玩家位移。
3. 渲染只对v14原图作同轴比例缩放和平移；角色sprite也为统一比例，脚框另画且不随sprite外观改变。没有读取像素亮度/遮罩、剪切屋顶创建地面或局部形变。半透明绿地/红障碍是独立候选几何叠加。外路、南门v2和新实验门属于显式人工设计，不等于从原图测得真实可行地面。ground与half仍共享一张背景图，未实现生产楼板遮挡，不能靠截图判断楼板下空间已完成美术。
4. chapter状态只管理访问记录、暂停、实验门和时间。未见localStorage、存档、剧情事实、战果或钥匙写入调用；`campaignFactsWritten=false`本身不是充分证据，本次同时检查了调用链。额外门通过surface私有模型更新，未改变原plan或原模型障碍。

独立复核保存观测，不只读取其legal=true：使用脚框半宽 `22/(6144/1254)=4.490234375px`，从每个实际脚框矩形逐块减去该层floor矩形，要求残余为空；另与该层显式障碍、ground闭门作严格正面积相交检查。**1235个观测均通过**。该算法未调用被审模块的legalPosition/floorComplement。按ground=0、half=240、stair在y652至608线性抬升重算高度，无差异。相邻观测三维直线位移不超过200world/s乘时间差，且不超过累计路径距离的增量；累计路径不超过预算，无反例。

四条实际crossing顺序恰为ground→stair→half→stair→ground；各单步XY世界位移为2.328363、3.333333、3.333333、2.696981，均小于4，过线只改变层并保留连续XY。用同一连续坡面提升后也在每60Hz帧预算内。这个结论来自最终快照保存的crossings，不是把跨多帧的观测差误当单步。

真实输入覆盖与局限：

- verifier只用CDP原生方向键事件驱动20个itinerary阶段；网页evaluate仅用于读取snapshot、元素位置和宽度，未见调用session.move、写position/time/layer或合成DOM key事件。远处F被拒绝；在门东侧按左800ms从x824.153429到814.628689，完整脚框仍在门右边，blockedSteps增加；回操作点后F开、穿门往返、关、再开，有对应事件。
- 最终11个landmark都有实际位置事件，独立核算各事件位置均在声明radius12px内；同层约束来自访问代码，half访问另有实际层和crossing证据。这里的radius约58.79world是观察范围，不是战斗触发或精确到点认证。
- 25项由20个路线阶段加5项共用检查组成，覆盖方向键、F、P暂停、暂停按钮、全图按钮、reset按钮及390px宽度检查。**没有**浏览器实测WASD、斜向同时按键、触屏方向按钮、多指输入、blur/visibility恢复、R键、结构边界切换或关门压人拒绝。源码有相应部分实现，但不把它们列作runtime02已通过。
- 1235次观测并非每帧日志，相邻记录最大间隔约816.67ms；平均速度断言不能单独证明任意帧无跳跃。结合实际实现、四条crossing、独立样本几何及Parfit的173段轴向整框扫掠/±0.3px包络，足以支持当前指定路线。不能外推为自由探索全区域、所有动态物件或全连续空间认证。

实际看图记录（均为runtime02已有PNG）：

| 图片 | 观察 |
| --- | --- |
| `90-whole-map.png` | 全章原图等比例；绿走带为折线矩形候选，屋顶、石块、植被保留红阻挡。11/11、地面层与末端脚点可读；全图不是生产地面完成稿。 |
| `02-02-court-to-archive.png` | 角色在藏经楼中案右侧，长书架、柱体与内墙候选仍在；没有把室内目标换到院中。 |
| `06-04-bell-5-half.png` | half、高度240及角色在平台内可读；发现异层门标记仍显示，见上述P3。 |
| `09-05-bell-to-side-key.png` | 人在新门东侧，红门块与两肩可见；门不属于原图已画完的建筑。 |
| `14-06-side-key-to-temple.png` | 人在正殿供桌前、四柱之间，10/11；桌、柱和墙边阻挡叠加仍保留。 |
| `16-08-herb-loop-to-south-landing.png` | 该图实际是药圃往返路线的T平台终点，11/11；不能称为药圃最窄弯道的近景截图。弯道通行依据是观测/几何证据。 |
| `91-narrow-reset.png` | 390×844布局无横向挤出，按钮和地图在视口内；状态区在下方、全图人物很小。只支持布局检查，不支持触屏行走或手机可读性已验收。 |

本次关键哈希：

| 文件 | SHA256 |
| --- | --- |
| tools/lib/chapter-route-study.mjs | ea108fcc86859695743a6074eeef151f6bda3e62fadc4331801ee53ba5ed89c5 |
| tools/build-chapter-route-study.mjs | eeaf53dc4941ff9bdabaa7bfdc09bec947f96624464a2e4f6016e0e91f89fcb2 |
| tools/verify-chapter-route-study.mjs | e839de9c89f9b2ffd5ab10b8eb75e88a47be8fca20d36d56ea2712924f9296f2 |
| chapter-route-study.html | 7620e21bd90a585e27a9bb0d18163e250c0257e5a6853cf104c74099d14ca7e6 |
| chapter-route-study.json | fdde79d4ed45b6050ccd0e71d6404f881e2ea71457d8a3e408a5d19af43c5336 |
| chapter-route-runtime-02/verification.json | 7fff815f2a57cdeba38b80ee5f0360c6ebdcbd483465453bd3229939c659b52f |
| exterior-route-v1-final-verification.json | 0fe74b4f7c89152474eb8927bdee8d7e4fb15e3a610ae7d45b9ff8ea73c5c8ba |

本次现读、未被runtime02自身绑定的辅助模块哈希：browser-cdp为 `0b989b828061a1409940f3d6151ac5488334087ee24d770086cebd1968c29eb1`，headless-runtime为 `bbf66a4c96c024aac71b17b9ae5b6c43dc869f3130e79e6e30172e6222523765`。这些是本次审查时的字节记录，不追认旧运行时绑定。

本轮支持主代理收尾记账为“冻结候选指定路线技术通过；三项非阻断问题已披露”。正殿/药圃绕行仍不证明剧情门控，藏经楼与药圃正文邻接、担架与排水沟、钟楼完整机关/演员、全章高差与遮挡仍按plan待审；未开始这些新任务。M01–M04、人类与美术仍pending，首次玩家0/5。
