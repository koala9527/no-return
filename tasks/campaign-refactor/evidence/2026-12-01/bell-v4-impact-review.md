# Bell v4 impact 独立审查

复核日期：2026-12-01。结论：**所声明的球—整钟壳路径支持“8400ms单次几何相切、随后退离”；可有条件接入诊断预览，尚不能视为整机构/物理击钟通过。** 没有发现本次送钟路径的槌球穿壳；发现三处需由消费者明确处理的接口/证据漂移。

冻结v4 SHA-256：59fd750d6755a003ec065af573dfd643120b228f579fcaa9c7768d6feb6cde2c，与指定值一致。全程只读，旧四RED证据哈希保持dc9cfbbb8dd38e3530c9059fd1352300c459da0b8c69b81e99b099806e14c733。

## 独立整壳与全段检查

固定theta32、pivotZ428给出球心x=964.142028976039image、z=309.273266538100world，与钟轴X相同。球心到钟轴的水平径向距离从69.638277511962退进至52.000000000000world再返回；D=17.638277511962，球半径20，钟下段外半径32。

把钟的轴对称实体化为(r,z)截面多边形，计算球心至其边/面的精确距离，包括内壁、外壁、有限上下端面；未用钟壳AABB重叠冒充实体碰撞，也未用离散抽样冒充连续检查。所有钟壳材料半径≤32、路径半径≥52，固定球心Z下对每个材料点的距离随径向距离增加；因此三段钟壳的连续最小距离都在接触时刻取得。

| 钟壳段 | 最小球面净距world | 最近截面点(r,z) |
| --- | ---: | --- |
| lowerBand | 0.000000000 | 32.000000000, 309.273266538 |
| shoulder | 1.100922801 | 32.000000000, 316.000000000 |
| crown | 20.440219432 | 20.000000000, 334.000000000 |

lower band仅相切；shoulder虽进入球的Z投影范围，最近点仍为下端外沿且有正净距；crown也有正净距。其余pre/core/post区间用逐关键帧确认的Y或Z分离平面给出全区间下界；smoothstep单调性保证区间内范围。pre≥17.638world；core0..8200大于76world；core8200..13300及post0..3600保守≥62world；其余post固定Y区间≥17.638world。详细区间与数值见JSON。

## 整机构平移的适用范围

读取当前held sampler并在6个有辨别力的时间点检查108个moving组件及两个把手：bounds、center、lines均按同一-d/S移动；theta/Z不变，静态frame/tracks、钟/yoke/cradle和支撑板没有随动。该检查是接口核对，不是整场连续碰撞验收。

在7600..9400的固定姿态平移区间，除槌球外全部moving组件与把手均可用Y分离平面证明与整钟壳分离；最小保守净距为10.000000000world（permanent-handle-0）。内部相对几何在刚体平移下不变，这不证明原内部几何本来无撞。

旧局部失败见证的针对性复核：brace对跟随NPC的Y净距4.457416268；guide对收浅cradle的Y净距1.919617225；rope对北钟yoke横梁的Y净距46.500000000world。这些只说明原见证在当前held/send局部被正分离，不撤销旧RED，不代替其他阶段的机构、手臂、slot和人物体积审查。

## 接口漂移与接入建议

- **P2 legacy-interface-drops-impact**：integration.sourceCoreAPI names only sampleBellMotion/sampleBellAssembly; post keyframes retain smoothstep/dwell. Reading those fields alone ignores impactOverride. 建议：Use sampleBellHeldGeometry for overridden pose OR apply the same law to every moving component/handle. Call contactEvent with POST-local times minus7600 once on the authoritative global clock; do not use raw old samplers for the impact interval.
- **P2 frozen-description-conflict**：coordinates.interpolation says smoothstep for every scalar; post.stillUnproved says post-touch has zero normal velocity; bell.strikeFace.intendedTimePostMs=[8400,8600] and post contact-dwell key remain; impactOverride instead requires instantaneous contact at8400, return ending9200, hold9200..9400 建议：Keep frozen file unchanged; consumer manifest must explicitly record override precedence and superseded descriptions. Do not present dwell or zero-speed contact as current execution semantics.
- **P2 clock-event-and-bindings-external**：v4 sourceBindings omit impact-law and held-geometry hashes; held sampler exposes pose/impact metadata but intentionally emits no contact crossing event. 建议：Bind both actual module hashes in the new consumer evidence; dispatch contactEvent separately with exactly-once interval ownership. Changing the module must invalidate prior review hashes.
- **limit assembly-and-body-driven-not-physical-rebound**：The same instantaneous speed change is assigned to rack/carriage/guide/rope/head/handles and the following NPC root. Constant theta implies no angular response; static frame and bell stay fixed. 建议：Allow only labelled prescribed geometric preview. Do not infer whole-rig momentum response, rope tension, NPC balance, hand load, bell vibration or sound. Keep low-board support/gait, route/rig stitching and full assembly collisions pending.

推荐保持原v4字节冻结，用新预览manifest记录overlay优先级、实际impact/held模块哈希及事件接线。送钟阶段使用held几何输出，或者显式将同一偏移应用到每个moving组件；固定钟/架/支撑不动。contactEvent接收(postFromMs−7600, postToMs−7600)，而非全局时间或原关键帧时间；8400后无200ms接触停留，9200..9400停在返回位。

## 未证项

沿北向位移的碰前+30、碰后−7.5world/s是运动学指定；对钟南侧+Y法线则分别为−30、+7.5。不是质量/冲量/能量或钟声求解。整套moving机构及跟随NPC同时改变速度，属于驱动路径假设；尚无角动量响应、绳张力、支架承载、手部受力、NPC平衡、低板支撑转换或真实骨骼接续证明。pre/core/post全机构与外部slot/人体/扶柱路线的连续净空仍由独立几何审核完成，不能继承本报告的球—壳结论。

不重复运行impact单测；仅运行本次独立数学审查脚本。结果/哈希见[JSON](./bell-v4-impact-review.json)，脚本见[mjs](./bell-v4-impact-review.mjs)，原始stdout/stderr/退出码与命令另存同前缀证据。人类审核pending。
