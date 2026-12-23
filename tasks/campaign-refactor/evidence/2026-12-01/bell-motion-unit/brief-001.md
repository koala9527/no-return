# 钟楼运动学与实际步进wrapper独立单元测试

日期：2026-12-01（Asia/Shanghai）。结果：GREEN；只运行两份新增测试，65/65通过、0失败、0跳过，退出码0。未运行旧套件、浏览器或ComputerUse。

- tests/tools/bell-mechanism-study.test.mjs：53项全部通过。
- tests/tools/bell-motion-session.test.mjs：12项全部通过。
- 实际命令：`node --test --test-reporter=tap tests/tools/bell-mechanism-study.test.mjs tests/tools/bell-motion-session.test.mjs`。完整实际可执行路径、参数、时间、Node版本、退出码及源码/数据哈希见run-001.execution.json；run-001.stdout.txt与stderr.txt保存原始输出，exit.txt保存退出码。

独立判据与已执行覆盖：

- 3D pivot→head距离始终等于同一绳长，pivot→ropeEnd为绳长减球半径，ropeEnd→head恰为半径；滑动悬点与竖直摆平面分离核对。
- 用已知1/4、1/2、3/4平滑插值权重与关键帧边界的连续性检验，不复刻库中区间实现作为期望值；时间前后夹取及不循环检查。
- 解析sin正负峰与cos极值、负方向/斜轴、滑移及多个反转关键帧的保守球包络。附加密集参数见证使用“所有插值权重均可达”的数学性质，不把生产sample自身当唯一oracle。
- floorHeightAt在y652/y602对接，rampTopY608至seam602为平顶；44/40完整XY盒的竖向范围为整脚框最小地面至最大地面+88；不采用中心feetZ或骨骼姿态。
- 支撑板顶244：演员中心在板外但脚框边缘触及仍抬高上界；支撑按层限定；移动端点均离板但端点运动包络经过板时也加入高度。
- 球vs盒独立3-4-5角点切触和3D高度/世界缩放判据；同XY楼下/半层数值高度分离；快速10ms扫过中间实际触及但两端不触及时仍记录possible。
- 明确两种false positive：球的轴对齐包围盒角落重叠但真实球不碰；单调XthenY路径包络内部包含未走过的另一角，保守诊断仍可positive。不能把possible当精确碰撞/伤害。
- “槌头清、绳不清”解析反例：固定球心低于半层体积，head-only报告无暴露，但绳段内部(0,0,170)穿过演员盒，证明head-only clear不能认证全机构安全；未调用assembly模块。
- 实际bell-mechanism-v2.json：2275ms滑动悬点y627、9300ms悬点y560、完整关键帧/绳长140/露绳120、rampTop608、演员全脚框以及显式映射footBeam→floor.supportPatches的板顶244均执行。来源数据/审批保持原样。
- 编译输入不可变且结果深冻结；27类非法schema变体及非法时间/演员/区间参数拒绝；合法夹取、零长度时间区间保持有限输出。没有声明对全部有限浮点极值做了穷尽验证。
- session使用真实buildInteriorModel/createInteriorStudy/applyBellStairStudy与内存转译的src/gameplay/collision/move-resolver.ts及overlap.ts；不是成功移动替身。
- 60Hz累积与碎片时间等价、真实每步200/60世界位移、静止推进机关、背景帧250ms夹取、暂停两者及恢复丢弃余数、动作结束保持末姿态、ground→stair→half及返程不重置外部时钟/风险计数、不因机关自动切层、reset回ground。
- startMotion是显式实验启动/重放：机关时间和暴露诊断重新归零，玩家XY/layer/已有移动状态保留；这不是Boss触发、战斗窗口或战果验证。
- 一帧快速穿槌时两端精确接触为false，但exposureSteps与recentExposure仍记录保守风险。
- assembly仅注入已标明fixtureOnly的回调验证配置标记、绝对时间与完整actorEnvelope传递、静止持续计数、暂停停止调用、跨缝不清零并附assemblyExposure、启动/重放/reset清诊断计数、snapshot拷贝；不等待或验证Hubble的assembly几何。

证据与边界：

- 本轮只写两份指定新测试及bell-motion-unit的新编号日志/简报，未改库、旧测试、builder或plan。未发现新的可复现实装缺陷，因此不伪造RED；之前缺字段RED位于bell-motion-pre-integration并保持原样。
- 所有记录源码和plan运行前后哈希一致。旧RED文件在本轮前后及简报生成时哈希一致，未覆盖；其哈希列于下方及JSON。
- 65项通过只证明上述候选接口与反例，在给定输入下满足被测契约；不证明绳索/槽/支架的全机构净空、受力、动画、真实人类操作、伤害/AI/奖励、M01/M04或生产。user/art保持pending，productionApproved=false。

本轮源文件SHA-256：

- tests/tools/bell-mechanism-study.test.mjs: 456eae06e0aa6f5ef001a28ecc9e6a9159201d4edce0f53e9ccc1bc919f3ecf4
- tests/tools/bell-motion-session.test.mjs: 76881f9b76c8034de9a9e2d600fd9b44876a306cfa361e6ee5aa722902e2da5a
- tools/lib/bell-mechanism-study.mjs: c8d15607e903a5a9d7c872e9fa07254820737a973b719251d7aa2f0d98f4f110
- tools/lib/bell-motion-session.mjs: dc5d734e93021ca09b5081634e3370f00a8f9577f7aef05e1ccd049c3e07836a
- tools/lib/interior-study.mjs: a990c1a8b513db65a82f28be1d272088b0a2d1fab28e292897026027c421d6a3
- tools/lib/bell-stair-study.mjs: 0b020018156116eff567cf5000cabe4b3cdf29f36560bf44713ba5132d70d4bb
- src/gameplay/collision/move-resolver.ts: 3683922e92f661e42eca2313dd9ec349ad862f5c1fe01c127165294b1d0c6602
- src/gameplay/collision/overlap.ts: 917d480269d367aa57d1b34128ac42ac3a216c145e08bd5b50b0fc3ac36b7bce
- src/gameplay/collision/types.ts: ac54b1d122cdf3fbc1fe9a310814f5117ae7717dab94678b49461807c50a0a15
- tasks/campaign-refactor/evidence/2026-12-01/bell-mechanism-v2.json: 7defe9e7a93de6fe771ca68ad1c02979c3f6324583ef8eee54d74961bcf43425
- tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json: 9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json: f703247755afae462fcf0eca47f6710eda658bf6fd1f8d3bd6c84003d6a82d21

保留的先前RED文件SHA-256：

- tasks/campaign-refactor/evidence/2026-12-01/bell-motion-pre-integration/bell-mechanism-study.before.mjs: 7151e5a0cd9ca8a978cfc8cb4b4a2755c35df9d8c03198450e1c6883b80eda9e
- tasks/campaign-refactor/evidence/2026-12-01/bell-motion-pre-integration/verification.json: 221214be1dfc894642a5439794f96615ba9740744d7e1132b0a78579df7eaa01
