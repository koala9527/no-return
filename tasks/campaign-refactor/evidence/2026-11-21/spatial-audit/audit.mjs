import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import sharp from 'sharp';

const out = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(out, '../../../../..');
const inputNames = [
  'design/validation/ink-maps-2026-11-20/chapter-one-layout.json',
  'design/validation/ink-maps-2026-11-20/01-blood-night.png',
  'src/config/chapter-one-graybox.ts',
  'tests/unit/level/campaign_graybox_test.ts',
  'design/narrative/01-blood-night.md',
  'design/gdd/campaign-ten-chapters.md',
  'src/config/animation-config.ts',
  'public/art/actors/player/sheet-transparent.png',
];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const original = Object.fromEntries(inputNames.map(name => [name, fs.readFileSync(path.join(root, name))]));
const layout = JSON.parse(original[inputNames[0]].toString('utf8'));
const readConfig = (name, key) => {
  const code = ts.transpileModule(original[name].toString('utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = { exports: {} };
  vm.runInNewContext(code, context, { filename: name, timeout: 2000 });
  return JSON.parse(JSON.stringify(context.exports[key]));
};
const graybox = readConfig(inputNames[2], 'CHAPTER_ONE_GRAYBOX');
const avatar = readConfig(inputNames[6], 'ANIMATION_CONFIG').avatar;
const toPixel = point => ({ x: point.x / 8, y: point.y / 8 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const differences = graybox.chapter.encounters.map(encounter => {
  const annotated = layout.storyLocations.find(location => location.bossId === encounter.id).spawn;
  const grayboxAtSourceScale = toPixel(encounter.spawn);
  return {
    id: encounter.id,
    grayboxWorld: encounter.spawn,
    grayboxAtSourceScale,
    nativeAnnotation: annotated,
    deltaPixels: { x: grayboxAtSourceScale.x - annotated.x, y: grayboxAtSourceScale.y - annotated.y },
    distancePixels: distance(grayboxAtSourceScale, annotated),
    distanceWorld: distance(grayboxAtSourceScale, annotated) * 8,
  };
});
const { data: sprite, info: spriteInfo } = await sharp(original[inputNames[7]]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
let minOpaqueRow = avatar.frameSizePx;
for (let y = 0; y < spriteInfo.height; y++) for (let x = 0; x < spriteInfo.width; x++) {
  if (sprite[(y * spriteInfo.width + x) * spriteInfo.channels + 3] > 0) {
    minOpaqueRow = Math.min(minOpaqueRow, y % avatar.frameSizePx);
  }
}
// Give the candidate the entire first nonzero-alpha texel, plus a one-texel
// linear-filter apron; this remains an upper bound, not a pixel test.
const conservativeVisibleAboveFootPixels = (avatar.feetYPx - minOpaqueRow + 1) * avatar.displayScale / 8;
const depthOverlapUpperBounds = layout.occlusionGroups.map(group => {
  const maxMaskY = Math.max(...group.polygon.map(([x,y]) => y));
  const anchorGapPixels = group.depthAnchorY - maxMaskY;
  return { groupId: group.id, maxMaskY, depthAnchorY: group.depthAnchorY, anchorGapPixels,
    geometricallyPossibleFrontOverlap: anchorGapPixels < conservativeVisibleAboveFootPixels };
});
const similarityWitness = [['luo-hui','shen-ji-ming'],['duan-su','a-que']].map(ids => {
  const [a,b] = ids.map(id => differences.find(diff => diff.id === id));
  const grayboxPixels = distance(a.grayboxAtSourceScale, b.grayboxAtSourceScale);
  const sourcePixels = distance(a.nativeAnnotation, b.nativeAnnotation);
  return { pair: ids, grayboxPixels, sourcePixels, requiredUniformScale: sourcePixels / grayboxPixels };
});
const pathLength = points => points.slice(1).reduce((sum, point, i) => sum + distance(points[i], point), 0);
const mainRouteIds = ['approach-gate', 'approach-archive', 'approach-bell', 'approach-temple', 'temple-to-evacuation', 'evacuation-to-exit'];
const grayboxMainDistanceWorld = mainRouteIds.reduce((sum, id) => sum + pathLength(graybox.chapter.routes.find(route => route.id === id).points), 0);
// These are deliberately hand-authored visual observations of visible wall strokes,
// not collision inferred from bitmap luminance. They are only audit witnesses.
const wallWitnesses = [
  { id: 'gate-west-wall', box: { x: 405, y: 718, width: 15, height: 99 }, routeId: 'main-route', segment: [[513,795],[384,732]], reason: '原标注由罗回院内斜出山门西墙。原图西墙无开口；须先经山门北门屋中心再绕到左侧。' },
  { id: 'archive-east-lower-wall', box: { x: 269, y: 501, width: 10, height: 73 }, routeId: 'main-route', segment: [[319,546],[263,535]], reason: '原标注由东南侧进入藏经楼，穿过东侧门洞下方实墙。可见门洞约在 x=276,y=462..498。' },
  { id: 'temple-west-lower-wall', box: { x: 362, y: 369, width: 12, height: 60 }, routeId: 'main-route', segment: [[386,418],[315,405]], reason: '正殿战后原标注从西南角直接穿出西墙；可见出口在南墙中央 x=490..536,y=434。' },
];
const segmentHitsBox = (a, b, box) => {
  let lo = 0, hi = 1;
  for (const [axis, min, max] of [['x', box.x, box.x + box.width], ['y', box.y, box.y + box.height]]) {
    const delta = b[axis] - a[axis];
    if (delta === 0) { if (a[axis] < min || a[axis] > max) return false; }
    else {
      const t0 = (min - a[axis]) / delta, t1 = (max - a[axis]) / delta;
      lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      if (lo > hi) return false;
    }
  }
  return true;
};
for (const witness of wallWitnesses) {
  witness.intersectsManuallyObservedStroke = segmentHitsBox(
    { x: witness.segment[0][0], y: witness.segment[0][1] },
    { x: witness.segment[1][0], y: witness.segment[1][1] }, witness.box,
  );
}
const observations = {
  schemaVersion: 1,
  purpose: 'read-only-spatial-registration-audit',
  registrationStatus: 'different-layouts-no-identity-registration',
  gameplayCollisionVerified: false,
  userApproval: 'pending',
  sourcePixels: layout.sourcePixels,
  scaleUsedForAuditOnly: 8,
  actorRadiusAtSourceScale: graybox.chapter.map.actorRadius / 8,
  moveSpeedAtSourceScale: graybox.moveSpeed / 8,
  inputs: inputNames.map(name => ({ path: path.join(root, name), bytes: original[name].length, sha256: sha(original[name]) })),
  differences,
  similarityWitness,
  occlusionFrontOverlap: { minOpaqueRow, avatar, conservativeVisibleAboveFootPixels, groups: depthOverlapUpperBounds,
    status: 'static-upper-bound-not-runtime-pixel-verification' },
  playerStart: { grayboxAtSourceScale: toPixel(graybox.playerStart), nativeAnnotation: layout.playerStart },
  exit: { grayboxAtSourceScale: toPixel(graybox.exit), nativeAnnotation: layout.exit, narrativeRequirement: '正殿取令后返回药圃／山门，并沿南侧石阶下山；北边界出口不符这一结尾。' },
  grayboxMainDistanceWorld,
  grayboxWalkOnlySecondsAtConstantSpeed: grayboxMainDistanceWorld / graybox.moveSpeed,
  grayboxWalkTimeIsNotFiveMinuteAcceptance: true,
  originalNativeMainRouteLengthPixels: pathLength(layout.routes.find(route => route.id === 'main-route').points.map(([x,y]) => ({x,y}))),
  manuallyObservedWallWitnesses: wallWitnesses,
  visualDoorwayCandidates: [
    { id: 'south-stair-bottom', center: { x: 512, y: 992 }, use: '开场／下撤端，需单独稳定ID；本轮建议草案' },
    { id: 'south-gate-front', center: { x: 513, y: 861 }, use: '前门檐下通路；屋顶遮挡不能用作碰撞墙' },
    { id: 'south-gate-rear', center: { x: 513, y: 708 }, use: '山门北侧门屋下通路，需拆门扇与遮挡组' },
    { id: 'archive-east-door', center: { x: 277, y: 481 }, use: '东侧已有缺口；正交门宽须高倍复核' },
    { id: 'archive-annex-east-door', center: { x: 154, y: 624 }, use: '侧间可见缺口约 y=616..632，不是先前候选 y=648；原路线最后一段穿过这处门中线一带，须实测保留。' },
    { id: 'bell-south-door', center: { x: 794, y: 540 }, use: '下沿缺口约 x=788..799；旧出生(786,540)紧贴左侧墙笔，应与入口分离。' },
    { id: 'temple-south-door', center: { x: 513, y: 440 }, use: '当前唯一清楚的正殿院落对外门口' },
  ],
  proposedNativeCorrections: {
    gateToOuterPath: [[512,799],[512,756],[513,708],[512,655],[461,636],[410,622],[360,628],[329,617]],
    archiveApproach: [[321,528],[310,505],[295,482],[277,481],[250,481],[230,487]],
    archiveAnnexApproach: [[333,642],[229,641],[171,624],[154,624],[132,624],[126,627]],
    templeReturnToHerb: [[517,351],[515,406],[513,440],[520,485],[532,572],[551,591],[573,618],[620,650],[664,685],[695,721],[730,735],[750,762],[746,815],[717,848],[684,838]],
    herbReturnThroughGateToSouth: [[684,838],[717,848],[746,815],[750,762],[730,735],[695,721],[664,685],[620,650],[582,635],[554,640],[532,655],[513,672],[513,708],[512,775],[513,861],[512,894],[512,992]],
    draftNpcSpawns: [
      { id: 'a-he', point: [532,904], rationale: '石阶靠边，预留 2.75px 半径，不直接搬用灰盒 x512,y900 或旧标注 x568,y890 的崖边。' },
      { id: 'hu-xing-niang', point: [684,838], rationale: '右药圃棚前空地；剧情条件使用 drainage-open 型事实。' },
    ],
    draftCheckpoints: [
      { id: 'gate-respite', point: [512,910] },
      { id: 'archive-respite', point: [318,482] },
      { id: 'bell-respite', point: [794,568] },
      { id: 'temple-respite', point: [565,450] },
    ],
    allStatus: 'visually-digitized-draft-not-approved-collision-or-reachability',
    requiredImageEdits: [
      '正殿东墙约x=656,y=390需明确开出可见侧门，才能承载侧门钥匙的叙事／机关。不能只取消碰撞留下画面实墙。',
      '山门至药圃需明确可容担架的连续排水沟及转角；原图只有模糊山路，不能据此宣称开沟剧情可见。',
      '若保留原图，需分别画出藏经楼炭盆／案后、钟楼横木卡槽、正殿灯柱与药圃落点，动态物件不要烘焙。',
      '右侧回路贴近南台阶，但石阶边为连续岩壁／线条，不可在无明确落点的 y≈950 位置从侧面直接切入阶梯。要么回接北门后按原轴线下山，要么修图补出独立走道与真实出口。',
    ],
  },
  unmodifiedInputs: inputNames.every(name => sha(fs.readFileSync(path.join(root, name))) === sha(original[name])),
};
fs.writeFileSync(path.join(out, 'observations.json'), JSON.stringify(observations, null, 2) + '\n', 'utf8');

const imageHref = path.relative(out, path.join(root, inputNames[1])).split(path.sep).join('/');
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;');
const polyline = (points, color, attrs='') => `<polyline points="${points.map(point => Array.isArray(point) ? point.join(',') : `${point.x/8},${point.y/8}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2" ${attrs}/>`;
let marks = '';
for (const collision of graybox.chapter.map.collisions) {
  marks += `<rect x="${collision.x/8}" y="${collision.y/8}" width="${collision.width/8}" height="${collision.height/8}" fill="#c73239" fill-opacity="0.65"/>`;
}
for (const route of graybox.chapter.routes) marks += polyline(route.points, '#b526aa', 'stroke-dasharray="5 4"');
for (const route of layout.routes) marks += polyline(route.points, '#17744b');
for (const diff of differences) {
  const a = diff.grayboxAtSourceScale, b = diff.nativeAnnotation;
  marks += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#d8272c" stroke-width="2"/>`;
  marks += `<circle cx="${a.x}" cy="${a.y}" r="6" fill="#b526aa"/><circle cx="${b.x}" cy="${b.y}" r="6" fill="#17744b"/>`;
  marks += `<text x="${b.x+9}" y="${b.y-8}" font-size="14" fill="#004d28" stroke="#fff" stroke-width="3" paint-order="stroke">${escape(diff.id)}: ${diff.distancePixels.toFixed(1)}px</text>`;
}
for (const witness of wallWitnesses) {
  const b = witness.box;
  marks += `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="none" stroke="#ff7900" stroke-width="3"/>`;
}
for (const door of observations.visualDoorwayCandidates) marks += `<circle cx="${door.center.x}" cy="${door.center.y}" r="5" fill="none" stroke="#187fb5" stroke-width="2"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1104" height="1168" viewBox="0 0 1104 1168"><rect width="1104" height="1168" fill="#e7dfcc"/><text x="40" y="32" font-size="20">血夜坐标核查：独立灰盒 ≠ 已注册水墨地图</text><text x="40" y="60" font-size="14">绿线：原标注；紫线：灰盒/8；红色：灰盒墙与落点偏差；橙框：原标注穿过可见墙；蓝圈：待验门洞</text><text x="40" y="84" font-size="14">仅用于审计；不改变母图、不代表正式碰撞或运行验收。灰盒8192²与原图1024²的8倍为暂定比例。</text><g transform="translate(40,108)"><image xlink:href="${imageHref}" x="0" y="0" width="1024" height="1024"/>${marks}</g><text x="40" y="1153" font-size="13">来源SHA与精确坐标见 observations.json；所有原始输入保持字节不变。</text></svg>`;
fs.writeFileSync(path.join(out, 'registration-overlay.svg'), svg, 'utf8');
const renderSvg = svg.replace(`xlink:href="${imageHref}"`, `xlink:href="data:image/png;base64,${original[inputNames[1]].toString('base64')}"`);
await sharp(Buffer.from(renderSvg)).png().toFile(path.join(out, 'registration-overlay.png'));
console.log(`AUDIT PASS: ${differences.length} encounter offsets; ${wallWitnesses.filter(w=>w.intersectsManuallyObservedStroke).length} manually-observed route/wall intersections; inputsUnmodified=${observations.unmodifiedInputs}`);
for (const diff of differences) console.log(`${diff.id}: source delta=${diff.deltaPixels.x.toFixed(2)},${diff.deltaPixels.y.toFixed(2)}; distance=${diff.distancePixels.toFixed(3)}px`);
console.log(`uniform similarity scales for two anchor pairs: ${similarityWitness.map(w=>w.requiredUniformScale.toFixed(6)).join(', ')}`);
console.log(`current avatar front overlap upper bound: ${conservativeVisibleAboveFootPixels.toFixed(3)}px; candidate groups with possible front intersection: ${depthOverlapUpperBounds.filter(group=>group.geometricallyPossibleFrontOverlap).length}/${depthOverlapUpperBounds.length}`);
console.log(`graybox matched main-route walk only: ${grayboxMainDistanceWorld} world units / ${graybox.moveSpeed} = ${(grayboxMainDistanceWorld/graybox.moveSpeed).toFixed(3)} seconds`);
console.log(path.join(out, 'observations.json'));
console.log(path.join(out, 'registration-overlay.svg'));
console.log(path.join(out, 'registration-overlay.png'));
if (!observations.unmodifiedInputs || wallWitnesses.some(w=>!w.intersectsManuallyObservedStroke)) process.exitCode = 1;
