# Hubble 审阅修复 · 2026-11-28

已独立读取上级 `independent-review.md` 并用当前 gate 和实际运行时复现两项问题。修改仅限 `tools/campaign-production-gate.mjs`、`tests/tools/campaign-production-gate.test.mjs` 和本新子目录；上级 README、审阅记录、RED/GREEN、候选审计以及更早 production-gate 证据均保持原始字节。

## 修复

- **P2 深度锚底边**：遮挡排序锚改为闭区间 `worldBounds.y <= depthAnchorY <= worldBounds.y + worldBounds.height`，匹配运行时的像素区间 `[0,imageHeight]`。有限数值检查保留；不改变路线、出生或像素成员的边界规则。矩形/多边形两种 ownership 共用此修复。
- **P3 字节数组**：`analyzePolygonMaskOwnership()` 接受 `Uint8Array`（含 Buffer）和 `Uint8ClampedArray`，匹配运行时；不转写、不复制成有损编码，也不放宽为普通 Array、Uint16Array、Float32Array 或 Int8Array。精确长度和实际 0/255 二值检查保留。

像素归属仍按像素中心半开奇偶规则计算；闭区间只适用于深度排序锚。现有审批/运行 bundle 边界、候选拒绝和 C03 门槛未改变。

## 实际验证

```powershell
node --test --test-name-pattern="review-fix RED:" tests/tools/campaign-production-gate.test.mjs
node --test tests/tools/campaign-production-gate.test.mjs
```

第一条命令在修改 gate **之前**执行，`red.execution.json` 保存当时源码摘要；两项均实际失败，退出码 1：

- 世界 `{x:40,y:80,width:800,height:800}`、母图 8×8：世界底边 880 → 运行时像素锚 8，实际非空裁片返回世界锚 880，旧 gate 却拒绝。
- 同内容的单白点 clamped 缓冲被实际运行时接受，旧分析 API 却报 `Invalid single-channel mask byte length or encoding`。

修复后第二条完整执行，**119 项通过、0 失败、0 跳过、0 取消，退出码 0**；保留原 98 项，新增 21 项。日志在 `green.stdout.txt` / `green.stderr.txt`，时刻/命令/源码 SHA 在 `green.execution.json`。

新增覆盖：

- 非零世界原点、100 世界单位/像素；两种 ownership 分别检查世界锚 `80 / 80.25 / 480 / 879.75 / 880`，对应像素锚 `0 / 0.0025 / 4 / 7.9975 / 8`。每项核对实际非空运行时裁片的世界矩形和深度锚，再核对完整 gate 接受。
- 下界外 `79.75`、负世界 Y `-1`、上界外 `880.25`、NaN、正负 Infinity：gate 和运行时均拒绝。JSON 无 NaN/Infinity 字面量，序列化测试中的非有限数会成为 null；另用原始 JSON 数字 `1e400` 检查实际解析出的 Infinity，以及缺失/字符串锚的拒绝。
- `Uint8ClampedArray` 与 Buffer/Uint8Array 同内容结果一致；子数组偏移正确，背后的缓冲前后字节不变。
- 两种允许数组的中灰 128、长度错误继续拒绝；普通/非字节数组继续拒绝，并对照实际运行时。

实际运行时通过 TypeScript 在内存转译加载，源码未改，也未产生磁盘编译产物。所有测试夹具只生成于本子目录 `.fixture-*`，清理前验证绝对路径位于本目录。

`final-verification.json` 记录静态检查、原 98 项测试名保留核对、受保护文件/历史证据字节比对及当前源文件完整 SHA-256。静态检查包括 gate 和测试文件的 `node --check`。

## 限制

完整测试结果指本工具的全部 119 项测试；本轮未重跑整个项目 Jest、构建或 4K 候选审计。此前 1,228 个候选未归属白像素仍是历史审计结果，本次未修原始资产、未生成真实审批或游戏运行证据。没有使用浏览器/桌面，没有提交或派 agent。
