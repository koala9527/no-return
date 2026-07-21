# 《无归》美术圣经 (Art Bible)

> **Status**: Approved
> **Author**: Art Director + User + Claude Code
> **Last Updated**: 2026-07-20
> **Art Director Sign-Off (AD-ART-BIBLE)**: CONCERNS → 已解决并 APPROVED 2026-07-20 — 弹反=纯月白无红（已传播至动画 §VA-3）；毒沼越界绿加 §4/§9-8 交叉引用；补 §8 拖尾≤2帧衰减、§5 高速墨迹夸张上限。
> **Ratifies**: HUD 系统 V9 裁定清单 (7 项) · 动画系统 VA-6 开产前置项
> **Supersedes**: all provisional palette/ink values in GDD Visual/Audio sections
> **Grounded in**: game-concept §十/§十一 · weapon-system §Visual/Audio · hud-system §V0–V11 · player-control §Visual/Audio · animation-system §Visual/Audio
> **Nature**: This is a CONSTRAINT document. Every section narrows the solution space. When a rule here conflicts with a GDD provisional value, THIS document wins.

---

## 1. Visual Identity Statement

### 主准则 (The Master Rule) — resolves any visual ambiguity

> **一切皆宣纸上的墨：默认留白，主体皆黑（浓淡即重量），红只在夺命的一瞬落笔。**
> **当任何视觉抉择两难时——减墨、留白、扣住红。**
>
> *Everything is ink on rice-paper: 留白 (blank paper) by default, all substance is black ink (density = weight), red falls only at the instant of a kill. When any visual decision is in doubt — remove ink, preserve 留白, withhold red.*

This single rule adjudicates the whole game. If two treatments are both defensible, choose the one with less ink, more paper, and less red.

### 支撑原则 (Supporting Principles) — each with a design test + pillar anchor

**P1 — 静止是底色，运动是宣言 (Stillness is the ground; motion is the statement).**
Nothing moves unless movement carries lethal information. Background is frozen; the only fast ink is the person swinging the blade. Hazards that can kill you *move*; inert geometry is still.
- **Design test:** *"Does this motion carry lethal information? If not, it stays still."*
- **Pillar:** 没有锁定 + 环境即武器 — the player reads the enemy and the world by what moves. Motion is a promise of danger.

**P2 — 每一笔都是承诺，活跃帧不可误读 (Every stroke is a commitment; the active frame cannot be misread).**
Startup / Active / Recovery must be legible from the ink alone. The Active "tell" — the single full-strength brush trail — appears *only* on the frame that can kill, and never elsewhere.
- **Design test:** *"Can the player read startup / active / recovery from the ink alone, in pure-black silhouette? If not, redraw until the brush tells the truth about what is lethal right now."*
- **Pillar:** 一刀生一刀死 — a misread is a death; readability is a fairness contract, not decoration.

**P3 — 三处齐声，去色仍活 (Three channels speak as one; the meaning survives grayscale).**
Every game-state signal is encoded in **form + alpha + area + motion** — hue is only a central-fovea confirmation layer, never the sole carrier. Durability speaks in three redundant places (刀身裂纹 · 刀鸣退化 · HUD 笔触) that flip on the same frame.
- **Design test:** *"Does this state survive a grayscale + protan/deutan/tritan pass with zero loss of meaning? If the meaning dies without color, re-encode it in form, alpha, area, or motion."*
- **Pillar:** 武器会损坏 (durability legibility) + accessibility — the borrowed-time countdown must be readable by every player, always.

---

## 2. Mood & Atmosphere

Each game state is a distinct painting. States must be instantly separable by lighting, energy, and the single element carrying the mood.

| 状态 State | 情感目标 Emotional target | 光照 (温度/对比/方向) Lighting | 氛围形容词 Adjectives | 能量 Energy | 承载情绪的单一元素 Mood-carrier |
|---|---|---|---|---|---|
| **探索/逼近** Exploration / Approach | 悬而未落的警觉 — walking into a place where anyone can kill you | 冷·低调·低对比·漫射（无硬主光）; cool grey-blue washes, soft top-ambient | 苍凉 · 空寂 · 悬置 · 阴翳 · 克制 | 低·缓 Low / slow | **留白** — vast blank paper, sparse 浓墨 landmarks (a lone tree, a broken gate); negative space dominates |
| **战斗** Combat | 屏息的高压 — every frame is a life-or-death read | 高对比·背景冻结去饱和·人物是唯一"高光"; flat top-down (drama is in motion, not key-light); warm only at kill | 凌厉 · 紧绷 · 静止的暴烈 · 电光石火 · 危 | 悖论：背景近零，前景爆裂 (背景静止, 人物高速) | **单笔全强度刀光** — the only fast-moving ink, thrown across frozen 留白 |
| **斩杀寂静** Kill-Moment Silence | 敬畏的凝止 — "你不欢呼，你在呼吸" | 绝对定格·去饱和至近黑白·随后单点斩杀红绽放·全片最高对比 | 凝 · 肃 · 决绝 · 空 · 一滴朱 | 零运动·最大重量 (顿帧5f, 音乐硬切静默, 只剩刀鸣) | **斩杀红** — the smallest, purest, longest-lingering drop of 朱 at the blade-entry point, suspended in 留白 |
| **玩家死亡** Player Death | 平静的终局 — 你从不特别 (与敌死对称) | 与任意死亡同曲线：低·冷·渐隐 (对称锁) | 静 · 素 · 归 · 凉 · 无声 | 零·消散 Dissolving | **化飞白墨点归留白** — silhouette scatters into dry-brush dots drifting into blank paper, + low 古琴 single note. **STRUCTURE MUST BE BYTE-IDENTICAL to enemy death** (see §9 prohibition) |
| **菜单/界面** Menus | 静观的仪式感 — a scroll being opened, a painting on a wall | 均匀·画廊式·无戏剧光 | 素净 · 端凝 · 书卷 · 留白 · 沉 | 静·缓（墨刷入 reveals） | **单幅条幅 + 钤印** — vertical scroll composition, calligraphic title, corner seal (echoes the diegetic HUD seal), vast 留白 |

**Death desaturation curve (VA-6 prereq):** all deaths "塌陷再回暖" — desaturate to near-grey, brief hold, then a slow return of color. The curve is *identical* for player and enemy. Implementation (full-screen post vs sprite tint) is delegated to **technical-artist**; this bible locks only the timing, the symmetry, and the "collapse-then-warm" intent.

---

## 3. Shape Language

### 角色剪影哲学 (Character silhouette philosophy) — the no-lock-on fairness contract

Because there is **no lock-on and one hit kills**, silhouette reading is a *functional requirement*, not an aesthetic. The **剪影可读性标准 (silhouette readability standard, VA-6 ⛔ gate):**

> Compressed to a **pure-black fill at the gameplay camera distance (128px frame)**, every combatant sprite must let the player identify, in **< 0.3s**: (a) archetype/faction, (b) weapon class & reach, (c) facing octant, (d) action phase (startup/active/recovery). A sprite that fails any of the four is a **CI asset-gate failure**, not a polish note.

**The Active tell is a binary silhouette signal.** The single full-strength brush trail exists **if and only if** the entity is in its Active frame. Startup and Recovery render **no** full-strength trail. Trail-presence alone (before any color) says "lethal now / not now." (Pigment spec in §4; asset spec in §8.)

### 英雄 vs 配角形状 (Hero vs supporting shapes) — inverted hierarchy

- **无归 (hero) = 减法 (subtraction).** He is the **least-adorned figure on screen** — lean, economical, near-pure 焦墨, a single readable blade, no faction color, no armor, no ornament. This inverts the usual "hero is most detailed." Here the emptiest silhouette reads as *"借来的时间，一无所有"* (borrowed time, nothing to his name).
- **配角/敌人 = 加法 (addition).** Enemies carry *more* mass, ornament, and — when winding up — the 蓄墨红晕 telegraph halo. The rule: **the more ink a figure carries, the less it is the hero.**
- The **武林盟主 (final mirror boss)** is the deliberate exception: a *fuller, adorned* version of the hero's silhouette — "the hero, plus everything he renounced." His shape is the corruption of 无归's.

### 环境几何 (Environment geometry)

- **写意 brush-gesture, never ortho-precise.** 九州 architecture (飞檐/斗拱/回廊/宫墙) is reduced to a few decisive 焦墨 lines + vast 留白 (英雄/影 composition). Asymmetry and gesture over technical accuracy.
- **Silhouette contrast hierarchy:** entities (highest, filled 焦墨/浓墨) > interactive/lethal props (mid) > background scenery (淡墨/留白). The eye is always pulled to the highest-contrast mass — which must be the thing that can kill or be killed.

### UI 形状语法 (UI shape grammar) — echo the world, even sparer

- **UI echoes the world: brushstrokes, not panels.** 「笔墨即 HUD」. **No rectangles** (a rectangle reads as the rejected 血条), **no rounded boxes, no frames, no drop-shadow cards.**
- The **钤印 (corner seal)** is the single UI "shape" — an irregular brush-pressed corner mark bleeding off-edge. It is the project-wide diegetic-UI motif (see §7). Same brush, same ink as the blade; only sparser and screen-fixed.

---

## 4. Color System

### 主色板 (Primary Palette) — RATIFIED (final, supersedes all provisional values)

| # | 名称 Name | Hex | 角色 Role | 世界含义 World-meaning |
|---|---|---|---|---|
| 1 | **宣纸** Paper / 留白 | `#E7DFCC` | The ground; negative space; UI silence; the "color" of 飞白 (paper-through) | 空、呼吸、未着墨；也是万物的归宿（死亡化墨归此）Absence, breath, the unpainted, the place things return to |
| 2 | **焦墨** Burnt ink | `#1B1712` | Primary substance — all entities, edges, active-trail core, HUD healthy stroke body, icons, text. Anchor of the 墨分五色 alpha ladder | 存在、生命、身体、刀 Presence, life, the blade |
| 3 | **淡墨** Light ink (representative mid swatch) | `#6E655A` | Distant forms, mid props, motion ghosts, worn scenery (= 焦墨 at ~α0.5 over paper) | 远、弱、退隐 Distance, recession |
| 4 | **赭石** Ochre | `#9E6B3C` | The only "safe" earth color — aged wood/leather/earth/skin-undertone; **HUD worn wash**; mid-severity | 陈旧、磨损、借来时间的包浆；中度预警 Age, wear, patina; worn-severity |
| 5 | **朱砂** Cinnabar — **THE live-red ration** | `#A6231A` | The ONE rationed red. Kill splatter · shatter drop · block-impact · **HUD critical crack-seep** · **break vignette** · **hazard armed-accent** | 死、血、不可逆 Death, blood, the irreversible |
| 6 | **干朱** Dried blood (spent) | `#5E2A24` | NON-fresh, NON-lethal red — dried blood on 血夜/天岳门 aftermath, old banners, faded seals | 过去的暴力、事后 Past violence, aftermath (never *present* threat) |
| 7 | **月白** Moon-white (spark) | `#E9EDEE` | The hard cool white — 弹反 ring, steel-on-steel spark, hard highlights. An additive *event*, distinct from warm paper | 精准、无耗的完美防御一拍 Precision, no-cost mastery |

> **飞白 is not a pigment.** 飞白 (dry-brush) is *paper showing through* a fast/dry stroke — its "color" is 宣纸 (#E7DFCC), rendered as negative space inside a mark. Do not author a separate 飞白 fill color.
>
> **唯一批准的越界色：毒沼去饱和赭绿。** 全游戏仅此一处偏离黑红——毒需要「不对劲」信号而红专属直接致死，故毒沼用最小偏离的暗赭偏绿（见 §6 / §9-8）。不得扩展到其他用途。

### 墨分五色 — the ink ladder (VA-6 ⛔ 墨阶标准), unified with the HUD α-ladder

The ink ladder is **one pigment (焦墨) at discrete alpha over paper.** This is both authentic 水墨 *and* free (alpha swaps, zero per-frame cost). **The HUD severity α-floors land exactly on three of these steps** — the world's ink ladder and the HUD's alpha ladder are the *same ladder*:

| 墨阶 Ink step | α over paper | Use | HUD tie-in |
|---|---|---|---|
| 焦 Burnt | 1.0 | Sharpest edges, active-trail core, darkest accents | — |
| 浓 Dense | ~0.82 | Entity fills at full presence, heavy weapons | ≈ **HUD critical** (α_c = 0.90, 浓→焦) |
| 中/重 Heavy | ~0.55 | Worn materials, mid props | = **HUD worn** (α_w = 0.55) |
| 淡 Light | ~0.30 | Distant forms, motion ghosts | — |
| 清 Pale | ~0.15 | Faintest wash | = **HUD healthy** (α_h = 0.15) |

### 语义用色 (Semantic usage)

- **黑/墨 (ink)** = presence, life, all entities. **浓淡 = 重量** (density is weight — a heavy weapon is denser ink; VA-1).
- **白/纸 (留白)** = absence, breath, death/return, the unpainted.
- **红 (朱砂) = RATIONED to lethality only.** Permitted at: 斩杀 · 格挡撞击 · 断裂 · HUD critical · 断裂晕染 · **hazard armed-accent**. **Nowhere else.**
- **赭 (ochre)** = wear/age/worn-severity — the release valve that lets environments have earthy warmth without touching the sacred red.
- **月白** = precision/mastery (parry, spark). **干朱** = spent/aftermath red (visibly "dead" so it never spends live-red budget).

### 红的面积律 (Red area law, VA-3)

> **越致命越小越纯 (The more lethal, the smaller and purer).** 斩杀红 is "针尖上的一滴朱" — smallest area, highest saturation, longest linger. **严禁大面积红底** (no large red fields, ever). There are **three** red *moments* — they share ONE hue (#A6231A) and differ only by **saturation/alpha/area/duration**. **弹反 (parry) is deliberately NOT a red moment — it is pure 月白** (the reward for a zero-cost, zero-damage defense is the *absence* of red; aligns weapon-system 「干净白环…无红溅」):

| 红的时刻 Red moment | 处理 Treatment |
|---|---|
| 斩杀红 Kill | Full sat/α, tiny area, longest linger |
| 预警红 Warning (敌蓄墨红晕 / 临断 tint pulse / HUD critical seep) | Low-α wash/halo, breathing (~1.2Hz) |
| 环境杀机红 Hazard-armed | Small accent at the hazard's lethal "business end" (§6) |

### 分章温度弧 (Per-chapter temperature arc)

The palette *travels* across the six chapters, from night-warmth to spent-monochrome — a legible color journey ending where it began, stripped bare:

| 章 Chapter | 温度/处理 Temperature & treatment | 备注 Note |
|---|---|---|
| **血夜** Blood Night (天岳门灭门) | 夜·低调·灰化宣纸·焦墨主导·重用**干朱**·余烬为唯一暖点 | The one place 干朱 is heavy; the 3-day burn as ember-glow + ash |
| **孤城** Lone City (边境) | 冷·清austere·灰蓝纸·赭木赭土·风蚀·平光 | Dusty, wind-scoured, dawn/overcast |
| **黑市** Black Market (地下) | 最暗·幽闭·宣纸近乎熄灭·焦墨占屏·赭灯池为唯一喘息 | **Deliberately breaks 留白** for oppression — the ink-choked exception (combat pockets still clear a reading zone) |
| **北荒** Northern Wilds (草原) | 最冷·最宽留白·漂白宣纸·淡墨远景·低地平线·蓝灰 | Highest 留白 ratio; wind & snow-threat |
| **皇城** Imperial City (皇宫) | 最formal·受控·**赭为褪色皇权**（非鎏金，克制）·对称建筑·偏冷·礼仪光 | Ochre = faded imperial grandeur, NOT gold |
| **无归** Final (天岳门旧址) | 综合·灰烬与雪·近单色·最大留白·色板剥至纯 焦墨+宣纸+决斗那一点朱砂 | Color literally spent; the most austere frame in the game |

### UI 色板 vs 世界色板

- **UI uses a strict 3-ink subset only: 焦墨 / 赭 / 朱砂.** No 留白-drawing (留白 = absence of UI ink), no 月白, no 干朱, no ink-ladder mids. **UI is the most restricted palette in the game** — same hand, even sparer.
- World may use all 7 + the full ink ladder.

### 色盲安全 (Colorblind safety) — which pairs fail, what backs them up

- **Failing pairs:** (a) 朱砂 `#A6231A` vs 焦墨 `#1B1712` — under protanopia red darkens toward black; red-on-black loses contrast. (b) 赭 `#9E6B3C` vs 朱砂 `#A6231A` — ochre/red converge for protan/deutan.
- **Backup — color is non-load-bearing by construction:** every red/ochre state is *also* carried by **ink-form + alpha + area + motion**, so a grayscale player loses nothing:
  - HUD critical = **crack form + peak alpha + slow pulse** (not "the red one").
  - Enemy telegraph = **沉肩探身 posture + 蓄墨** (the red halo is redundant; remove it and the posture still tells).
  - Kill = **定格 + silhouette + music-cut** (the red drop is the *last* cue, not the load-bearing one).
- **STANDING mandate (resolves V9-6):** default palette must pass grayscale + protan/deutan/tritan sim with zero information loss. Ship a **colorblind preset** (may shift 朱砂 toward higher contrast if playtest demands) — but **the game must be fully winnable in pure grayscale.** This is a permanent gate, not a one-time sign-off (see §7).

---

## 5. Character Design Direction

### 玩家原型 — 无归 (The player archetype)

- **Nameless, borrowed-time killer, only a blade.** Design = **subtraction** (see §3 inverted hierarchy). Lean, economical silhouette; near-pure 焦墨; almost no chroma (a hint of 赭 skin; one **干朱** stain from 血夜 he never washes off). No armor, no ornament, no faction color.
- **The blade is his identity — and it's borrowed.** The weapon changes visibly in-hand; it is the highest-contrast, most-readable element on his sprite. Nothing else competes.
- **比例基准 (proportion baseline, VA-6 ⛔):** 头身比 **~1:5 to 1:6** — readable-heroic, not chibi, not photoreal; tuned to read cleanly at 128px. This baseline governs *all* human figures. **高速墨迹夸张上限 = §3 纯黑相位可读性 CI 门**——高速运动的墨迹形变可夸张，但不得破坏 startup/active/recovery 的纯黑剪影可读性；该门即夸张的硬上限。

### 敌/NPC/Boss 区分律 (Distinguishing rules — glance-readable, top-down, no lock-on)

Identify by, in **priority order**: (1) **weapon-class silhouette** (what can kill me, from what reach) → (2) **faction body archetype** → (3) **蓄墨红晕 telegraph** when winding up.

**Factions (敌我区分法则, VA-6 ⚠️ — never by color alone):**

| 阵营 Faction | 体态 archetype | 剪影 read |
|---|---|---|
| **苍廷 禁军/官兵** | Orthogonal, armored, shielded, blocky, disciplined | Straight shield-edge; 赭+焦墨 |
| **北荒** | Fur-bulked, broad asymmetric shoulders, heavier mass | Largest silhouette; 赭 furs; wilder stance |
| **江湖 刺客/门派** | Lean, diagonal, minimal — a *darker mirror* of the hero | Near-pure 焦墨; fastest read (the 女刺客 of 黑市 is a named lean silhouette) |
| **机关师-type** | Encumbered with tools, cluttered | "Won't melee, controls the room" |
| **NPC 非战斗 (老铁匠)** | Rounded, grounded, static; **no weapon-line, softer 淡墨, no red-halo capacity** | Safety = *absence* of the threat vocabulary; player instantly knows "this one won't kill me" |

**Bosses — each a unique memorable silhouette that telegraphs its mechanic:**
- **剑圣**: multiple sheathed blades on-frame → "many draws" (连续拔刀; only last is parryable).
- **刀鬼**: ragged, frenzied, off-balance → "reckless, fragile weapon" (low durability).
- **机关师**: mechanical, encumbered, static → "won't melee."
- **武林盟主** (final mirror): a fuller, adorned 无归 → "the hero, plus everything he renounced." Uses all player techniques.

### 表情/姿态风格 (Expression / pose style)

- **写意, not 工笔.** Faces are near-absent at camera distance — emotion is carried by **posture and 墨相 (ink weight)**, not facial features. A face is a few 焦墨 suggestion-strokes, never a rendered rig.
- Enemy intent is read from body: **沉肩 = telegraph, 探身 = direction, 蜷缩 = startup.** "Animation is the enemy's only sentence."

### LOD at top-down distance

- **Single LOD.** Fixed top-down PC camera → design *directly* for the 128px frame; no multi-LOD chain.
- Detail budget spent on **silhouette + phase-read**, not surface texture. The **weapon must be the highest-contrast element** on every combat sprite — so the persistent HUD weapon icon becomes *confirmation*, not primary read (this resolves the CD-GDD-ALIGN open question on 武器图标常驻性: the icon stays as the durability-slot identity anchor, but the world-space sprite carries the primary weapon read).

---

## 6. Environment Design Language

### 建筑 (Architecture) — tied to 九州

天岳门 (mountain sect: sweeping 飞檐, 山门, timber halls) · 孤城 (border fortress: rammed-earth walls, watchtowers) · 黑市 (underground warren: low beams, lanterns) · 北荒 (nomad yurts, bone totems, open steppe) · 皇城 (imperial symmetry, 宫墙, restrained-赭 balustrades — **not gilded**) · 天岳门旧址 (ruin/ash). All rendered as **写意 brush-gesture** — a hall reduced to a few decisive 焦墨 eave-lines + vast 留白.

### 材质哲学 (Texture philosophy) — 水墨/painterly, NOT PBR — justified

**Decree: hand-painted 写意 ink textures baked to sprite atlases. No PBR, no metal/roughness maps, no realistic material response.** Four load-bearing reasons:
1. **Style integrity:** in ink painting there *is* no "realistic material" — a mountain and a robe are the same ink at different density. PBR would shatter 笔触即刀光.
2. **Technical:** Phaser 3 / WebGL 2D sprite game, 512MB, <100 draw calls, "shaders sparingly." PBR is 3D-material tech this stack doesn't run; painterly texture bakes into atlases at *zero* runtime material cost.
3. **Readability:** flat 浓淡 forms serve top-down silhouette-reading; photoreal texture noise would camouflage the enemy tells that one-hit combat depends on.
4. **Production:** an outsourcing 2D ink artist can paint atlases; there is no PBR authoring pipeline to feed.

Material vocabulary = **ink density + 赭 patina + 飞白 texture**, never metal/rough.

### 密度 / 留白 规则 (Prop density per area)

**留白 is a density BUDGET, not just backdrop.** Core rule: **combat arenas keep the central "reading zone" near-empty 留白** so 刀光 and enemy tells have contrast to read against; props cluster at edges/frame.

| Area | 留白 density |
|---|---|
| 探索 areas (esp. **北荒**) | Sparse, gestural, high 留白 (北荒 highest — vast empty steppe) |
| **黑市** | Deliberately LOW 留白 (ink-choked, oppressive) — the sanctioned exception — **but combat pockets still clear a reading zone** |
| **All combat arenas** | Protect the center reading zone regardless of area density |

留白 hierarchy: reading zone (near-empty) > mid props (淡墨) > frame scenery (焦墨 accents).

### 环境叙事 (Environmental storytelling)

- **血夜/天岳门:** "尸横遍野" told in 焦墨 body-silhouettes in 留白 + **干朱 (spent) stains — NOT fresh 朱砂** (protecting the ration); the 3-day burn as ember-glow + ash; the broken 山门.
- Each chapter backdrop carries the political story (苍廷 banners, 北荒 totems, 武林盟 seals) in restrained 赭/焦墨.
- The blade **无归** recurs as a visual motif (the 天岳门 shrine where it waits).

### 环境即武器 — hazards legible-as-lethal WITHOUT a UI marker (CRUCIAL)

The pillar is *read the world by eye* — so hazards get **no UI icon/marker** (that would be a threat-UI, forbidden by §9). Instead, lethality is taught by a **consistent diegetic grammar** — a small kit an outsourcing artist applies to *any* new hazard:

1. **朱砂 armed-accent (rationed red).** A currently-lethal hazard carries a small **#A6231A** accent at its lethal business-end — the *same kill-red pigment* (the glint on a 竹刺 tip, the ember in 火油, the wet sheen on 毒沼). This extends 红墨即血 to the environment: **red touching you = you die**, whether from a blade or a spike. Consistency *is* the teaching.
2. **Motion = live (P1).** An armed/active hazard **moves** (滚石 rolls, 火油 flickers, 转轮 turns, 冰面 shimmers, 瀑布 falls); dormant hazards are still + 焦墨. In a world of frozen backgrounds, a moving element is a claim of lethality.
3. **Telegraph before trigger.** Dynamic hazards (滚石/落木/炸药) get a **蓄墨 wind-up** exactly like an enemy (dust-shiver, creak-line, spark) — death is always earned and readable, never a gotcha. Same fairness contract as enemy telegraphs.
4. **Shape "otherness."** Hazards read as *sharper/more regular* (竹刺 = repeated hard points, 转轮 = mechanical circle) or *organically wrong* than 写意-soft safe scenery — they never blend in.

**Per-hazard application:**

| Hazard | Treatment |
|---|---|
| 悬崖 Cliff | The paper literally *ends* — read by 留白 void + 淡墨 depth-falloff |
| 滚石 Rolling rock | Rolls (motion) + dust-shiver telegraph |
| 火油 Fire-oil | Flicker + 朱砂 ember; spreads |
| 竹刺 Bamboo spikes | Hard 焦墨 points + **朱砂 tips** (static-armed) |
| 毒沼 Poison bog | **⚠ Sanctioned off-palette exception** — sickly desaturated 赭-toward-green wash + bubbling motion. Rationale: poison needs a "wrong" signal but **red is reserved for direct lethality**; a dulled 赭-green is the *minimal* deviation. |
| 冰面 Ice | 月白 sheen + low-friction shimmer |
| 河流/瀑布 Water | 淡墨 flow motion |

---

## 7. UI/HUD Visual Direction — 「笔墨即 HUD」

### 哲学 (Philosophy)

The UI is drawn by the **same brush, the same 3 inks (焦墨/赭/朱砂)**, sitting mostly in 留白 silence — **99% silent, 1% weight.** No panels, no bars, no boxes. The player almost never *looks* at the HUD; they *know* it from 余光 (peripheral vision).

### 屏幕空间 vs 世界空间 (Screen-space vs world-space split)

| Space | Elements | Rationale |
|---|---|---|
| **Screen-space** (UI camera, fixed, **does NOT shake**) | 耐久笔触 + 武器图标 (bottom-left 钤印 cluster) · 断裂 edge-vignette · 空笔 (empty-hand) · death veil | Your own persistent state lives at the screen's edge |
| **World-space** (in-scene, over the target) | **拾取提示 only** — floats over the weapon it names, clamps to edge if off-screen, never wraps into center | It answers "*which* one," so it must live in the world |

### 为余光设计 (Design for peripheral) — folded-in UX constraints (do not contradict)

- Danger is carried by **motion + brightness + area**; **hue is a central-fovea confirmation only.**
- **Motion is RESERVED for the ≤10% critical pulse** (a single slow ~1.2Hz breath, hard-cap 1.5Hz for photosensitivity) + the one-time break vignette. Everything else is **static.** "会动 = 我要死了" is a peripheral reflex.
- **Prompts never occlude combat center** (world-space prompt clamps to edge; `prompt_max_width_px` ellipsis; never wraps).
- **Accessibility opt-ins:** `reduce_hud_motion` (removes motion, keeps info via static peak + static crack-form + 绯), `ui_text_scale` (0.8–2.0), colorblind preset, `show_durability_numbers`.

### 钤印母题 (The seal motif) — RESOLVES V9-3

**Decree:** the durability stroke is a **钤印 (seal-mark) pressed into the BOTTOM-LEFT corner** (locked). 起笔重 presses *into* the corner and **bleeds off the screen edge**; 收笔轻 reaches toward screen-center with F1 length.
- **Bleed amount (concrete):** the seal's pressed root bleeds off the bottom-left corner by **~8–12% of its own footprint** (a taste of off-edge, not half-gone). The stroke never extends past **~18% of screen width/height** into the frame (stays in the corner's title-safe outer band, never near combat center).
- **Project-wide motif:** this 钤印-in-corner (brush pressed into a screen corner, bleeding off-edge) is **THE diegetic-UI signature for the whole game** — the HUD durability seal, menu title-seals, and chapter cards are the *same family*. A painting is signed in its corner; the game keeps signing itself.

### 字体 (Typography) — RESOLVES V9-5

**Decree — brush register:**
- **楷书 (regular script) = PRIMARY functional register** — weapon names, pickup prompts, all small/scanned UI text. Rationale: 楷 is maximally legible (a fairness requirement — the prompt must read in 余光 at speed), formal, and unmistakably brush-written. **行/草 would hurt CJK legibility at small size.**
- **行楷 (楷-leaning running) = display only** — chapter titles (血夜/孤城/…), the 无归 logo, menu headers, where size affords expression and text is read once, not scanned under pressure.
- **草书 is forbidden anywhere functional** (illegible).
- Rendered as **BitmapText (.fnt)** pre-rasterized from a licensed 楷体 (avoids runtime re-raster). `ui_text_scale` for accessibility; numbers (debug/accessibility) in the same 楷 BitmapText.
- **⚠ Font licensing** is a production coordination item (recommend an open-licensed 楷 such as a 思源/站酷/全字库-family 正楷; final choice deferred to production).

### 图标 (Iconography) — RESOLVES V9-4

**Decree — one-stroke language:** every weapon icon is **ONE 写意 brush-gesture** (not 工笔), 中性焦墨, static, small — and each icon **IS a miniature of that weapon's own 刀光 stroke.** The player learns "icon = the shape this weapon carves."

| 武器 Weapon | Icon = one stroke ↔ its 刀光 echo |
|---|---|
| 长刀 Long saber | One **wide sweeping arc**, 浓墨 thick ↔ wide-sweep 刀光 |
| 短刀 Short knife | One **short sharp 顿-stroke** with 飞白 ↔ short fast dry-brush 刀光 |
| 双刀 Dual blades | **Two stacked strokes**, second lighter/offset ↔ double-trail |
| 长枪 Spear | One **straight line + pointed 锋 tip** ↔ straight thrust (not an arc) |
| 重刀 Heavy saber | One **heaviest 浓墨 wedge/chop** ↔ heavy slow trail |
| 隐藏武器 Hidden | Each a single small stroke / ink-dot cluster matching its 刀光 (竹竿 = long thin whip-line, 酒坛 = round ink-blob, 锁链 = linked dots, 断剑 = broken short stroke, …) |
| 空手 Empty-hand | **空笔 hollow ring** — see below |

### 空手记 (Empty-hand mark) — RESOLVES V9-7

**Decision: reuse the 空笔 hollow ring; do NOT introduce an open-palm stroke.** Rationale:
1. The HUD GDD already defines 空笔 (hollow 留白 ring) as the empty-hand durability form (V3), whose purpose is to disambiguate empty-hand from healthy-faint **by FORM (hollow vs solid).** A second empty-hand symbol (open-palm) would put two competing empty-hand marks in the same cluster.
2. 空笔 ("empty brush / brush seeking ink") is a purer 水墨 concept than a pictographic palm (which drifts toward literal iconography, against 写意 restraint).
3. **One symbol, one meaning.** Decree: when empty-handed, the whole bottom-left cluster **collapses to a single 空笔 ring** — the icon slot clears to absence, the durability slot's 空笔 is the sole empty-hand signifier. Fewer assets, zero ambiguity.

### 飞白双义 (飞白's dual meaning) — RESOLVES V9-2 (confirmed safe)

**飞白 has ONE underlying meaning — "ink running out / the brush moving faster than ink can follow."** Applied to motion it reads as **speed** (刀光: the blade outruns its ink); applied to a resource it reads as **depletion** (HUD: the weapon's life runs dry). **They cannot collide, because context + motion fully separate them:**
- 刀光 飞白 is **fast, fleeting (~120ms), in the WORLD, on a moving blade, during an attack.**
- HUD 飞白 is **static, persistent, in the screen-corner seal, never moving, only at WORN rest.**

A fleeting fast world-stroke and a still corner-seal are never confusable — one is an *event*, one is a *resting state*. **This is confirmed safe — and the shared metaphor is a *feature*:** the same dry-brush that means "so fast" on the blade means "almost gone" on the gauge. Speed and mortality share a mark — reinforcing 借来的时间.

### 色值裁定 (Color values) — RESOLVES V9-1

- **RATIFY final:** 焦墨 `#1B1712` · 赭石 `#9E6B3C` · 朱砂 `#A6231A` (carried from provisional → now canon).
- **Decree — one red pigment, byte-identical everywhere:** HUD critical red **===** weapon 朱砂 **===** hazard armed-red **===** kill-red **===** all live red = `#A6231A`. Enforce as a **single named pipeline token** (e.g. `INK_CINNABAR = #A6231A`) referenced everywhere — **no local hex literals for red.**

### 灰度/色盲 as a STANDING requirement — RESOLVES V9-6

**Decree — a permanent gate (not a one-time sign-off):** every visual state that encodes information must pass **grayscale + protan/deutan/tritan** simulation with zero meaning loss, because color is non-load-bearing by construction (α-ladder + ink-form + area + motion). Added to the art-review checklist and CI asset-gate where automatable. The **first 无障碍 playtest calibrates 三处齐声** (`pulse_freq`/`pulse_amplitude`/α_c against 刀身裂纹 + 刀鸣退化) — owned jointly by art-director + ux-designer + qa-lead.

### UI 动画手感 (UI animation feel)

- **墨刷入 (brush-in), never pop/slide/bounce.** Prompt fade-in 120–180ms (刷入, not hard pop-out). No easing that reads as a "UI toy."
- Transitions are **ink wetting or drying paper.**
- `reduce_hud_motion` removes motion, keeps info (static peak + static crack-form + 绯).

---

## 8. Asset Standards

### 命名规范 (Naming convention)

`[category]_[name]_[variant]_[size].[ext]` — **kebab-case throughout.**

**Categories:** `char` (playable/human) · `boss` · `env` (scenery/architecture) · `prop` (interactive, incl. hazards & pickups) · `wpn` (weapon in-hand sets) · `vfx` (刀光, splatter, death scatter) · `ui` (HUD, menus, icons, fonts) · `fx` (shared ink kit).

**Atlas files** (the file is the atlas; individual frames are atlas keys):
- `char_wugui_longsaber_1024.png` (+ `.json`)
- `boss_jiansheng_base_1024.png`
- `env_tianyue-gate_broken_1024.png`
- `prop_hazard-bamboospike_armed_256.png`
- `vfx_daoguang-longsaber_active_256.png`
- `ui_icon-longsaber_stroke_64.png` · `ui_durability-crack_critical_64.png` · `ui_emptybrush_ring_64.png`
- `fx_ink-brush-atlas_shared_512.png` (the shared kit)
- `ui_font-kai_regular.fnt` (+ `.png`)

**In-atlas frame keys:** `[action]-[phase]_[octant]_[frame]` → e.g. `attack-active_e_03`, `dodge-iframe_ne_02`, `death-backstab_s_04`.

**Size tokens:** explicit px for sprite frames/atlases (`64/128/256/512/1024/2048`); semantic `small/med/large` permitted for VFX per the studio convention. Be consistent *within* a category.

### 精灵表标准 (Sprite-sheet standard)

- **`frame_resolution` = 128×128 default** (range 64–256). **128 is a budget constraint** — 256²≈94MB/character threatens the 512MB ceiling, so 256 is boss-only and only when scene combatant count allows.
- **8 octants** `{n, ne, e, se, s, sw, w, nw}`. **Mirror policy (VA-2 — do not violate):**

| Clip type | Mirror? | Why |
|---|---|---|
| Idle / Moving / idle-breath / dodge-displacement | ✅ **May h-mirror** (author 4–5, mirror rest) | Symmetric body, no directional 刀弧 |
| **All attack Active (普攻/重斩/冲刺斩)** | ⛔ **Hand-draw per octant** | 刀弧 is directional — mirroring reads the edge/spin backwards, destroying the unique tell |
| Startup / Recovery | ⚖️ Hand-draw preferred; limited mirror w/ manual lean-check | 蓄墨 lean has direction |
| Block / Parry / Death | ⛔ Hand-draw per octant (death also × frontal/flank/backstab) | Contact-point, ring, fall-direction are positional evidence |

- **Per-weapon sets:** each of the 5 base weapons + `empty_hand` + hidden weapons needs full 8-dir action sets (the primary memory driver).
- **3 wear states = OVERLAY layers, not separate base sheets:** healthy/worn/critical = 崩口/裂纹 crack overlay + 朱砂 seep, drawn from the shared atlas, swapped by sprite-frame/tint/alpha (**zero per-frame cost**).
- **刀光 (per weapon):** active-frame trail as its own sprite / mesh-strip (**1–2 draw calls, no particle system**), per-weapon stroke shape (§7 icon table). **"Full-strength" trail = shared-atlas brush at 焦墨 α1.0 with embedded 飞白 whose density scales with weapon speed** (短刀 fine-dense, 重刀 coarse-sparse); Startup/Recovery render NO full-strength trail (the binary tell, §3). **衰减 ≤2 帧**（活跃帧后 ≤2 帧内退去，对齐 animation §VA-1）。
- **四锚点 (VA-2 lock):** `weaponTip / weaponBase / handAnchor / bodyCenter` — topology & semantics identical across all 8 octants (drives 刀光 + death anchor). Anchor-table completeness is a **CI gate**.

### 共享墨图集 (The shared brush/ink/飞白/crack atlas) — the reuse mandate

**ONE shared atlas kit** reused across weapon 刀光 + HUD + VFX + character motion trails + death scatter:
- brush strokes (起笔重收笔轻 base gestures)
- **朱砂 ink-dots** (irregular, multiple rotations — **NEVER round particles**)
- 飞白 dry-brush streaks (飞白散化 scatter vocabulary, VA-6 ⚠️)
- 崩口/crack shapes — **the SAME motif serves blade nicks and HUD critical cracks**

**Decree:** authored ONCE, tinted/transformed/alpha'd everywhere (染色+变换, not new draw-call classes). This enforces 笔触即刀光 unity *and* the draw-call/memory budget. **New VFX/HUD ink must draw from this atlas before any new art is authored; net-new ink shapes require art-director sign-off.**

### 材质层级 (Texture tiers)

| Tier | Content | Care |
|---|---|---|
| **1** Hero/combat-critical | 无归, enemies, bosses, weapons, 刀光 | Highest; hand-drawn octants; full wear/phase reads; 128 (boss ≤256 if budget) |
| **2** Interactive | props, hazards, pickups | Mid; **must carry the §6 hazard-lethality vocabulary** |
| **3** Background | 写意 landscape scenery | Painterly washes, largest atlases OK (static, few draw calls), 淡墨/留白, highest 留白 discipline |
| **UI** | HUD, menus, icons | Separate tiny atlas, **3-ink subset**, BitmapText font |

### 格式与导出 (Formats & export)

- **Sprites/atlases:** PNG (RGBA) + JSON (TexturePacker/Phaser atlas). sRGB, 8-bit. **No HDR/linear** (2D web).
- **Compressed textures:** **KTX2/Basis** for VRAM — needed to fit 8-dir hand-drawn attacks under 512MB. **⚠ Pipeline tooling is coordinated with technical-artist** (this bible does NOT set pipeline tooling; it states the requirement).
- **Fonts:** `.fnt` (bitmap) + PNG glyph atlas from a 楷 typeface.
- **Export:** power-of-two atlases where the pipeline benefits; trim transparent; anchor points documented and consistent across octants.

### 硬技术约束 (Hard constraints — fold in, do NOT exceed)

- Phaser 3 · WebGL + Canvas fallback.
- **60 FPS / 16.67ms · < 100 draw calls/frame · 512 MB memory.**
- State changes = **sprite-frame/tint/alpha swaps (zero per-frame cost)**; shaders **sparingly** — the two sanctioned shader uses are (a) 刀光 alpha-scale by durability %, (b) death 去饱和 post — **both delegated to technical-artist** (this bible specifies intent, not shader code).
- No `any`; **all timings/thresholds/values data-driven** (external config).
- `max_concurrent_combatants` = **12** (shared budget) — silhouette/atlas design must keep 12 combatants + trails **< 100 draw calls** by batching from the shared atlas.

### 理想 vs 受限 (Ideal vs constrained — where they conflict)

| Ideal | Constrained (ship) |
|---|---|
| Every octant hand-drawn, all clips, 256px, uncompressed PNG | Mirror non-directional clips; **128 default**; KTX2/Basis; **attack-Active octants hand-drawn (the one non-negotiable — fairness)** |
| Rich per-frame VFX particles | Shared-atlas tinted quads/mesh-strips; ≤3 ink instances on-screen for motion; 刀光 1–2 draw calls; **no particle systems for 刀光** |
| Bosses at 256 with unique everything | 256 boss **only if** scene VRAM stays < 512MB; else 128 |

---

## 9. Style Prohibitions & Reference Direction

### 参考方向 (Reference direction — additive, each a distinct axis)

| Reference | TAKE | AVOID | Distinct contribution |
|---|---|---|---|
| **影 / 英雄** (张艺谋) | 黑红 palette discipline · 留白 composition · ink-wash texture · "stillness broken by a single decisive motion" · duel-as-composed-painting framing | 英雄's saturated color sequences · photorealism · lavish costume color · large-army spectacle. **无归 is more austere/monochrome than 英雄** | **Composition, palette discipline, cinematic stillness** |
| **只狼 (Sekiro)** | One-hit lethal tension · read-and-punish rhythm · telegraph legibility (the wind-up is a fair, readable sentence) · reverence of a single exchange | Realistic 3D materials · posture/vitality bars · lock-on · conventional HUD. **无归 has NO bars** | **Combat legibility & lethal rhythm** (a feel/systems reference, not a look reference) |
| **大神 (Ōkami)** | Sumi-e brushstroke rendering · "ink as mark" / celestial-brush idea (every stroke a deliberate gesture) · confidence of brush-as-world | Bright/whimsical/colorful palette · **thick cel outlines** · cheerful tone. **无归 is darker, sparser, black-red** | **Brushstroke rendering technique** ("how the ink is made") |

### 禁令清单 (Prohibitions) — anti-pillars encoded visually

| # | 禁止 Prohibition | 支柱/反支柱 Anchor |
|---|---|---|
| 1 | **No health / posture / vitality bars, no HP gauge of any kind.** Durability is the ONLY persistent gauge, and it is a 钤印 seal, not a bar | 无血条 · 一刀生一刀死 |
| 2 | **No HP numbers, damage numbers, DPS, or floating combat text** | 无数值 · 一刀生一刀死 |
| 3 | **No level / XP / skill-tree / upgrade UI**; no "power-up" visual | 无升级/无经验值 — 你不会成长得越来越强 |
| 4 | **No round-particle blood / round VFX particles** — impacts are **irregular 朱砂 ink splatter**, never circular sprites | 红墨即血 doctrine |
| 5 | **No PBR / photoreal / metal-roughness materials / realistic lighting rigs** — painterly 写意 ink only | §6 material justification |
| 6 | **No lock-on reticle / target marker / enemy nameplate / enemy health / threat indicator** | 没有锁定 — read by eye |
| 7 | **No minimap / compass / objective marker / waypoint** | 没有锁定's sibling — read the world by eye |
| 8 | **No rainbow / saturated multi-hue palette** — strict 焦墨 + 留白 + rationed 朱砂 (+赭 earth, +月白 spark, +干朱 spent). **唯一例外：毒沼的去饱和赭绿（§6 批准）** | 黑红配色 · red rationing |
| 9 | **No thick uniform cel outlines** — forms are 浓淡墨 mass + 飞白 edge, not keylines | Ōkami-avoid |
| 10 | **No UI panels / windows / rounded-rect boxes / drop-shadow cards** — 笔墨即 HUD, ink in 留白 | Minimal-diegetic HUD |
| 11 | **No screenshake as primary juice** — hit-stop + 墨溅 + 刀鸣 carry impact; ≤1–2px micro-shake only at 重斩/斩杀 release | player-control juice doctrine |
| 12 | **No red anywhere except** kill / block-impact / shatter / HUD-critical / hazard-armed (+ spent 干朱 for aftermath scenery). Red budget is sacred | 红墨即血 — ration |
| 13 | **No death-specific power flourish, killstreak/combo meter, or kill-count escalation VFX.** Player death is byte-identical in structure to enemy death | 你不会成长得越来越强 (对称锁, AC-HD-10) |
| 14 | **No health-sponge Boss visuals** — no giant boss HP bar, no phase-gate damage walls. Boss identity = silhouette + mechanic, not a health pool | 无一刀砍半天的 Boss |
| 15 | **No facial-detail-driven emotion at gameplay camera** — posture carries emotion; no close-up expression rigs in top-down combat | LOD / 写意 restraint |

---

## Ratification Ledger — verification checklist

### HUD V9 裁定清单 (all 7 resolved)

| # | V9 item | Decision | Where |
|---|---|---|---|
| 1 | 三色值 + HUD 红 === 武器红 | RATIFY 焦墨 #1B1712 / 赭 #9E6B3C / 朱砂 #A6231A; one `INK_CINNABAR = #A6231A` token, byte-identical for ALL live red incl. hazards | §4, §7 |
| 2 | 飞白双义 (speed vs 损耗) 不混淆 | CONFIRMED safe (context + motion separate them); the shared "ink runs short" metaphor is a *feature* | §7 |
| 3 | 钤印屏角约定 (哪角/溢出多少) | Bottom-LEFT; root bleeds ~8–12% of own footprint off-edge; stroke ≤18% screen into frame; **project-wide "signing" motif** | §7, §3 |
| 4 | 一笔图标语言 + icon↔刀光 呼应 | One 写意 stroke per weapon = miniature of its 刀光; per-weapon table decreed | §7 |
| 5 | 提示 CJK 书法字体 | **楷 primary (functional/legible) · 行楷 display only**; BitmapText; licensing = production coord | §7 |
| 6 | α+墨形 灰度/色盲签核 | **STANDING gate** (grayscale + protan/deutan/tritan, zero loss); first 无障碍 playtest calibrates 三处齐声 | §4, §7 |
| 7 | 空手记 = 开掌 vs 空笔环 | **Reuse 空笔 hollow ring**; cluster collapses to a single 空笔; no open-palm | §7 |

### 动画 VA-6 开产前置项 (⛔ must-define, now defined)

墨阶标准 (§4 墨分五色 ladder) · 拖尾视觉规格 & "全强度"量化 (§3 binary tell + §8 spec) · 红语义表 + 面积律 (§4) · 剪影可读性标准 (§3 pure-black 4-point test) · 角色比例/写意体态基准 (§5, 1:5–1:6) · 飞白散化粒子语汇 (§8 shared atlas) · 敌我区分法则 (§5) · 帧尺寸/画布/锚点 (§8, 128px + 四锚点) · 去饱和/回色曲线 (§2 death).

---

## Deferred Coordination Hand-offs (not authored here)

- **KTX2/Basis compressed-texture pipeline tooling** → technical-artist (bible states the requirement, not the tooling).
- **楷 font licensing** (open-licensed 正楷 recommendation) → production.
- **Two sanctioned shaders** (刀光 alpha-scale by durability %; death 去饱和 post) → technical-artist (intent specified here; implementation there).
