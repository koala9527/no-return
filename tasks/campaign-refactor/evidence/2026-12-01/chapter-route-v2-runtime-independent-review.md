# Chapter route v2：runtime03 独立审查

2026-12-01。结论：**未发现阻断当前冻结路线的实质运行缺陷；旧v1三项P3在v2已有对应修复与证据。保留1项非阻断P3：历史事件提示冒充当前状态。** runtime03的29/29、1244次观测可支持该候选指定路线与已测试交互，不等于M01生产、人类或美术验收。

本轮只读 module/build/verify、所依赖的surface/interior/resolver与CDP启动代码、runtime03记录和既有独立报告；实际用view_image查看half、开门、窄屏三张PNG。另以CLI内存脚本核对哈希、转译代码、按键序列及观测几何，均exit0。没有启动浏览器、桌面/CUA，没有重跑路线或Dewey负责的空值测试；唯一写入是本报告。主代理build/verify及所有旧证据未改。

## 唯一新增发现：P3历史事件常驻

`tools/build-chapter-route-v2-study.mjs:63`将note置为“已回到南阶起点”，`:80`一直把note放在状态首行；后续行走不会更新或注明它是历史事件，只有再次reset/gate才改写。

实际 `chapter-route-v2-runtime-03/06-04-bell-5-half.png` 中，玩家脚点为`949.11,584.78 / half`、高度240、已走12758.9world、已到8/11，首行仍写“已回到南阶起点”。这会使审阅者误读位置或怀疑发生重置；运行位置本身没有回起点。`10-06-open-side-gate.png`同样在人物退到`823.93,468.14`后保留上次关门拒绝消息，且直接显示内部英文异常`Extra obstacle overlaps current full foot`。

建议后续把该行明确标为“上次操作：…”，或在移动后清除/限时显示，并将拒绝原因映射为“人物仍在门内，无法关闭”。这是同一提示语义问题，不要求为此重开冻结路线或增加生产门槛。

## 旧v1三项P3的关闭范围

| 原问题 | v2审查结果 |
| --- | --- |
| 门layerId/initialState未消费，landmark层引用未校验 | `chapter-route-v2-study.mjs:18–29`仅在undefined时默认，并校验引用层及open/closed；reset按声明初态在指定层添加障碍，交互及访问均检查当前层。Dewey已保存null RED→9/9 GREEN，本轮核对其冻结哈希与runtime03绑定的是同一GREEN模块，不重复其测试。runtime03实际仍是ground/closed方案，不冒称覆盖所有声明组合。 |
| 未绑定浏览器辅助模块、缺逐条原始输入 | runtime03的sources已绑定`browser-cdp.mjs`和`headless-runtime.mjs`；保存派发输入与1726条接收事件。逐条核对1708条键盘code/down-up顺序完全一致，序号无缺口、dropped=0、isTrusted全部true。 |
| half仍画ground实验门及landmark | builder `:74–75`对主画布和小地图共同按当前层过滤。verifier `:108–110`检查half时门ID为空、标记仅bell-half；实际half截图只有对应半层标记，没有原来的ground红门块。侧边11项清单是累计访问表，保留跨层项目不等于把它们画作同层障碍。 |

## 原生输入与交互证据

- **来源一致。** runtime03的6份sources及27条sourceBindings全部匹配当前文件；packet中的plan深比较等于冻结v1，HTML内嵌data等于packet。HTML六段模块代码与当前源码按相同TypeScript选项转译的结果逐段匹配，没有另一套放宽碰撞的页面代码。旧v1及Dewey冻结清单也全部匹配。
- **实际执行。** `node tools/verify-chapter-route-v2-study.mjs --out tasks/campaign-refactor/evidence/2026-12-01/chapter-route-v2-runtime-03`，Node v24.21.0，11:55:19.202Z至11:59:02.220Z，exit0。execution的前后脚本、stdout/stderr哈希均吻合。独立Chrome headless临时profile、exit0、profileRemoved=true；该profile已不存在，browserDiagnostics为空。历史runtime01 FAIL与runtime02 PASS仍保留。
- **输入确实经过浏览器。** verifier的evaluate只读取快照、元素矩形、宽度及输入日志；移动来自CDP `Input.dispatchKeyEvent`，触屏来自`Input.dispatchTouchEvent`，按钮来自原生鼠标事件。未见注入position/time/layer、直接调用session.move或DOM伪造键事件。主行程的1708条键盘记录包括方向键、W/D斜向、F/P/R；不能泛化为每种WASD组合都已测。
- **触屏有状态链。** 390×844下启用Chrome触摸模拟。单指上移后根y从1224到1217.876953，pointerCount归零；双指时为2，释放右指后仅ArrowUp保留，x固定627.650363而y继续减小；随后pointercancel与lostpointercapture清零，等待后位置不变。9条touch pointer事件均trusted，完整脚框与预算仍合法。窄屏截图中四个方向按钮在视口内，但该截图摄于触屏动作前；动作通过日志/快照证明，不声称存在触屏动作截图。
- **关门保护有实际反例。** 闭门向左行走停于x814.628689，其完整脚框左缘810.138455仍在门东缘810外。开门后走到`813.268012,468.143880`，完整脚框左缘808.777778已与门区重叠；按F产生gate-close-rejected，门仍开且位置不变。之后退开可正常关闭再开。runtime快照证明位置/门态，原子更新代码和Dewey测试补充其余状态不变；不把页面中途继续走时钟当成“时钟也没变”的运行证据。
- **暂停/失焦。** P冻结位置与时钟，暂停按钮恢复；原生点击画布外产生一次trusted blur，清键并暂停，恢复后未继续粘键。visibilitychange隐藏标签分支在源码中存在，但runtime03没有该事件，故不列为已实测。没有为此追加本轮强制检查。

`isTrusted`在这里表示Chrome原生输入通路接受的自动化事件，不代表真实人类参与。此次是桌面Chrome的窄视口和触摸模拟，不是实体手机兼容验收；首次玩家仍0/5，不能以此抵充C03。

## 独立几何复核与UI声明边界

不依赖记录的`legal=true`，本轮从1244个观测位置构造完整44world脚框（半宽4.490234375图像像素），逐块减去所在层floor并集，再检查独立障碍及闭门矩形。**1244/1244支持完整且无正面积碰撞**；按原ground/half高度与stair线性坡面重算高度，无差异。相邻观测的三维直线位移不超过200world/s×时间差，也不超过累计行走距离增量。四次crossing顺序为ground→stair→half→stair→ground；11项访问事件均在各声明半径内。主行程内没有R/reset，起终连续。

这仍是保存观测的独立核查，最大观测间隔约800ms，不能单凭它宣称每帧或全自由探索空间已证。结合匹配的实际resolver/surface代码、冻结路线证据，支持当前路线结论即可；不追加未授权动力学或全场景门槛。

实际看图确认页面显著写明M01候选、用户/美术待审、不发Boss战果或剧情钥匙。half标签“非机关通过”、当前支持为候选及首次玩家0/5与实现相符。门旁仍是未画成实体的新设计叠层，中央南阶可绕入的原限制保留；关门阻挡通过不等于正文钥门剧情门控成立。窄屏状态栏在首屏下部，地图全图角色很小，只支持无横向溢出与按钮可达，不增加“手机可读性全面通过”的声明。

## 本轮来源冻结

| 文件 | SHA256 |
| --- | --- |
| tools/lib/chapter-route-v2-study.mjs | cdeb3db50dc17018c8d80325a4ab17978c7cff892711e49d8d1b61e33c730381 |
| tools/build-chapter-route-v2-study.mjs | 2c64a769b24eed7c5b7e0a8e549a25dc3ca41338b9f85afdf8d2edbc84f9880b |
| tools/verify-chapter-route-v2-study.mjs | 0a37bec91d7ab9eb67a40048713b448d19837a12e386728e3846d91e9b029eb5 |
| review-2026-11-28/chapter-route-v2-study.html | 4b38ddca6071c20ada3d3d35a17533f00dbd4ee10b3c60760b46e6d3e3cfda33 |
| review-2026-11-28/chapter-route-v2-study.json | a7e1d8c96598b9676a0618b1e107c4bbbf9986e2ec98f231bc574e1e52d23c16 |
| chapter-route-v2-runtime-03/verification.json | 1ac65c8dacbe6bd1aebce705c6dc5ec7572122624b0c410cfcedf34f24d28162 |

实际所看half／开门／窄屏PNG的SHA依次为`160b678756255076795870cb1430e0acd8533c3d8f3e9b95cbdea4a89370ad9f`、`e5480794e9c24710242004a265e52344a8606d8323908d14b97f60352861284b`、`1ac143ae8b0066d9b59ed86e6a3ac977a62282aa0097b81244862fd3064770a4`。

最终记账：**候选指定路线技术证据可用；旧三项P3已闭合，1项状态文案P3留待UI整理。无本轮运行阻塞，无新增开产条件；M01、人类/美术批准继续pending。**
