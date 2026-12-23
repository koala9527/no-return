# 钟楼连续梯段原110项复测：GREEN

结论：bell-stair原74项与interior原36项全部通过，联合110/110、0失败、0跳过、退出码0。

更正上一简报的解释：run-003的失败来自旧测试绑定了原错误文案，而新增的更早防御校验是合法增强；这不是游戏/运行兼容问题。主代理调整旧测试预期，使resolver错误regex接受原escaped与新的outside-requested两种诊断。此测试预期调整不改变游戏或运行行为。

- 实际命令：`node --test --test-reporter=tap tests/tools/bell-stair-study.test.mjs tests/tools/interior-study.test.mjs`。
- GREEN证据：`run-004.stdout.txt`、`run-004.stderr.txt`、`run-004.exit.txt`、`run-004.execution.json`；保存原始stdout/stderr、实际命令/时间/退出码及所有对应源码前后SHA-256。
- 字节级核对：仅在内存撤销旧测试新增的一行注释与regex展开，SHA-256精确恢复run-003记录。确认强制抛错、最后成功子步位置保留、错误后恢复的所有断言未改。本轮这些断言均执行通过。
- 原74项bell-stair测试未改；与run-003相比，除主代理调整的interior测试外，其余已记录源码/数据SHA-256全部一致；本轮运行前后所有源码哈希一致。
- run-001/002/003和brief-001/002全部保留，文件SHA-256在本轮前后及简报保存时一致，且与已有证据哈希清单核对一致；没有覆盖任何RED。
- 4项超长/反向位移测试属于防御/故障注入检查，正常真实resolver不会返回这些位移；通过表示错误子步被拒绝且状态保持，不应描述为修复正常移动中已发生的跳跃。
- 本测试代理本轮只新增本目录日志/简报；未改任何测试、库、数据或builder。scope仍为原74+36，未开浏览器/ComputerUse，未做生产验收。userReview/artReview仍pending，productionApproved=false。

对应测试与库哈希：

- tests/tools/bell-stair-study.test.mjs: 880be261c41098bf47d0583cbd6797b68aba28815d981dad2196b8158074b7a4
- tests/tools/interior-study.test.mjs: 0e18b02a3ba2752f1f624fc8dc8d23a73562292ad4b6494c878143b4817c1bdd
- tools/lib/interior-study.mjs: a990c1a8b513db65a82f28be1d272088b0a2d1fab28e292897026027c421d6a3

其余源码及旧RED完整哈希见run-004.execution.json和本简报JSON。
