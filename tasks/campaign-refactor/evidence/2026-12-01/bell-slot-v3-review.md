**钟楼slot v3独立审查与单测 — 2026-12-01**

**结论为RED：当前中位几何的连续刚性路径检查通过，但状态机可以在外部时间未推进、缺少clearance证明或横木失去中位时继续并提交留鞘。** 本次新增28项单测，18 PASS、10 FAIL，Node v24.21.0，退出1；失败断言未skip、未todo、未反转成预期通过。下面严格区分当前JSON的几何结果、恶意/无效输入反例及尚未实现的物理/人物内容。

只写[独立单测](C:/Code/no-return/tests/tools/bell-slot-study.test.mjs)、本报告及新编号[bell-slot-unit-01](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/run.json)证据。未修改core、v3 JSON、旧plan、图片、其他测试或工具；未运行浏览器、build脚本或全套测试，未提交或委派。

**优先修复的具体RED**

| 编号/优先级 | 定位与最小复现 | 实际结果及建议 |
| --- | --- | --- |
| R1 / P1 外clock与插入时间脱钩 | [advance:104](C:/Code/no-return/tools/lib/bell-slot-study.mjs:104) 只检查 `clockMs>=lastExternalClock`，但第110行无条件累加delta。合法begin于9300后，连续4次 `advance(250,{clockMs:9300,assemblyClear:true})`。 | 实际 `mode:latched,elapsedMs:900,held:false,lockEvents:1`；外clock完全没走。另一测试clock仅增加1ms，插入却增加250ms。建议统一外部模拟时钟，拒绝/限制delta超过外clock差；冻结clock不得完成750+150ms动作。若设计另有时钟域，必须给出显式契约与对应连续clearance，不能只凭当前单调检查宣称共用时钟。 |
| R2 / P1 缺失或非布尔clearance默认授权 | [begin:98](C:/Code/no-return/tools/lib/bell-slot-study.mjs:98) / [advance:104](C:/Code/no-return/tools/lib/bell-slot-study.mjs:104)：begin用truthiness，advance默认 `assemblyClear=true`。合法begin后，clock正常前进、后续advance均不传assemblyClear。 | 实际仍可latched；`assemblyClear:'false'`也允许begin/advance，`neutralBeam:'false'`允许begin。建议只接受显式布尔true；缺失/无效值拒绝或保守回退，不能用字符串/默认值生成许可。真实布尔false的begin与clearance-loss回退已有通过测试，需保留。 |
| R3 / P1 非neutral变化未约束持鞘插入，插入中仍允许踩板 | [press:118](C:/Code/no-return/tools/lib/bell-slot-study.mjs:118) 只在latched拒绝，其余模式准许maxStroke4；advance不读取neutralBeam。推进至750ms（已到止挡、尚未150ms停留释放）后 `press(4)`。也复现begin后传 `neutralBeam:false`继续advance。 | press返回 `allowedStrokeWorld:4,retriggerAllowed:true`；非neutral信息被忽略，仍能latched。当前位置鞘轴Z246、半径1；中位孔轴Z246，径向净余量0.4。板下沉4时孔轴将到242，现有轴体不再容于孔。建议持鞘入孔/退出尚未脱离时阻止改变孔位，并在advance显式核对中位；失去中位须拒绝/采用另验过的退出路径。此处要求的是状态约束，不是声称鞘能承受载荷。 |
| R4 / P2 未支持的孔轴被当作+X几何通过 | [compile:17](C:/Code/no-return/tools/lib/bell-slot-study.mjs:17)、[24行](C:/Code/no-return/tools/lib/bell-slot-study.mjs:24)：只验证sheath.axis，未验证bore.axis。克隆JSON仅改 `bore.axis='+y'`。 | compile接受，完整sweep仍 `conflict:false`。建议明确拒绝非+x孔轴，而非保留数据声明却按+x减孔。当前原JSON是+x，因此不把此输入校验漏洞说成原路径已经穿板。 |
| R5 / P2 固定颊板接受负尺寸 | [compile:22](C:/Code/no-return/tools/lib/bell-slot-study.mjs:22) 只要求outerBounds四个有限数，不要求宽高正。仅改 `receiver.outerBounds[2]=-1.2`。 | compile未抛错，拒绝测试失败。之后rectBox可产生倒置实体，破坏实体减孔前提。建议同beam一样要求宽高>0；这是已复现的无效模型接受，不宣称本次证明原JSON或该负宽输入发生了某一真实漏碰。 |

所有状态机反例的原始输出在 [probes.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/probes.json)。对应10个失败断言及堆栈在 [stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/stdout.txt)，失败项为测试12、13、16、17、23–28。先通过独立CLI复现再写断言，未只根据注释推断问题。

**已通过的几何与状态边界，及其准确含义**

1. 原低板XY `[966,583,14,10]`保留；中位顶248、底244，maxStroke4后底240，恰接deck顶240，不进入deck。完整玩家44/阿阙40保留。独立用当前motion+assembly在9300构造停泊组件、全部static及两个人物体，再运行slot完整路径，无冲突。人物包络使用新248支撑，最高336；不是照抄JSON的validation布尔值。support slabs仍不在该external hazard集合内，deck由slot自身地面高度约束表示。
2. 44world为两个圆头中心间的刚性轴长，半径1，实体总长46。独立检查各阶段及中间时刻长度恒定；最终物理端点X `968.2041015625`等于止挡，Y590.5、Z246不变。肩点到握点的reachOnly只是假设量尺；本次没有骨骼、手掌/肘、蹲姿或真实武器验收。
3. [sweep:64](C:/Code/no-return/tools/lib/bell-slot-study.mjs:64)按所有key切段，同一smoothstep因子使每个平移分量在段内单调；固定+x刚性体的端点AABB并集因此覆盖整段。圆孔径向检查使用Y/Z各自最坏偏移合成上界，外接盒可能误报，当前条件下未发现其漏掉实体穿透。构造z253、x960的障碍，200/450ms两个端点均清，连续降鞘仍检出；另测首尾都清但中间key转折经过障碍，也检出。
4. 减孔只适用于moving-beam/fixed-cheek与工具相交的X区间，并要求整截面进入半径1.4孔。将工具同时偏Y/Z各0.3world时，虽分别小于0.4余量，合成偏移仍超限，两实体均检出。径向余量内外各1e-6world的边界测试符合预期。中间key越过盲端0.2图像px而最终返回时仍报板材冲突；孔内额外foreign pin不会被孔豁免；鞘圆头进入deck也被检出。**未发现当前正确输入下将整板禁碰的行为。**
5. 检查器的外部AABB重叠使用严格不等式，deck接受相切，止挡为有意接触；因此这里的 `conflict:false` 是该几何假设下无检测到的穿透，不是所有实体都具有正余量，也不是assembly闭接触语义。X孔端容差1e-9px和最终止挡对齐容差1e-7px仅为数值容差，本轮未将几纳米级偏移升级为新艺术/生产门槛。0.4world径向余量不是制造或载荷批准。
6. notready、真实false clearance、outside anchor/floor、真实false neutral的begin均拒绝，之后有效retry可开始；9300及anchorTolerance边界接受。cancel在500ms后反向250ms回到先前250ms的同一pose，保持held，到0才回carried，可重试。逆路径在**同一固定几何**中覆盖正向相同位置；若危险组件/孔位改变，原路径通过不自动证明撤退安全，clearance布尔值不能替代动态退出扫掠。
7. 止挡750ms后仍持鞘，899ms尚未提交，900ms才 `latched/held:false/lockEvents:1`；重复begin、cancel和后续advance未二次提交，锁后press0/2/4均拒绝重触发。snapshot修改不回写实时pose，reset恢复held/count0；负值、>250、非有限delta和倒退clock已拒绝且不改状态。**这些通过项不抵消R1–R3。**

状态机未调用 `inspectBellSlotSweep`，当前只是为已检查的固定路径提供prescribed catch顺序；调用方仍必须绑定该几何与持续clearance。它没有卡扣/环槽的有限实体、弹性回位/承载模型，没有手臂/手掌解，也尚未把留鞘实体接入游戏碰撞和返程路线。`beamStrokeWorld:0`是声明值，press返回允许值并不模拟真实下沉。不得由latched或press拒绝推出强度、可靠性、动画、NPC、M01/M04/B或人类审批通过。

**证据与来源绑定**

本次真实运行：`node --test --test-reporter=tap tests/tools/bell-slot-study.test.mjs`。开始/结束UTC时间、Node版本、命令、exitCode和运行前后hash见 [run.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/run.json)；[exit.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/exit.txt)为1，[stderr.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/stderr.txt)保留原始内容。以后重跑须用新编号，不能覆盖本轮失败。

当前v3的5/5 sourceBindings及v14图hash与磁盘一致；[source-check.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-01/source-check.json)保存核对与独立算术。JSON的旧v2入deck失败和斜向reach非插孔结论保留。原 [bell-slot-v3-build-01.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-v3-build-01.json) 的 `ERR_MODULE_NOT_FOUND C:\Code\tools\lib\bell-slot-study.mjs`、exit1及文件hash均保留；本次通过仓库根独立导入做单测，没有运行或修正该buildimport路径，不能将单测替换成builder已修复的证据。

| 本次文件 | SHA-256 |
| --- | --- |
| `tools/lib/bell-slot-study.mjs` | `ac43e481ee6a314e9b25dd43b674b350f64157ec421fec7e36cd48e00bcd3c8d` |
| `bell-slot-v3.json` | `bd956417ca316fa5b4441770f76f03a8871bd175e06365c0d7faa8c91867cebc` |
| `tests/tools/bell-slot-study.test.mjs` | `4de52daac1c257f70fcb7fb246efa736a13d0ba26c49fc1871465d121a4f9816` |

以上三者运行前后hash相同。本报告不改变候选审批，不修改旧计划，不关闭已保留失败；应先修R1–R3再用新编号保留复测结果。

**2026-12-01追加：修订core复测30/30 PASS，退出0。**

原28项测试正文及断言未改、未skip、未todo；原10项RED在本次修订core上全部通过。仅在测试文件末新增以下两个最小案例，均实际执行通过：

- `clockMs=60000`、`mechanismTimeMs=9299`，即使clearance/neutral均为true，仍返回carried、`entire-assembly-not-clear`，elapsed0、heldtrue、lockEvents0。准备门槛依据clip时间，不能由较大的global时间绕过。
- begin时 `clockMs=60000`、`mechanismTimeMs=13300`；之后只推进global时间，按250/250/250/150ms共900ms完成，返回latched、heldfalse、lockEvents1。clip不需要继续推进。这是slot API的时钟分工测试，未运行新page、浏览器，也未据此声明页面里的机关头或接线已经实测。

读取修订源码确认：begin/advance均强制布尔许可；begin的 `mechanismTimeMs` 默认clockMs，但准备门槛改用mechanismTimeMs；advance使用global clock，拒绝倒退和 `deltaMs>clock增量+1e-7`。非neutral时保持当前pose、转入withdrawing，未恢复neutral不移动；press仅carried允许，其余持鞘/留鞘状态都拒绝下沉/重触发。compile新增+x孔轴及receiver正宽高校验。**R1–R5对应原10个失败断言已在本次版本关闭**；不撤销原版漏洞记录。非neutral持续hold/恢复后的完整新流程本次仅作源码核对，原测试实际覆盖失去中位时不得继续插入；没有把未增加的测试算入30项。

本次命令仍为 `node --test --test-reporter=tap tests/tools/bell-slot-study.test.mjs`，Node v24.21.0。新编号证据全部写入 `bell-slot-unit-02`：

- [stdout.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-02/stdout.txt)：30 tests、30 pass、0 fail、0 skipped、0 todo。
- [run.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-02/run.json)：命令、时间、运行前后SHA、exit0；[exit.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-02/exit.txt)与[stderr.txt](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-02/stderr.txt)保留原输出。
- [source-check.json](C:/Code/no-return/tasks/campaign-refactor/evidence/2026-12-01/bell-slot-unit-02/source-check.json)：原JSON的5项绑定中4项仍匹配；slot core记录的是历史 `ac43e481…`，当前core已修订，因此该项不匹配。按要求不修改JSON、不回填旧hash；本次执行版本由下表及run.json另行绑定，不能把旧JSON的validation称为由新core生成。

| 文件 | 本次SHA-256 |
| --- | --- |
| `tools/lib/bell-slot-study.mjs` | `6c3653da98a60961b39c4213be0f47b11441d5006f7ea0ee21cef1c2af993504` |
| `tests/tools/bell-slot-study.test.mjs` | `a4a336917cb2c754dad2e05652ac2a05df721eac1a8cd0ecff1ceb3a4887307b` |
| `bell-slot-v3.json` | `bd956417ca316fa5b4441770f76f03a8871bd175e06365c0d7faa8c91867cebc`（未变） |

运行前后上述hash相同；`bell-slot-unit-01`六个文件及原buildimport失败文件的hash均确认未变。旧RED报告和hash原样保留，本次只追加新结果。30项通过仅关闭这些回归测试揭示的工具漏洞；prescribed catch、强度/回位、骨骼reach、动态退出安全、生产和人类审批边界仍保持原结论。
