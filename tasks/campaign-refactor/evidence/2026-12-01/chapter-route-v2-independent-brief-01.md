2026-12-01，独立v2契约首测：**RED，9项中8通过／1失败，真实Node退出码1。** 实际命令 `node --test tests/tools/chapter-route-v2.test.mjs`。`chapter-route-v2-independent-run-01/` 保存stdout/stderr、退出码、命令、九份测试/模块/输入快照及SHA256，并绑定六份旧v1模块/页面/packet/runtime02；运行期间全部无变化。

失败是三种显式null被当作缺省接受：`dynamicGate.layerId=null`、`dynamicGate.initialState=null`、`landmarks[0].layerId=null`。新契约规定门层/landmark层缺省为ground，否则须为真实层；门初态缺省closed，显式仅open/closed。当前模块用 `??=` 会把null也默认化。测试保留八种无效层/初态输入，其中其余五种已拒绝；不修改作者模块或降低断言。

已通过：冻结v1 proposal与真实resolveMove/overlap/PLAYER_CONFIG，完整44脚框；缺省ground/closed实际阻挡；初始open无extra且能实际穿过，reset回声明初态；门几何/交互参数/非空ID；压当前全脚框关门原子拒绝（仅追加拒绝事件），走开后能关闭且确实阻挡；暂停冻结位移/时钟/交互、恢复及reset清计数；从冻结南起点实际数字方向输入走到钟楼，在同XY的ground与half分别访问，half门在ground不阻挡/不可操作，上连续梯后在half实际阻挡且可开；快照不可反向修改状态。未改出生点、未注入位置/层。

这是一组候选接口与几何回归，不代表浏览器、剧情或M01验收。主代理修正后用新run编号复测，保留本RED。另已与Hubble协调v7三摆/新槽API；其候选尚未冻结，三摆独立实体审查另行记录，不与本组结果合并。
