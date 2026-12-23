# Bell motion 独立测试简报 002

复核日期：2026-12-01。结论：**GREEN，67/67 通过（core 53 + session 14），0失败、0跳过，退出码0。** brief-001 为65/65 GREEN，无RED。

本轮仅在 `tests/tools/bell-motion-session.test.mjs` 新增两项P3留证回归，保留已有断言。联合执行两份已授权的新测试；未改库、builder、数据或旧测试。

1. **Guide-only事件离开后可追溯、不可被外部修改。** 合成槌头置于远处，真实interiorStudy及collision resolver驱动玩家走动。头部风险计数始终0、端点无接触，只有guide stub产生一次事件；继续走开后最新检测为clear，历史仍保存正确起止时间、层、两端位置、componentIds及kind。修改回调原componentIds、快照嵌套位置/字段/数组后，内部记录和会话不变。此stub只验证留证通路，不是实际导轨几何测试。
2. **最新24条上限及start/reset清空。** 30次正事件后仅保留第7至30条，逐条核对顺序、时间和实际移动位置。start/replay清空历史、计数及最新结果并保留玩家位置/层；下一条从机关时间0开始。reset再次清空并回到ground出生点。

实际命令（workspace `C:/Code/no-return`）：

```text
"C:\Program Files\nodejs\node.exe" --test --test-reporter=tap tests/tools/bell-mechanism-study.test.mjs tests/tools/bell-motion-session.test.mjs
```

Node v24.21.0。原始stdout、stderr、退出码分别见 [run-002.stdout.txt](./run-002.stdout.txt)、[run-002.stderr.txt](./run-002.stderr.txt)、[run-002.exit.txt](./run-002.exit.txt)；stderr为空。
源码、测试、计划的运行前后SHA-256及旧证据保全记录见 [run-002.execution.json](./run-002.execution.json)；机器可读简报见 [brief-002.json](./brief-002.json)。

| 文件 | 本次SHA-256 |
| --- | --- |
| `tests/tools/bell-mechanism-study.test.mjs` | `456eae06e0aa6f5ef001a28ecc9e6a9159201d4edce0f53e9ccc1bc919f3ecf4` |
| `tests/tools/bell-motion-session.test.mjs` | `424d2f7b7deb416325cf4ebc1421c1b5b9754b7476131acc1dbe12d84b8e40f8` |
| `tools/lib/bell-mechanism-study.mjs` | `c8d15607e903a5a9d7c872e9fa07254820737a973b719251d7aa2f0d98f4f110` |
| `tools/lib/bell-motion-session.mjs` | `e581f451812b14ed29e0658bf87a83b4d3e9d30e9ebf71a1626e5fb17fc9569d` |

运行期间被测源码、两份测试及计划哈希不变。run-001/brief-001全部既有文件哈希不变；bell-motion-pre-integration旧RED两文件哈希与brief-001记录一致。所有本轮日志使用新编号、独占创建，未覆盖旧证据。

本次未发现实现缺陷。结论限候选运动学、真实行走wrapper与注入的保守风险留证；head-only不能认证全机构安全，stub不认证assembly数学，未验收颜色、伤害、Boss触发/战果或生产玩法。人类及art审核仍pending。
