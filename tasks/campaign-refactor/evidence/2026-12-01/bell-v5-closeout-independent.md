复核日期：2026-12-01。结论：**本次只读收尾核对通过：旧89项绑定中，83项冻结文件的SHA256和字节数均保持一致，变化恰好为已声明的6项；未发现额外缺失、漂移或当前关键结果之间的实质矛盾。** 这只确认保存证据的一致性，不是新增运行验收或完成M01。人类／美术仍 pending，M01–M04仍未验收，真实首次玩家 **0/5**。

本次仅用CLI读取文件、计算SHA256、核对JSON与日志；不运行测试套件、浏览器或新final脚本，不操作桌面/CUA，不修改旧文件、游戏源码或方案。唯一新增文件为本报告。

**旧89项绑定与允许变化**

基准为 `goal-progress-bell-v4.json`，SHA256 `725166d47c4d6f500d6ef336625e5754672ad61a28222ad9dbbc0694490cc747`。实际读到89条、89个独立路径，逐项检查文件存在性、原始字节长度及SHA256；83项完全匹配，没有冻结项丢失或变化。

| 允许更新的路径 | 本次观察 |
| --- | --- |
| tasks/campaign-refactor/active-execution.md | 已更新，属于声明范围 |
| tasks/campaign-refactor/plan.md | 已更新，属于声明范围 |
| tasks/campaign-refactor/todo.md | 已更新，属于声明范围 |
| tasks/campaign-refactor/execution-2026-12-01.md | 已更新，属于声明范围；含本轮收尾链接追加 |
| tools/build-campaign-review.mjs | 已更新，属于声明范围 |
| tasks/campaign-refactor/review-2026-11-28/index.html | 已更新，属于声明范围 |

按主代理追加说明，本报告不冻结这些可更新文档的新哈希。`bell-slot-v5.md` 的收尾链接追加属于本轮主代理声明更新；该文件本来不在旧89项绑定内，不影响83项保留比较。这里验证的是指定清单，不声称工作区所有文件只有6处变化，也不把此前已存在的源码改动抹去。

**当前关键结果与绑定**

| 证据 | 独立文件核对结果 | 有效边界 |
| --- | --- | --- |
| bell-slot-v5-runtime-02/verification.json | status PASS，实际checks数组7项且全部PASS，samples数组499条；execution退出码0，实际stdout记7/499；stderr为空，browserErrors为空，profileRemoved=true | 保存的最终隔离运行记录。本次未重新实玩；不是NPC扶柱／抱槌／敲钟全流程验收 |
| bell-held-exposure-01 | 实际stdout为14 tests、14 pass、0 fail；run退出码0、stderr为空；9项源码／数据哈希和5项证据文件哈希全部匹配 | 原机构＋永久两柄＋10固定props的core保守告警；AABB误报边界不变 |
| bell-support-v5-final-verification.json | checks数组13项全部true；passed13、failed0，final-exit为0，final-stderr为空；12项来源与manifest中12项文件全部匹配；现行提案和audit哈希匹配 | `SLOT_V5_SCOPED_GEOMETRY_CONFIRMED_NPC_BOUNDED_PROPOSAL_PENDING`；脚掌／有限扫掠／腿长上界等候选检查，非负重、膝体积或完整步态通过 |
| bell-grip-contact-v5-run-01.stdout.json | 状态 `GREEN-finite-own-handle-containment-only`，实际certificate数组1024格；两参数族×两侧×256格；退出码0，stderr为空；6项冻结来源、8项证据文件全部匹配 | 原6组同柄问题局部闭合，手腕完整交集最大半径上界4.6441388387<6，近端前臂分离下界0.8557121358；不升级整骨架／负重 |
| bell-character-source-audit.json | 实际sources数组38项；当前38项SHA256全部匹配，未发现来源漂移 | 38是来源数，不是38项角色验收。状态仍 `source-audit-not-character-approval` |

runtime02还独立核对了20条来源绑定（18个独立路径，held geometry和impact law各重复一次且哈希一致），以及HTML、页面JSON、builder、verifier四项产物／脚本绑定：全部与当前文件匹配。execution中的verifier哈希也对应此次记录。初始快照明确 `heldExposureConfigured=true`，说明这份7/499记录已接入新增告警，不能误引用接入前run01的7/285。所有支持和诊断结果仍保留 productionApproved=false。

角色来源结论未被局部几何结果覆盖：实际渲染路径为FighterAvatar；未发现已校准的三维骨架；88来自44×2候选，17/15与24/24是不同候选臂长，`candidateSkeletonNumericallyApproved=false`。二维素材高度不能作为已批准的Z高度。

**历史差异和失败保留**

1. 旧 `bell-v4-return-contact-run-02.json` 原件哈希匹配，仍为9项通过／1项失败、exit2，原4项RED／接口反例和6组未决记录完整保留。新的grip证明只是另存证据限定闭合6组同柄问题，没有改写旧run02或把整份返程审计升级为通过。
2. 旧v3 `03-exact-result.json` 仍为 `EXACT_RED_CONFIRMED_NOT_APPROVED`，保留4个实际实体穿入见证。旧成果与旧失败都在83项冻结文件保留比较中；新的slot站位不倒改旧玩家压低板角、旧floor240返程穿板、17/15→24/24接口或固定NPC穿撑的历史记录。
3. support初版 `bell-support-v5-result.json` 原样保留，状态含 `WITH_RED`。它当时的11项checks均通过，另有错误凸包结论；不能表述成“某项单测失败后变绿”。独立报告和manifest已明确撤回“足掌越界2.819139world”的错误判断：修正为8个足掌角点的凸包，余量0.7860134514world。错误记录保留不代表错误判断继续有效。
4. **文件版本区别必须保留：** `bell-support-v5-final-result.json` 仍记录较早提案哈希 `4ce4009000c32d1fcbce97b8cee1e565068d700e576117e787c3c02c073c401a`；当前提案哈希为 `683f99f3d9d3038809988450071d750719a6286c8ffdeab81bf6c359006caec2`，对应的是提案validation指定的 **`bell-support-v5-final-verification.json`**。两份结果经JSON逐字段比较，仅 `recordedAt` 和 `proposalSha256` 不同，检查及几何输出相同；manifest分别保存两份哈希，现行interface也绑定当前提案。这是已保留的前后版本区别，收尾应引用final-verification，不把final-result当作当前提案绑定结果。
5. 旧goal-progress-v4中的“6组未决”和其limitations属于冻结历史快照；当前局部闭合由v5证书补充，不能回写旧快照。support的正文矛盾 `cradle-release-is-not-direct-lap-sweep` 仍 `notResolved=true`，脚掌候选也不提供坐姿、怀抱直接释放或统一角色接续。

**里程碑与收尾范围**

当前实施记录明确第一个未完成项仍是M01；todo的M01、M02、M03、M04主复选项均未勾选。用户／美术pending、production false保持。runtime记录 `firstTimePlayers=0` 与原goal的 `actualFirstPlayers=0`、`requiredFirstPlayers=5` 一致：**7/499、14/14、13/13、1024区间和38来源都不能计作真实首次玩家或里程碑验收。** 本报告不缩小A–G范围，也不启动新设计或源码接入。

主代理告知新 `verify-bell-v5-final.mjs` 与 `run-bell-v5-final-checks.mjs` 将在本报告之后运行。核对时 `goal-progress-bell-v5.json` 尚未生成，现有文档中的链接按已声明的待运行收尾入口理解；本报告没有把它计作已完成证据。其后续运行、退出码及产物由主代理另存，本次不提前宣告成功。

关键不可变证据SHA256：

| 文件 | SHA256 |
| --- | --- |
| bell-slot-v5-runtime-02/verification.json | `b65cf04a6d8b4b079657f75a60a5c52da5ad787911e8c35ceafc155ff886e181` |
| bell-slot-v5-runtime-02.execution.json | `252c5cf4225cf32651bbe294b3b4e3429d0ad2d71c45c6fa409858ec134d081e` |
| bell-held-exposure-01/01-run.json | `0a49523c7b0ce0f7bc406ee3140189ac601678cac4a60231218782df3697f744` |
| bell-support-v5-final-verification.json | `bd13e102015fbd33e27bb163a89b3b483c25d0d040d67b0f3c603dfc08ce77c8` |
| bell-grip-contact-v5-run-01.stdout.json | `52683197b00ad5169829056dd943ef8eea7b6f822f59002b74f72901be39c1fa` |
| bell-character-source-audit.json | `7acde6193a23a3e9b5ae0e008428896d78fedf4cb0943a77ddbc01275cd97b92` |

以上路径均相对本报告所在原资产证据目录。未发现未解释的绑定不一致；上述support历史哈希区别及待生成final审计是明确的引用边界，不应隐藏或混记。
