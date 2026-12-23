# 钟楼连续梯段原74+36复测

结论：钟楼原74项全部GREEN；联合原110项为109通过、1失败、退出码1，当前不能标记联合GREEN。

- 实际命令：`node --test --test-reporter=tap tests/tools/bell-stair-study.test.mjs tests/tools/interior-study.test.mjs`。
- 新证据：`run-003.stdout.txt`、`run-003.stderr.txt`、`run-003.exit.txt`、`run-003.execution.json`。stdout/stderr为实际原始输出；execution含参数、运行时间、源码前后SHA-256及旧RED文件前后SHA-256。
- 新增前置检查使原4项超长/反向位移防御注入测试全部通过。这些是人为注入的resolver契约违例，正常真实resolver不会返回这些位移；不表示正常移动曾出现20世界单位跳跃。
- 旧36项中35通过，1项因异常文案变化失败：`tests/tools/interior-study.test.mjs:589` 要求 `/Resolver escaped the current floor/`，新增前置检查实际抛出 `Resolver returned a displacement outside the requested segment`。旧测试未被修改，失败未被隐藏。该旧测试在异常文案断言处终止，其后位置保持断言本轮没有执行完。
- 请主代理在库侧维持旧防御注入用例的诊断兼容，然后用原74+36再次复测。测试代理未改库/数据/builder，也未改任何测试。
- run-001/run-002及brief-001所有文件，在本轮前后与简报保存时SHA-256一致；所有测试、原proposal/plan、collision源码与run-002的记录一致。唯一已知源变化为主代理修复的tools/lib/interior-study.mjs。
- 范围保持独立候选单元/几何及防御注入；没有新增测试、没有浏览器/ComputerUse、没有生产验收。user/art仍pending，productionApproved=false。

本轮源码哈希：

- tests/tools/bell-stair-study.test.mjs: 880be261c41098bf47d0583cbd6797b68aba28815d981dad2196b8158074b7a4
- tests/tools/interior-study.test.mjs: bf010825ccd34fb55199e591702c342129c3dead59a8522d73dc6b8fc6b6e49d
- tools/lib/interior-study.mjs: a990c1a8b513db65a82f28be1d272088b0a2d1fab28e292897026027c421d6a3
- tools/lib/bell-stair-study.mjs: 0b020018156116eff567cf5000cabe4b3cdf29f36560bf44713ba5132d70d4bb
- tools/build-campaign-interior-study.mjs: e636ba6d1ae8d7db4c2a7d7e03caf27f5f31555b93bbbe2e4e0fa1b4c7f5eb17
- src/gameplay/collision/move-resolver.ts: 3683922e92f661e42eca2313dd9ec349ad862f5c1fe01c127165294b1d0c6602
- src/gameplay/collision/overlap.ts: 917d480269d367aa57d1b34128ac42ac3a216c145e08bd5b50b0fc3ac36b7bce
- src/gameplay/collision/types.ts: ac54b1d122cdf3fbc1fe9a310814f5117ae7717dab94678b49461807c50a0a15
- tasks/campaign-refactor/evidence/2026-11-29/interior-structure-proposal.json: 9a4d61d03280ba42202aa55b8518e2395e36d6a826852241f0512504a9491c17
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-space-v1.json: f703247755afae462fcf0eca47f6710eda658bf6fd1f8d3bd6c84003d6a82d21

旧RED与简报文件哈希（复测前后相同）：

- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/brief-001.json: 67725f736033b8a2e19a67242aaca85c20eb70e6db03111c0bcf2a4279988531
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/brief-001.md: 05e69bc4bfc1ab993955bd16c74ea3048edd2e533b6ecf5efeb4aecc10ed4617
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-001.execution.json: 4e0c1c7b8d2043b5a9fd3867be0913f51fe0e2639382c803c5acad693243e9bb
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-001.exit.txt: 4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-001.stderr.txt: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-001.stdout.txt: d39dfe629b6f538c9788003575f7f82588ce7bc1869048cce2b9fd74bd83d433
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-002.execution.json: 6fa30c8c36e6b4e77b33f7e0056d3f58ec1818316d6745b09fd501d3001b1756
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-002.exit.txt: 4355a46b19d348dc2f57c046f8ef63d4538ebb936000f3c9ee954a27460dd865
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-002.stderr.txt: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
- tasks/campaign-refactor/evidence/2026-11-29/bell-stair-unit/run-002.stdout.txt: 188b1999583bcf1b1658583573dc543b6b872ec797f54568ed20359ed7a6ddf5
