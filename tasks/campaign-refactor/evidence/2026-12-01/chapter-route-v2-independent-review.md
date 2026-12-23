2026-12-01，独立v2契约复测已冻结为 **GREEN：9/9通过，真实Node退出码0**。只改作者新v2模块后的同一测试被原样重跑，未弱化断言；旧RED完整保留。候选技术通过不等于浏览器全部交互、生产或M01验收。

实际命令：`node --test tests/tools/chapter-route-v2.test.mjs`，Node v24.21.0，工作目录 `C:/Code/no-return`。

| 独立记录 | 结果 | 说明 |
| --- | --- | --- |
| chapter-route-v2-independent-run-01 | 8/9，exit1 | 显式gate.layerId=null、gate.initialState=null、landmark.layerId=null被当作缺省接受。 |
| chapter-route-v2-independent-run-02 | 9/9，exit0 | 三处改为仅undefined默认；显式null与其他非法值均拒绝。测试文件未变。 |

run-02的execution.json包含实际stdout/stderr哈希、退出码、九份测试/源码/输入快照及旧RED完整性检查。run-01所有快照与stdout/stderr仍匹配原哈希，exit1保持；运行期间输入未变。旧v1的module/build/verify、HTML、packet及runtime02 verification六份绑定均匹配，不覆盖任何旧证据。源码更正仅影响缺省值处理，没有改动冻结v1 plan或旧路线。

通过范围：

- 使用冻结 `exterior-route-v1.proposal`、真正转译的resolveMove/overlap与PLAYER_CONFIG，不替换碰撞函数；每次真实resolver调用检查完整44world脚框。
- 缺省ground/closed有真实门阻挡；显式open从空extras开始、能实际穿过；open/closed两种声明初态的reset均准确恢复。
- 门layerId和landmark.layerId必须引用实际层；显式null、空/未知层及非法初态拒绝。门边界正尺寸/图源范围、有限界内交互点、正半径、非空ID与重复landmark拒绝。
- 在冻结南起点按真实数字方向逐帧行走到钟楼，不改出生点、不注入位置或选层；sameXY在ground只记ground landmark，half门在ground不阻挡且不能远层操作，经原连续梯上half后才记half landmark并由该门实际阻挡，打开后能通行。
- 开门状态下关门压当前完整脚框，位置、层、时间、行走计数、访问记录、extra与门态原子不变，仅新增拒绝事件；真实走开后能关闭并实际阻挡。
- 暂停冻结运动、两套时钟和门交互；恢复有效；reset清行走/接缝/事件进度并恢复合法起点。非法帧拒绝、快照深拷贝与输入不变检查通过。

本轮没有重跑浏览器或审阅新页面。主代理的route-v2 runtime01/02与CDP touchEnd修复是另组记录，本报告不替代其运行结论。这里没有其他新失败，也没有新增生产需求。

冻结SHA256：

| 文件 | SHA256 |
| --- | --- |
| tests/tools/chapter-route-v2.test.mjs | 01721385aaa15b845db84db9729dd09b7052d19b88850ba3cec55d7892db7dcc |
| tools/lib/chapter-route-v2-study.mjs（GREEN） | cdeb3db50dc17018c8d80325a4ab17978c7cff892711e49d8d1b61e33c730381 |
| tools/lib/chapter-route-v2-study.mjs（保留RED快照） | 49fe301c365b98c89e55407cc4e47f420391f247c81124d53bdf40baf602106f |
| exterior-route-v1.json | c5e29208abbeb192489445ba24a973e9681b8bb9b67dc9d9539a22def0f4b4dc |

测试及本报告在上述版本上冻结。M01–M04、人类/美术仍pending，首次玩家0/5不变。
