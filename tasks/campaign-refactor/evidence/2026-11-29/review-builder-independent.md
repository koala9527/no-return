# 审阅包构建器多章绑定独立检查

日期：2026-11-29（Asia/Shanghai）。对象：[tools/build-campaign-review.mjs](C:/Code/no-return/tools/build-campaign-review.mjs)。本次只读代码和相关证据，仅新增本报告；未改构建器、图像、来源记录或布局文件，未写审阅包输出，未启动浏览器、桌面或子 agent。

**结论：当前真实资料中，未发现 `01:v3` 与 `05:v3` 的页面 ID、表单意见、审阅 PNG、Agent 意见串绑；r2 选中正确，旧稿路径与哈希在最新读取版本中保留。发现一处 P2 来源校验缺口：`original` 只验证文件完整性，没有验证其章／版本归属，错误记录可让某章候选挂上另一章图片作为“生成原件”。** 当前磁盘上的两章 v3 记录没有触发该错误；以下复现只替换内存读取值。

这是构建器绑定检查，不是地图视觉复核、布局或生产批准。所有真实候选继续 `userReview: pending`、`artReview: pending`、`productionApproved: false`。

## 读取时间与并发变化

| 读取点（UTC+08:00） | 构建器 SHA-256 | 覆盖情况 |
| --- | --- | --- |
| 2026-11-29 10:23:13.041 | `26b1dee0d94560b8af2b62befc03ba2e06e04a2ec3e1a457f307e4971d38c151` | 首次固定哈希的快照，200 行；包含多章记录与 r2 选择，尚未把 supersedes 展开到 layoutReview。 |
| 2026-11-29 10:46:06.477–10:46:07.389 | `42cdb47c9653804fd84ea6dbb69e481c5b73b41027f0a9992586b61fc27072a0` | 内存复现所用快照；运行开始与结束哈希一致。已加入布局 SVG、layoutProposals，以及 revision/supersedes/独立复核引用。 |
| 2026-11-29 10:46:48.693 | `42cdb47c9653804fd84ea6dbb69e481c5b73b41027f0a9992586b61fc27072a0` | 再次只读核对，仍为同一版本；以下源码行号按此版本。 |

已识别到主代理并发更新，不把首次快照中缺少 supersedes 的情况作为当前缺陷。新增 SVG 只检查与本任务有关的章／版本键及来源连接，没有进行 SVG 视觉、样式或完整几何验收；本报告不覆盖上述最终哈希之后的修改。

## P2：生成原件未校验章／版本归属

位置：[第 67 行的 source 约束](C:/Code/no-return/tools/build-campaign-review.mjs:67)、[第 72 行的 original 验证](C:/Code/no-return/tools/build-campaign-review.mjs:72)、[第 39 行的通用文件验证](C:/Code/no-return/tools/build-campaign-review.mjs:39)、[第 195 行的生成原件链接](C:/Code/no-return/tools/build-campaign-review.mjs:195)。

`source` 被要求严格等于当前章、slug、版本和 assetDate 对应的 PNG 路径，因此审阅 PNG 的跨章误配会拒收。相比之下，`record.original`（旧 v2 为 `record.output`）直接交给 `verifiedRevisionImage`；后者只要求合法 revisions 目录路径、匹配的 SHA、尺寸和格式，未要求文件属于当前章／版本。SHA 正确只能证明读到了所指文件，不能证明它是这一版的生成原件。

最小复现采用真实 `05:v3` 记录的内存副本，只将以下三字段改成真实 `01:v11` 原图；其余字段包括皇城 `source` 和 `sha256` 不动：

```js
record.original = 'design/validation/ink-maps-2026-11-20/revisions-2026-11-28/01-blood-night-v11.png';
record.originalSha256 = '37d5f4a852f201668bee0fb62f30d87bc68b9e4761b0b42c82384c3929c1df00';
record.originalFormat = 'png';
```

两图都是 1254×1254，构建逻辑接受该副本。字面结果：

```json
{
  "accepted": true,
  "chapterId": "05",
  "version": "v3",
  "reviewSource": "design/validation/ink-maps-2026-11-20/revisions-2026-11-29/05-imperial-city-v3.png",
  "generatedOriginalSource": "design/validation/ink-maps-2026-11-20/revisions-2026-11-28/01-blood-night-v11.png"
}
```

影响：错误原件会作为皇城 v3 的“保留的生成原件”链接并进入导出记录的 `original` 字段，造成来源说明串章。审阅 PNG 与意见的 binding 仍是皇城自身，没有观察到意见因此串给首章或自动生产批准。

当前 `01:v3` 为 1024×1024，而 `05:v3` 为 1254×1254；直接交换这两个现有原件会被尺寸检查挡住。使用同尺寸的 `01:v11` 是为了复现缺失的归属约束，不能解读为当前两条真实 v3 记录已经串绑。

**建议修复：** 在验证 original 字节前，校验原件路径与同一 chapterId/slug/version/assetDate 对应；允许合法的 `.jpeg` → `.png` 审阅转换，例如当前首章 v3 的同版 JPEG 原件。旧 v2 可保留明确的兼容路径规则。若未来允许不同位置的原件，应有显式且经校验的同版来源关联，不能仅接受任意 revisions 文件的正确哈希。补一个“同尺寸跨章 original 必须拒收”的小用例即可覆盖该缺口。

## 两章 v3 的 ID、意见与实际来源

| 项目 | `01:v3` | `05:v3` |
| --- | --- | --- |
| sectionId | `blood-night-v3` | `imperial-city-v3` |
| reviewId | `revision-v3` | `revision-05-v3` |
| 表单 ID | `revision-v3-style/layout/notes` 三个独立 ID | `revision-05-v3-style/layout/notes` 三个独立 ID |
| 来源记录 | `evidence/2026-11-28/blood-night-v3-result.json` | `evidence/2026-11-29/imperial-city-v3-result.json` |
| 审阅 PNG | `revisions-2026-11-28/01-blood-night-v3.png` | `revisions-2026-11-29/05-imperial-city-v3.png` |
| 实际 PNG SHA-256 | `a1e8efad6e59022e933d38f0ae6a2db292207521648017f4a05bc9f72dacf47b` | `8a96a7c4afd56bda6bf4b440424c34aaad238f9bb1b91c0ff638c72a54d6572a` |
| 独立意见文件 | `evidence/2026-11-28/visual-review-01-v3-independent.md` | `evidence/2026-11-29/visual-review-05-v3-independent.md` |

表中省略共同目录前缀：证据位于 `tasks/campaign-refactor/`，图片位于 `design/validation/ink-maps-2026-11-20/`。

- [115–118 行附近](C:/Code/no-return/tools/build-campaign-review.mjs:115)为每版单独构造对象；生成记录的 observations 来自本轮循环的 record。独立意见文件名含 chapterId 与版本，并在对应 reviewRoot 下查找；首章 v4/v5/v6 共享报告的特殊规则明确限定 `chapterId === '01'`，不覆盖皇城。
- [导出逻辑](C:/Code/no-return/tools/build-campaign-review.mjs:227)按各自 `r.reviewId` 读取三个表单值，binding 同时携带 chapterId/version/source/sourceSha256/sourceRecordSha256，没有仅以 `v3` 作唯一键。
- 当前内存生成内容有 12 个修订候选；实际 HTML `id` 检查重复数为 **0**。独立阅读两份 v3 审阅开头及绑定资料，内容分别对应血夜与皇城，没有发现实际文件拿错章。
- 新增布局存储与读取也用 `${chapterId}:${version}`，见 [104 行](C:/Code/no-return/tools/build-campaign-review.mjs:104)和 [164 行](C:/Code/no-return/tools/build-campaign-review.mjs:164)，叠图容器使用 `layout-${chapterId}-${version}`；未见只用版本号取布局的路径。

内存中执行实际导出脚本，使用合成 DOM 值区分两个版本，得到：

```json
{
  "exportOne": {"style":"approved","layout":"changes-requested","notes":"ONLY_01_V3"},
  "exportFive": {"style":"changes-requested","layout":"approved","notes":"ONLY_05_V3"},
  "approvalFalse": true
}
```

这两个 `approved` 是测试输入，不是任何真实审阅。逐项断言两条 binding 的图像 SHA 各自正确、两条 productionApproved 仍为 false。没有浏览器、下载文件或实际提交。

另将皇城记录的审阅 `source`/`sha256` 在内存中指向首章 v11，按预期拒收，字面错误为：

```text
Revision source/version mismatch: tasks/campaign-refactor/evidence/2026-11-29/imperial-city-v3-result.json
```

## r2 选择与旧来源保留

[86–111 行](C:/Code/no-return/tools/build-campaign-review.mjs:86)使用 slug+version 查找布局。只要 r2 的 JSON 或 Markdown 任一存在，就选 r2 后缀；若另一半缺失则抛错，不静默退回旧稿。选中 JSON 后核验 source/sha256/chapterId/width/height 以及待审状态，防止把 v11 草案套到另一张图。

当前实际选择和哈希为：

| 对象 | 路径 / 版本 | SHA-256 |
| --- | --- | --- |
| 当前 JSON | `evidence/2026-11-28/blood-night-v11-layout-review-r2.json`；revision 2 | `a42a2bfcfc609476e8c67b7b8c7a44d0bc51ebaa21d1214ee2c5647f124b35b5` |
| 当前说明 | `evidence/2026-11-28/blood-night-v11-layout-review-r2.md` | `58bdd347e7996a6a3120d80ce8b7622dbb0ec8587bf13fb96a9e27b97a81aa3b` |
| supersedes JSON | `evidence/2026-11-28/blood-night-v11-layout-review.json` | `416ffd1414fb072469aa0496132bd7cb94a12005d3ebd7245a303d90965885d0` |
| supersedes Markdown | `evidence/2026-11-28/blood-night-v11-layout-review.md` | `1b8bb0ac1dd58d1af3fafef4e0a5b5751558230e91f39714d271c4bba52e6646` |
| 独立发现报告 | `evidence/2026-11-28/blood-night-v11-layout-independent-review.md` | `b3afe227adf43a14fbb41b5cbb2cf22c979f1f06f556eee837da2befaaf08efa` |

这些路径共同前缀均为 `tasks/campaign-refactor/`。本次独立重算两份旧稿的实际哈希，与 supersedes 一致。r2 仍绑定 v11 原图 SHA `37d5f4a852f201668bee0fb62f30d87bc68b9e4761b0b42c82384c3929c1df00`，没有切换到 v12 或皇城。

新版 `layoutReview` 保留 `revision`、完整 `supersedes` 与 `independentReview`；导出通过展开 revision 对象一并携带。页面 [187 行](C:/Code/no-return/tools/build-campaign-review.mjs:187)有“保留原稿”的旧 JSON 链接和独立发现报告链接，旧 Markdown 路径仍留在 supersedes 和 r2 说明里。**因此当前 r2 选择没有丢弃旧稿出处。** 独立发现报告是原稿问题的记录，不能当作 r2 已获独立关闭确认。

保留边界：构建器本身对 supersedes 采取透传，没有重读旧稿来验证其中记录的哈希；上述旧稿哈希一致是本次独立核对结果。将来旧稿被改动时，现有逻辑不会仅凭 supersedes 自行发现。若需持续保证历史绑定，可在构建阶段检查两份旧稿的存在性与哈希；当前未观察到失配，不列作第二个已发生的串绑问题。

## 方法与限制

检查读取真实输入；在内存中去掉模块 import、显式提供项目 root，并截断最终 `mkdir`/两次 `writeFile` 前的源码，返回 packet/html。因此运行了读取、校验和内容构造逻辑，但没有执行构建器的文件写入部分。导出脚本在 Node `vm` 中使用最小合成 DOM 对象执行，Blob 只留在内存。错误来源记录仅经 readFile 包装在内存替换，未修改磁盘。

首轮 ID 检查正则误把 `data-id` 也计作 `id`，出现 `82 !== 102` 的断言失败；修正为排除属性名前的连字符后，实际 ID 重复数为 0。此失败属于临时检查器，不作为构建器问题。

没有跑全套测试，也没有浏览器布局、点击、下载或 SVG 视觉验证；新增 SVG 仅覆盖键与来源关联。独立 Markdown 目前按文件名/目录绑定并保留内容哈希，构建器没有解析报告正文来验证其语义；本次实际阅读的两个 v3 报告与章名相符，但不能把这一点推广为任意未来报告都会被自动核验。原十图、旧首章高清/运行证据的限制声明仍保留，未看到修订候选继承生产通过状态。
