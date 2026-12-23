# Bell impact law 独立模块简报 001

2026-12-01：**5/5 GREEN，0失败、0跳过，退出码0。** 仅新增指定模块、测试及bell-impact-*证据。未改旧core/session/interior/surface-walk，未做scene或音频。

接口：

```js
const law = compileImpactLaw({ distanceWorld, approachMs: 800, returnMs: 800,
  incomingSpeedWorldPerSecond: 30, restitution: 0.25 });
const pose = sampleImpactLaw(law, timeMs);
const event = contactEvent(law, previousMs, timeMs);
const bounds = law.bounds;
```

采样返回displacementWorld、velocityWorldPerSecond、phase（approach/return/complete）。时间夹取到0..总时长；恰在接触时刻采用右侧回退速度。事件按(fromMs,toMs]检测，不维护隐藏时钟；相邻不重叠区间只触发一次。逆序时间拒绝。law为本模块编译的不可变对象；跨JSON传递参数后重新compile，不能直接把解析后的law传入sample。

前进严格采用D(3u²−2u³)+vT(u³−u²)，接触前极限速度为正v。回退采用D(1−3w²+2w³)−evR(w³−2w²+w)，从D、速度−ev开始，结束于0、速度0。T/R以秒计算，API时间仍用ms。

对a=vT/D、b=evR/D，两段导数分别可分解成u[(6−2a)(1−u)+au]及−(1−w)[b(1−w)+(6−2b)w]。a,b∈[0,3]保证单调及0≤位移≤D；超出即拒绝，不靠位置截断掩盖非法过冲。实现只作浮点末位保护。最大速度解析检查二次导数曲线的端点及内部驻点。

例D=17.638：800ms接触，碰前+30、碰后−7.5world/s，1600ms回起点停住。前进最大速度30.892285828，回退最大速度31.324341269world/s；回退中途可以快于瞬时碰后速度。此17.638只是测试输入，实际D保留调用者精度。

五项测试用独立Hermite基函数中点、已知解析三次多项式/导数平方恒等式、边界u³及不对称时长例验证。覆盖接触位置连续/速度跳变、时间夹取、内部极值、单调边界/非法过冲、事件区间、非法及不可表示数值。测试不以逐帧采样来替代连续时间证明。

这是预设的单轴运动学碰撞法则。非零入射速度与事件不构成物理击钟/响声证明；没有质量、能量、scene、音频或NPC跟随验收，用户审核pending。

```text
"C:\Program Files\nodejs\node.exe" --test --test-reporter=tap tests/tools/bell-impact-law.test.mjs
```

- [实际命令、前后源码/测试SHA-256与退出码](./bell-impact-run-001.execution.json)
- [stdout](./bell-impact-run-001.stdout.txt) · [stderr（空）](./bell-impact-run-001.stderr.txt) · [退出码](./bell-impact-run-001.exit.txt)
- [机器可读简报](./bell-impact-brief-001.json)
- 当次source/test快照随run保存；所有证据独占创建，未覆盖。

tools/lib/bell-impact-law.mjs: 544659edebaf379ab82a34250ed5497ede8bcd1b672dfe56189bf398b79beaa9
tests/tools/bell-impact-law.test.mjs: 6dcc3c4834dd4e23c55ff800052c03d6af447218163ae4fadf957a80be808ae4
