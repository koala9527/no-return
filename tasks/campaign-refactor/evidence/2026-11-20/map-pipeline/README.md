# M02 · 4×4 地图与二值遮挡导出工具验证

本工具只进行无损切片和校验，不执行生成式高清化，不改变现有游戏入口或碰撞逻辑。

## 配置与命令

配置最小结构如下；`anchors`、`metadata` 可省略，其余字段必填。章节和地图 ID 仅允许小写字母、数字与中划线。世界范围的四个值必须是安全整数，宽高须为正；世界单位与图片像素独立。锚点在世界范围内，不能落在右/下排除边界。

```json
{
  "chapterId": "blood-night",
  "mapId": "tianyue-mountain",
  "worldBounds": { "x": 0, "y": 0, "width": 8192, "height": 8192 },
  "anchors": [{ "id": "start", "x": 256, "y": 7680 }],
  "metadata": {
    "purpose": "native-validation",
    "upscaleStatus": "not-upscaled"
  }
}
```

`metadata` 原样保留调用方的用途说明；这不是工具对高清化质量或可玩性的认证。清单中的 `inputResolution` 是本次实际输入像素，`processing.operation=lossless-crop-only`、`processing.resized=false` 准确描述工具本身行为。

```powershell
node tools/map-pipeline.mjs export --map PATH_TO_MAP --mask PATH_TO_MASK.png --config PATH_TO_CONFIG.json --out NEW_OUTPUT_DIRECTORY
node tools/map-pipeline.mjs verify --dir NEW_OUTPUT_DIRECTORY
node --test tests/tools/map-pipeline.test.mjs
```

输出目录的父目录须存在；输出目录本身必须不存在。工具验证输入后独占创建输出目录。输出内容恰好为 `manifest.json`、`colour/` 与 `mask/`：各有 16 张无损 PNG，命名 `r00-c00.png` 至 `r03-c03.png`。行列从 0 开始，图像与世界坐标均使用左上原点、X 向右、Y 向下。每块世界宽高为总世界宽高的四分之一，与单片像素尺寸分别记录。清单包含文件 SHA-256、源文件 SHA-256 以及整图规范解码像素的 SHA-256，`verify` 无需依赖源文件即可拼回全部像素并检查一致性。

掩模必须是真 PNG、与色图同尺寸且每像素为中性黑/白；可以输入无透明度的 RGB 黑白 PNG，工具统一输出单通道灰度 PNG。透明像素、中灰、彩色像素和 JPEG 编码均被拒绝。白区表示按对象深度分组的候选前景，黑区表示基础地图。它不定义碰撞、可走区或 NPC 出生合法性；本工具对锚点只验证世界边界，障碍相交由关卡契约校验及实玩负责。

## 已运行的证据

- `red.txt`：实现文件不存在时，27 项中的第一批 23 项测试实际失败；退出码 1。
- `metadata-red.txt`：新增用途和原生分辨率记录的测试在实现字段前失败；退出码 1。
- `green.txt`：最终 27 项全部通过，0 失败、0 跳过；退出码 0。
- `synthetic-map.png`、`synthetic-mask.png`、`config.json`：12×8 技术测试数据，不是游戏地图美术。
- `sample-native/`：当前版本真实导出的 16+16 张小图和清单，已执行导出与独立验证；`sample-tiles/` 是添加原生处理元数据前的首轮历史结果，不应作为当前清单示例。

覆盖：色图/遮罩逐像素拼回、独立世界坐标、非 4 倍数输入、遮罩尺寸不符、中灰/彩色/透明/JPEG 遮罩、非整数世界范围、不合法章节 ID、出生锚越界、目录已存在、缺片/多片/重复名/重复坐标/路径逃逸、错坐标/改哈希/错编码/错尺寸、修改遮罩后即使更新单片哈希仍被整图像素哈希检出、CLI 错误参数。

依赖使用项目已有 `sharp 0.35.3`，运行时为 `Node.js v22.23.2`；未修改依赖文件。游戏内渲染、高清放大方法、美术遮罩准确性与主支路可达性仍须单独验收。
