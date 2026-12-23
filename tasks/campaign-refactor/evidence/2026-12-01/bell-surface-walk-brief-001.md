# Bell surface walk 独立实现与测试简报 001

复核日期：2026-12-01。**最终9/9 GREEN，0失败、0跳过，退出码0。** 首轮原坡面7/7 GREEN保留为run-001；新增留物接口后为run-002。无RED或削弱断言。

本轮只新增 `tools/lib/bell-surface-walk.mjs`、`tests/tools/bell-surface-walk.test.mjs` 与同目录 `bell-surface-walk-*` 证据。旧core/session/interior/builder/page及三份方案与基线哈希一致，未修改。

## 接入

```js
const walk = createBellSurfaceWalk(model, { floor: motion.floor, playerConfig: player.PLAYER_CONFIG, unitId: 'bell' });
const session = createBellMotionSession(walk, motion, 22, inspectAssembly);
walk.setExtraObstacles('half', [{ id: 'latched-sheath', bounds: [x, y, width, height] }]);
walk.setExtraObstacles('half', []); // 移除该层动态阻挡
walk.snapshot().extraObstacleIds; // 各层的独立ID数组
```

返回snapshot/move/reset/setExtraObstacles。move每次精确一个1000/60ms逻辑帧（不要截成16.66）；session负责时间累计，暂停时不调用move。内部创建私有interiorStudy、复制units，保留真实resolver和完整44world脚框。

动态extras按层整批替换，只在当前脚框合法且不会在当前层压人时提交。拒绝非法、越界、空/重复ID、与固定障碍或其他层extras冲突的ID；失败不改任何状态。[]移除，reset清除全部extras而保留原固定墙/地面补集。固定颊块可由调用方先写入原model后再创建wrapper。动态extras只新增XY阻挡，不新增支撑高度。

## 行走语义与独立oracle

先阅读真实PlayerController.applyMovement、movement.ts及PLAYER_CONFIG。普通无修正行走在60Hz下三帧达到200world/s；测试直接转译执行实际PlayerController作为速度oracle，覆盖模拟量幅值、对角归一化、松键即时零位移但内部速率衰减、反向保持速率。未抽取或宣称战斗动作/格挡/闪避等状态。

坡面来自compiledMotion.floor；当前方案为ground0、half240，y652起坡、y608变平、y602切half。每帧按坡折点分段斜长预算缩短XY，不用起点坡度近似整个跨折步。实际返回位移沿中心XY合向量升到坡面，累计各段3D弧长；resolver的X后Y是碰撞探针顺序，不将其当作两段实际行走。碰撞不返还预算，通口边缘的潜在跨缝可能略保守。

独立测试通过展开坡道坐标验证上下行的整条路线、所有坡折点和四次切层；斜向使用独立三维勾股计算，逐帧及累计路径均不超过实际控制器的包络。实际resolver验证双侧墙滑、不跳层、44框与原固定边界。另以修改层高和rampTopY的合成compiled floor证明没有写死240/608。

额外两项测试实走验证留鞘阻挡、移除后通行、reset保留固定墙；非法/重复/越界/压人整批更新的完整快照不变，旧阻挡仍生效，同XY异层身份保留。

## 边界

**低板neutral top248可由core的supportPatches描述；本adapter不解决板面进出和动态横木上下。** snapshot明确supportPatchesApplied=false、dynamicFootBeamSupported=false。传入248patch的测试只证明不会误报已处理支撑，中心高度仍取原ramp/landing。竖向完整脚框人体包络仍由core负责，中心路径不是骨骼或人体体积认证。

没有运行浏览器/ComputerUse，没有动态玩法或生产验收；新v3页面接线、slot结果、危险清除与几何审核由其负责方另验。人类和美术pending。

## 命令与保全

```text
"C:\Program Files\nodejs\node.exe" --test --test-reporter=tap tests/tools/bell-surface-walk.test.mjs
```

Node v24.21.0。
- [run-002 stdout](./bell-surface-walk-run-002.stdout.txt)、[stderr（空）](./bell-surface-walk-run-002.stderr.txt)、[退出码](./bell-surface-walk-run-002.exit.txt)。
- [run-002实际命令/前后哈希/旧证据保全](./bell-surface-walk-run-002.execution.json)。
- [机器可读简报](./bell-surface-walk-brief-001.json)。
- 两次run各保存当次source/test快照，日志全部使用独占创建，未覆盖。

| 文件 | SHA-256 |
| --- | --- |
| tools/lib/bell-surface-walk.mjs | 98452817d338345bd37b06c57525081e01a60252139d23c3eb90bc7d7cc9f046 |
| tests/tools/bell-surface-walk.test.mjs | e5172d2d9cc0443a061f7d55c94d167a7aac376e2704289478e0530bce3824e1 |
