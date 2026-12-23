# 钟楼连续梯段独立单测简报

结论：正常真实 collision 路线与几何检查通过；异常 resolver 防御存在实现缺口，当前套件保留红灯，需主代理修库后复测。

- 仅新增/修改 `tests/tools/bell-stair-study.test.mjs` 和本证据目录日志/简报。没有修改库、数据、builder 或已有 interior-study.test.mjs；没有浏览器/ComputerUse。
- 最终新增套件：74 项，70 通过，4 失败。已有 interior 套件：36 项全部通过。联合 110 项、106 通过、4 失败，退出码 1。
- 运行命令：`node --test --test-reporter=tap tests/tools/bell-stair-study.test.mjs tests/tools/interior-study.test.mjs`。实际可执行路径、参数、时间、退出码、前后 SHA-256 见 `run-002.execution.json`；逐字 stdout/stderr 分别在同编号文件。
- `run-001` 原样保留：64 项/61通过/3失败。首轮一个失败是测试夹具将阻挡 y 写为111，与脚框恰好接触，真实严格重叠规则不会挡X；只将该测试夹具改为110。另两个失败是下述真实实现缺陷。第二轮将子步1/3拆成独立用例，并补上四条真实接缝的超宽拒绝及成功跨缝后的异常保持。

通过的覆盖：

- 内存转译 src/gameplay/collision/move-resolver.ts 及真实 overlap.ts；独立 raw-floor 矩形差集全框 oracle，不使用模型 colliders/voids/legalPosition 作判定。
- 原 plan 全部17个路点（16段）ground699→stair625→half590、上层回路及完整返程，准确4次 crossing；每个观测步和真实 resolver 请求/返回都≤4世界单位，crossing坐标匹配真实单步。
- 250ms钳帧跨缝仍13个≤4子步；梯625可停、左右受阻、向内恢复、返底层；half西/东/北/南西肩/南东肩阻挡。
- 旧两层F路线保留，原 ground/half 几何不变；同XY按layer独立，底层经旁路到(949,560)/(949,602)不切层。新候选F无效。
- 四条接缝逐一检验触线不切、严格方向、错层不切、整脚宽贴边可过、超出0.125不能过、八轮正反跨缝不抖；斜移采用真实X解算后的宽度、横移不切层。
- 无对偶/不匹配对偶、窄span/等体宽span/畸形span、非有限数、无效层/同层、越图接缝、重复/重叠、F混用、悬空源/目标、内部微小洞/障碍、非初始层非法start均拒绝。合法接缝但目标端点悬空时不提交跨缝。
- NaN/Infinity/缺字段/null/throw/出地面resolver错误不污染位置；已成功跨缝后出错保留最后合法位置/层/历史；snapshot深拷贝/reset/selectUnit检查通过。
- frozen base+plan可组合且不变、candidate无引用别名；原JSON与plan磁盘字节不变。userReview/artReview保持pending，productionApproved=false。

交给主代理的缺陷：

`tools/lib/interior-study.mjs` 的 move 在 `model.resolveMove(...)` 返回后没有检查每轴位移是否有限且处于本步 bounded 请求的方向/幅度范围。当前只检查 next 是否在floor内，因此可提交合法地面中的非法运动。

复现：内存openFixture，scale=1、half=10、start=(100,109)，ground→stair接缝y100。向上move100ms拆成5个y=-4子步；第1或3次resolver改返y=-20，实际记录109→89或101→81的20世界单位跨缝，帧末y73；改返y=+4也未拒绝，帧末y97。

期望：在读取/提交next与crossing前验证resolver结果，拒绝超长、反向、非有限/无结构返回。错误应抛出并保留最后成功子步的位置、层和crossing，不回滚之前合法子步。测试文件末段的4项失败保留，不改成todo/skip、不改库绕过。

消息交接：尝试给已识别的主聊天发消息，工具返回“cannot send to your native ancestor”；当前没有可用原生协作发送工具。以此简报和最终回复回交。

非测试源文件在首轮至第二轮间 SHA-256 一致：true。

- tests/tools/bell-stair-study.test.mjs: 880be261c41098bf47d0583cbd6797b68aba28815d981dad2196b8158074b7a4
- tests/tools/interior-study.test.mjs: bf010825ccd34fb55199e591702c342129c3dead59a8522d73dc6b8fc6b6e49d
- tools/lib/interior-study.mjs: e52af35d9f5906e07294071760ff5f249823ad1157342a31c93f454373bd2efa
- tools/lib/bell-stair-study.mjs: 0b020018156116eff567cf5000cabe4b3cdf29f36560bf44713ba5132d70d4bb
- tools/build-campaign-interior-study.mjs: e636ba6d1ae8d7db4c2a7d7e03caf27f5f31555b93bbbe2e4e0fa1b4c7f5eb17
- src/gameplay/collision/move-resolver.ts: 3683922e92f661e42eca2313dd9ec349ad862f5c1fe01c127165294b1d0c6602
- src/gameplay/collision/overlap.ts: 917d480269d367aa57d1b34128ac42ac3a216c145e08bd5b50b0fc3ac36b7bce
- src/gameplay/collision/types.ts: ac54b1d122cdf3fbc1fe9a310814f5117ae7717dab94678b49461807c50a0a15
- tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json: 9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json: f703247755afae462fcf0eca47f6710eda658bf6fd1f8d3bd6c84003d6a82d21

范围：仅候选单元模型/几何证据；不构成 M01/M04 或生产验收。真实键盘隔离runtime与可视检查由主代理另行处理。
