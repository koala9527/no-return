---
name: art-bible-deferred
description: Art bible not yet authored — palette hexes and ink-form encodings set in GDDs are provisional and must be ratified later
metadata:
  type: project
---

The art bible has not been authored yet; it is deferred until after the MVP GDD pass. Concrete visual values (palette hex codes, ink-form encodings, corner-bleed/钤印 conventions, icon language, CJK brush font choice) are being set provisionally inside GDD Visual/Audio Requirements sections.

**Why:** The team is finishing the MVP system GDDs first (HUD was the last, 10/10); the art bible comes after. So visual specs must ship before there is an authoritative palette.

**How to apply:** When authoring or reviewing visuals, treat GDD palette/ink values as PROVISIONAL, not canon. Explicitly flag them for art-bible ratification and keep a running list of what must be ratified (palette hexes, 飞白's dual meaning speed-vs-wear, red-must-equal-across-elements, grayscale/colorblind sign-off of the alpha+form ladder). When the art bible is authored, reconcile these and update/retire this memory.

See [[visual-source-of-truth]] for where the provisional values currently live.
