# v7审阅页原生输入复验

状态：**FAILED**；检查5项。

- PASS：Bound frozen nine-second candidate, complete inventory and no initial autoplay/player
- PASS：Native phase controls show lower swing and real material holes/rest/full sheath with actual/requested depth
- PASS：Native select and range input seek while paused, with received trusted events
- PASS：Real RAF playback pause/resume completes all13 phases once on one clock with correct inactive player
- PASS：Native focus loss pauses the timeline; reset clears phase traversal

实际错误（本目录保留，不覆盖）：

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   {
+     kind: 'warning',
+     text: 'Canvas2D: Multiple readback operations using getImageData are faster with the willReadFrequently attribute set to true. See: https://html.spec.whatwg.org/multipage/canvas.html#concept-canvas-will-read-frequently'
+   }
+ ]
- []

    at file:///C:/Code/no-return/tools/verify-bell-sequence-v7-review.mjs:149:78
```

来源、browser/headless helper与浏览器二进制SHA、隔离启动参数、实际观察、cleanup和变化检查见verification.json；received-trusted-events.json记录页面实际收到事件，sent-cdp-inputs.json记录发送输入。截图为本次实际输出。

仅审阅UI与预定9秒播放；不证明玩家躲闪、有限手姿、旋转稳定、扶柱送钟、完整M01或生产验收。user/art pending，productionApproved=false。
