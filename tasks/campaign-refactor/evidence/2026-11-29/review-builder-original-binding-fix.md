# 审阅包 original 归属校验 P2 修复

日期：2026-11-29（Asia/Shanghai）。问题来源：[独立检查报告](review-builder-independent.md)。修复位置：[tools/build-campaign-review.mjs](C:/Code/no-return/tools/build-campaign-review.mjs:72)。

已修复：原件即使 SHA、尺寸和格式正确，也必须属于当前候选的 **chapterId、slug、version、assetDate**。先保存未修复代码的 RED，再编辑源码并用同一脚本得到 GREEN。没有生成审阅包文件，未改图片、运行场景、生产状态或版本发现逻辑。

## 精确修改

原先 `record.original`（旧 v2 为 `record.output`）只经过通用路径和真实字节检查，可能接受另一章的同尺寸图片。现增加一处归属检查：

```js
const originalSource = legacyV2 ? record.output : record.original;
const originalStem = `${assetRoot}/revisions-${assetDate}/${chapterId}-${slug}-${version}`;
if (originalSource !== `${originalStem}.png` && originalSource !== `${originalStem}.jpeg`) {
  throw new Error(`Revision original/chapter/version/date mismatch: ${path}`);
}
```

随后仍调用原有 `verifiedRevisionImage(originalSource, ...)`，继续核验 SHA-256、实际宽高、单页及格式。允许同版 `.png` 和 `.jpeg`，因此 `01-blood-night-v2.jpeg`、`01-blood-night-v3.jpeg` 的真实原件仍合法；没有放宽扩展名或日期匹配。

对修复后源码在内存中逆转上述局部及调用参数，恢复出的 SHA 与 RED 源码完全相同：**其余构建器字节未变化**。未改 SVG、多章记录、r2 选择、意见导出或发现逻辑。supersedes 的存在性与 SHA 本轮在验证脚本中核对，未扩展为新的构建器行为。

## RED / GREEN 原始证据

- 验证脚本：[review-builder-original-binding-check.mjs](review-builder-original-binding-check.mjs)。脚本 SHA-256：`4bdaad94c99e51f774d7c26f2883d0f2b4d7b5d4717af3eafd79a9b097549edd`；RED 与 GREEN 使用同一脚本。
- RED：[字面 stdout](review-builder-original-binding-red.stdout.txt) · [退出码 1](review-builder-original-binding-red.exit.txt)。
- GREEN：[字面 stdout](review-builder-original-binding-green.stdout.txt) · [退出码 0](review-builder-original-binding-green.exit.txt)。

| 阶段 | 实际时间（UTC+08:00） | 结果 | 构建器 SHA-256 |
| --- | --- | --- | --- |
| RED | 2026-11-29 11:22:14.729–11:22:17.316 | 5 PASS，6 FAIL，总计 11；退出 1 | `42cdb47c9653804fd84ea6dbb69e481c5b73b41027f0a9992586b61fc27072a0` |
| GREEN | 2026-11-29 11:26:24.446–11:26:27.025 | 11 PASS，0 FAIL；退出 0 | `0de922f98acc7c3c6113aaf3c31ab8107612567caa18d8a63627f5efc6b31dfc` |

两次执行各自开始、结束的源码哈希相同。11:27:43.549 的最终差异核对仍为 GREEN 哈希；构建器和验证脚本的 `node --check` 均退出 0。

RED 的真实同尺寸跨章原件案例输出：

```text
ACCEPTED wrong original design/validation/ink-maps-2026-11-20/revisions-2026-11-28/01-blood-night-v11.png as 05:v3
```

修复后该案例的 GREEN 字面拒收结果：

```text
Revision original/chapter/version/date mismatch: tasks/campaign-refactor/evidence/2026-11-29/imperial-city-v3-result.json
```

旧 v2 被误指向真实 v3 JPEG 的 GREEN 结果：

```text
Revision original/chapter/version/date mismatch: tasks/campaign-refactor/evidence/2026-11-28/imagegen-user-retry-success-01.json
```

六项由 RED 变 GREEN 的用例：真实 05:v3 → 01:v11 同尺寸原件；单独错 chapterId；单独错 slug；单独错 version；单独错 assetDate；旧 v2 output 被换成真实 v3 JPEG。单字段路径用内存别名返回合法图像字节，SHA/尺寸/格式保持正确，确保拒收来自归属校验而非文件缺失。

其余五项前后均通过：合法 v2/v3 JPEG 与皇城 PNG；多章 ID 与 pending 状态；r2 SVG 与两份旧稿来源；合法路径但错误原件 SHA 仍拒收；验证期间源码稳定。

## 无关行为保持

真实资料基线覆盖 `01:v2` 至 `01:v12` 及 `05:v3`，共 12 个修订候选，另含原索引十图。修复前后内存内容的哈希完全相同：

- `JSON.stringify(packet)`：`5479134938c403ac7506caf6dbac8b5d6b7f00d2c8aeb430ab3a3ab72ca51bde`
- HTML：`a4a66434116896dfee4d07d73a4e1af8611693cfb3b9cb5e3a87a84f161ae748`

因此，在这批真实输入下没有改变页面内容或绑定资料。两章 v3 仍各用 `revision-v3` / `revision-05-v3`，实际 HTML ID 无重复；所有修订的 style/layout 仍 pending、notes 为空、user/art pending、productionApproved false。

r2 的 `(576,435)、(494,435)` 已进入内存 SVG，两个 routeGaps 仍为 null；supersedes 两份旧稿可读，实际 SHA 均与 r2 记录一致。验证脚本没有把这些检查提升为碰撞或生产通过。

## 重现方式与边界

在仓库根目录执行：

```text
node tasks/campaign-refactor/evidence/2026-11-29/review-builder-original-binding-check.mjs
```

脚本读取当前构建器，在内存移除 import、提供只读依赖，截断最终 mkdir/writeFile 之前的代码，只返回 packet/html。负例通过 readFile 包装替换内存记录或图像路径别名，磁盘证据及图片不变。脚本本身写文件数为 0；本轮仅由外层命令保存 stdout 和退出码，未调用构建器的输出步骤。

未启动桌面、浏览器或子 agent，未跑全套测试，未做 SVG 视觉／碰撞／运行验证。v13 尚不在此次基线中，发现逻辑与章／版本日期映射未调整；本修复使用现有 revisionRecords 的 assetDate，不按原件自身随意放行其他日期。没有新增候选记录，也没有生产接线。
