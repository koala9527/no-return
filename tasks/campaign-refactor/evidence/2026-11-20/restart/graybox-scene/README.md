# 故事灰盒场景实现证据

本子任务仅新增 `src/scenes/campaign-map-lab-scene.ts`，主任务负责 `main.ts` 的 DEV 查询入口、独立 ADR 和真实浏览器验证。

## 运行与接口

- 类：`CampaignMapLabScene`；场景键同名；默认导出无。
- `preload()` 自行加载本地 `fighter_directional` 动作表，复用 `/art/actors/player/sheet-transparent.png`，单帧为 128×128。
- 数据只读取 `CHAPTER_ONE_GRAYBOX`，创建前运行 `validateGrayboxSpec()`；移动只由键盘／触控驱动 `stepGrayboxActor()`，没有更改位置、事实、奖励或剧情进度的测试接口。
- `inspectionSnapshot()` 返回 JSON 深复制，包含 `player.position`、`ready`、`worldBounds`、`obstacles`、`routes`（保留 `id/from/to/points`）、四位 `encounters`（保留 `locationId/approachRouteId`）、`checkpoints`、`exit`、入口／出口地点 ID、`playerStart`、`moveSpeed`、`npcSpawns`、`labels`、访问地点 ID、临近人物／遭遇 ID、对白、模式和实际触控按钮中心坐标。
- 真实输入：WASD／方向键移动；R 回出生点；M 随行／全图；E 或 F 阅读临近人物开场白；Enter 关闭；Esc 返回现有标题场景。触控方向按钮需按住；其余按钮在按下时触发。
- 世界相机只占 HUD 中间空间；UI 使用独立屏幕相机，人物显示原有动作帧。墙体／门洞、剧情范围、歇脚点、离山出口和 NPC 出生均来自数据层。
- NPC 前置事实尚未满足时显示淡色并标注「待剧情」，不能借阅读对白提交事实。灰盒没有战斗和奖励结算，也不读取或修改旧版旅程存档。

## 验证

写入前，主任务的真实浏览器 RED 记录表明 `?campaignLab=1` 仍停留在 `TitleScene`，8 秒后失败、exit 1。场景写入后 `pnpm typecheck` 输出 `$ tsc --noEmit`，exit 0。

最终浏览器 GREEN 由主任务执行并记录在相邻证据目录；本文件不将单独的编译通过当作运行验收完成。测试期间本场景文件保持冻结，以免 HMR 中断真实输入路线验证。

## 独立回滚

`scene.patch` 保存当前新增源文件；`ROLLBACK.sh` 只在显式给定的独立测试副本中删除本子任务新增的场景，且先核对精确 SHA-256。它不更改运行中的源文件，也不触碰其它智能体的工作。若主任务已经将场景接入 `main.ts`，需要由主任务事务同时撤回对应导入与注册，才能回到完整的旧入口状态。
