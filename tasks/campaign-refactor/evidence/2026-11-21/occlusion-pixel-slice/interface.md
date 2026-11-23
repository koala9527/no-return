# M03 / M04 前景提取接口（技术竖切）

`src/gameplay/level/campaign-occlusion.ts` 拟导出：

```ts
extractTileOcclusion(
  map: { width: number; height: number; worldBounds: { x: number; y: number; width: number; height: number } },
  colour: { row: number; col: number; width: number; height: number; channels: 3 | 4; pixels: Uint8Array | Uint8ClampedArray },
  mask: { row: number; col: number; width: number; height: number; pixels: Uint8Array | Uint8ClampedArray },
  groups: readonly { id: string; polygon: readonly (readonly [number, number])[]; depthAnchorY: number }[],
): readonly TileOcclusionFragment[];

interface TileOcclusionFragment {
  groupId: string;
  row: number;
  col: number;
  pixelBounds: { x: number; y: number; width: number; height: number }; // 母图像素矩形
  worldBounds: { x: number; y: number; width: number; height: number }; // 左上到右下
  depthAnchorY: number; // 世界 Y；同组跨瓦片共同排序
  whitePixels: number;
  rgba: Uint8Array; // 透明黑孔；白区准确复制源 RGB(A)
}

compareOcclusionDepth(a: { kind: 'foreground' | 'actor'; worldY: number }, b: { kind: 'foreground' | 'actor'; worldY: number }): number;
```

供 root 实图验证：`map` 可以传切片清单（使用 `width`、`height`、`worldBounds`），`groups` 可传 `chapter-one-layout.json` 的 `occlusionGroups`（目前标注母图为 1024²；不隐式缩放到 4K）。遮罩入参必须预先解码为单通道 0 / 255，保留两个切片各自来源的 `row` / `col`；颜色建议传 RGBA8。裁片按母图像素中心采样，边界使用与原候选遮罩同一半开奇偶规则。`compareOcclusionDepth` 以升序排序（后绘覆盖前绘）；等 Y 时前景先绘、角色后绘。此接口不读取图像文件、Phaser、碰撞或 NPC 数据；切片哈希、完整清单与渲染接受方各自独立负责。
