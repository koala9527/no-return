**截图复核：需修正两处显示问题。** 2026-11-29，实际通过view_image查看本目录02-column-shadow-full-box.png和05-narrow-column-shadow.png。原verification.json的8组自动检查PASS保持原样；本记录补充人工可视检查发现，不改写此前结果。

- 柱影将独立采样四边形逐一描边，导致内部蓝线呈密集扇纹；影区应合并填色，只描外轮廓。
- 刀域层位于柱/墙/门框之上，蓝影覆盖了实体柱面，容易误读为柱被删除或可走地面。修正为实体结构始终画在刀域上方；影区仍仅是径向遮蔽，不新增地面。

失败前构建器、验证器、HTML与哈希保存在本目录pre-visual-fix-*及visual-fix-snapshots.json。将在新gate-clearance-page-03目录重测，不覆盖本目录证据。审批仍pending，productionApproved false。
