import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import sharp from 'sharp';

// Evidence-only audit. Never writes a source/mask image or calls the DEV fringe trimmer.
const evidence = dirname(fileURLToPath(import.meta.url));
const root = resolve(evidence, '../../../../..');
const out = await mkdtemp(join(evidence, 'run-'));
const startedAt = new Date().toISOString();
const tracked = new Map();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const classification = 'read-only audit of unapproved 4K candidate; not production or M01-M04 acceptance';
const posix = path => path.split(sep).join('/');
const log = async text => { console.log(text); await appendFile(join(out, 'stdout.txt'), `${text}\n`); };
async function output(name, value) {
  assert.equal(dirname(resolve(out, name)), out, 'Audit outputs must remain in the owned run directory');
  await writeFile(join(out, name), typeof value === 'string' || Buffer.isBuffer(value) ? value : `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx' });
}
async function input(path) {
  const full = resolve(root, path), rel = relative(root, full);
  assert(rel && !rel.startsWith('..') && !rel.includes(':'));
  const bytes = await readFile(full), digest = hash(bytes);
  if (tracked.has(rel)) assert.equal(tracked.get(rel).sha256, digest, `Input changed during audit: ${rel}`);
  else tracked.set(rel, { path: posix(rel), bytes: bytes.length, sha256: digest });
  return bytes;
}
async function decode(path, binary = false, expectedHash) {
  const bytes = await input(path);
  if (expectedHash) assert.equal(hash(bytes), expectedHash, `Manifest file hash mismatch: ${path}`);
  const meta = await sharp(bytes).metadata(); assert.equal(meta.format, 'png'); assert.equal(meta.pages ?? 1, 1);
  const { data, info } = await sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (!binary) return { pixels: data, width: info.width, height: info.height, channels: 4 };
  const pixels = Buffer.alloc(info.width * info.height);
  for (let i = 0; i < pixels.length; i++) {
    const v = data[i * 4];
    assert((v === 0 || v === 255) && data[i * 4 + 1] === v && data[i * 4 + 2] === v && data[i * 4 + 3] === 255,
      `Nonbinary/nonopaque/nonneutral pixel ${i} in ${path}`);
    pixels[i] = v;
  }
  return { pixels, width: info.width, height: info.height, channels: 1 };
}
const emptyBox = () => ({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
function touch(box, x, y) { box.minX = Math.min(box.minX, x); box.minY = Math.min(box.minY, y); box.maxX = Math.max(box.maxX, x); box.maxY = Math.max(box.maxY, y); }
function bbox(box) { return Number.isFinite(box.minX) ? { x: box.minX, y: box.minY, width: box.maxX - box.minX + 1, height: box.maxY - box.minY + 1, maxXInclusive: box.maxX, maxYInclusive: box.maxY } : null; }
const bucket = () => ({ count: 0, box: emptyBox() });
function add(bucket, x, y) { bucket.count++; touch(bucket.box, x, y); }
function finish(bucket) { return { count: bucket.count, bbox: bbox(bucket.box) }; }
const increment = (obj, name, value = 1) => { obj[name] = (obj[name] ?? 0) + value; };
function prepared(groups, scale) {
  return groups.map(g => {
    const polygon = g.polygon.map(([x, y]) => [x * scale, y * scale]);
    return { id: g.id, polygon, depthAnchorY: g.depthAnchorY * scale,
      left: Math.min(...polygon.map(p => p[0])), right: Math.max(...polygon.map(p => p[0])),
      top: Math.min(...polygon.map(p => p[1])), bottom: Math.max(...polygon.map(p => p[1])) };
  });
}
function nearestEdge(groups, x, y) {
  let best;
  for (const group of groups) for (let edge = 0; edge < group.polygon.length; edge++) {
    const a = group.polygon[edge], b = group.polygon[(edge + 1) % group.polygon.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / length2));
    const distance = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
    if (!best || distance < best.distance) best = { groupId: group.id, edgeIndex: edge, from: a, to: b, distance, projection: [a[0] + t * dx, a[1] + t * dy] };
  }
  return best;
}
function distribution(points) {
  const rows = {}, columns = {}, phases = {}, edges = {}, distanceBins = { '0..0.5': 0, '0.5..1': 0, '1..1.5': 0, '1.5..2': 0, '2..2.2': 0, '>2.2': 0 };
  const box = emptyBox(), distance = [];
  const runLengthRows = [];
  for (const p of points) {
    touch(box, p.x, p.y); increment(rows, p.y); increment(columns, p.x); increment(phases, `${p.x % 4},${p.y % 4}`);
    const previous = runLengthRows.at(-1);
    if (previous && previous.y === p.y && previous.xEndInclusive === p.x - 1) previous.xEndInclusive = p.x;
    else runLengthRows.push({ y: p.y, xStart: p.x, xEndInclusive: p.x });
    if (p.nearestEdge) {
      const d = p.nearestEdge.distance; distance.push(d); increment(edges, `${p.nearestEdge.groupId}:edge-${p.nearestEdge.edgeIndex}`);
      const bin = d <= .5 ? '0..0.5' : d <= 1 ? '0.5..1' : d <= 1.5 ? '1..1.5' : d <= 2 ? '1.5..2' : d <= 2.2 ? '2..2.2' : '>2.2';
      distanceBins[bin]++;
    }
  }
  // Eight-neighbour components describe distribution only; no image is created.
  const unseen = new Set(points.map(p => p.y * 4096 + p.x)), components = [];
  while (unseen.size) {
    const start = unseen.values().next().value; unseen.delete(start);
    const queue = [start], component = bucket();
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head], x = index % 4096, y = Math.floor(index / 4096); add(component, x, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= 4096 || y + dy < 0 || y + dy >= 4096) continue;
        const next = (y + dy) * 4096 + x + dx;
        if (unseen.delete(next)) queue.push(next);
      }
    }
    components.push(finish(component));
  }
  distance.sort((a, b) => a - b);
  return { count: points.length, bbox: bbox(box), rows, columns, phaseModulo4: phases, nearestEdges: edges, runLengthRows,
    connectedComponents8: components.sort((a, b) => b.count - a.count), distancePixels: distance.length ? {
      min: distance[0], max: distance.at(-1), mean: distance.reduce((s, x) => s + x, 0) / distance.length,
      p95: distance[Math.ceil(distance.length * .95) - 1], histogram: distanceBins } : null };
}

try {
  await output('stderr.txt', '');
  await log(`AUDIT ${out}`);
  const sourcePath = 'src/gameplay/level/campaign-occlusion.ts';
  const source = await input(sourcePath);
  await output('campaign-occlusion.source.ts', source);
  const sourceFile = ts.createSourceFile(sourcePath, source.toString('utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const predicate = sourceFile.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'containsPixel');
  assert(predicate, 'Actual private containsPixel function must exist');
  const transpiled = ts.transpileModule(`${source.toString('utf8')}\nexport { containsPixel as auditContainsPixel };\n`, {
    fileName: sourcePath, reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  });
  assert.equal(transpiled.diagnostics?.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  await output('campaign-occlusion.audit-runtime.mjs', transpiled.outputText);
  const { auditContainsPixel: containsPixel, extractTileOcclusion } = await import(pathToFileURL(join(out, 'campaign-occlusion.audit-runtime.mjs')).href);
  // Only the private predicate export was appended in evidence. Both algorithms are actual source code.
  const nativeRoot = 'design/validation/ink-maps-2026-11-20';
  const candidateRoot = `${nativeRoot}/candidates-2026-11-21`;
  const layoutPath = `${nativeRoot}/chapter-one-layout.json`;
  const layout = JSON.parse(await input(layoutPath));
  const manifestPath = `${candidateRoot}/chapter-one-4096-tiles/manifest.json`;
  const manifest = JSON.parse(await input(manifestPath));
  await input(`${nativeRoot}/build-validation.mjs`); // provenance read only, never execute a writer
  await input('src/scenes/campaign-map-tile-lab-scene.ts'); // documents DEV trimming; never executed
  const original = await decode(`${nativeRoot}/chapter-one-occlusion-candidate.png`, true);
  const high = await decode(`${candidateRoot}/01-blood-night_x4-occlusion-candidate.png`, true, manifest.sources.mask.sha256);
  const colourSource = await input(`${candidateRoot}/01-blood-night_x4-cpu.png`);
  assert.equal(hash(colourSource), manifest.sources.map.sha256);
  assert.deepEqual([original.width, original.height, high.width, high.height], [1024, 1024, 4096, 4096]);
  assert.deepEqual(layout.sourcePixels, { width: original.width, height: original.height });
  assert.equal(hash(high.pixels), manifest.sources.mask.pixelSha256);
  assert.deepEqual(manifest.worldBounds, layout.worldBounds);
  assert.equal(manifest.tiles.length, 16);
  const nativeGroups = prepared(layout.occlusionGroups, 1), groups = prepared(layout.occlusionGroups, 4);
  const ownersAt = (gs, x, y) => gs.filter(g => x >= g.left && x <= g.right && y >= g.top && y <= g.bottom && containsPixel(g.polygon, x, y));
  const nativeLabels = new Uint16Array(original.pixels.length);
  const native = { totalPixels: original.pixels.length, whitePixels: 0, blackPixels: 0, unassignedWhitePixels: 0, multiplyAssignedWhitePixels: 0, blackPixelsInsidePolygons: 0, rasterDifferencePixels: 0 };
  const byGroup = groups.map(g => ({ id: g.id, nativeWhitePixels: 0, polygonCenterPixels: 0, whiteMemberships: 0,
    exclusivelyOwnedWhitePixels: 0, blackPixelsInsidePolygon: 0, copiedWhiteFromNativeOwner: 0, unassignedFromNativeOwner: bucket(),
    whiteBounds: emptyBox(), blackInsideBounds: emptyBox(), perTile: {} }));
  const groupIndex = new Map(groups.map((g, i) => [g.id, i]));
  for (let i = 0; i < original.pixels.length; i++) {
    const x = i % 1024, y = Math.floor(i / 1024), owners = ownersAt(nativeGroups, x + .5, y + .5), white = original.pixels[i] === 255;
    for (const owner of owners) nativeLabels[i] |= 1 << groupIndex.get(owner.id);
    if (white) {
      native.whitePixels++;
      if (!owners.length) native.unassignedWhitePixels++;
      if (owners.length > 1) native.multiplyAssignedWhitePixels++;
      for (const owner of owners) byGroup[groupIndex.get(owner.id)].nativeWhitePixels++;
    } else { native.blackPixels++; if (owners.length) native.blackPixelsInsidePolygons++; }
    if (white !== (owners.length > 0)) native.rasterDifferencePixels++;
  }
  await log(`Native audit: ${JSON.stringify(native)}`);
  const tiles = Array.from({ length: 16 }, (_, i) => ({ id: `r${String(Math.floor(i / 4)).padStart(2, '0')}-c${String(i % 4).padStart(2, '0')}`,
    row: Math.floor(i / 4), col: i % 4, whitePixels: 0, singleOwnerWhitePixels: 0, unassignedWhite: bucket(), duplicateWhite: bucket(), blackInside: bucket(), perGroup: {} }));
  const anomalies = { unassignedWhite: [], duplicateWhite: [], blackInsidePolygons: [] };
  const totals = { totalPixels: high.pixels.length, whitePixels: 0, blackPixels: 0, singleOwnerWhitePixels: 0, unassignedWhitePixels: 0,
    multiplyAssignedWhitePixels: 0, blackPixelsInsidePolygons: 0, polygonCenterPixels: 0, nearestNeighbourMismatchPixels: 0, parentOwnerChangedWhitePixels: 0 };
  const allWhite = emptyBox();
  for (let y = 0; y < 4096; y++) for (let x = 0; x < 4096; x++) {
    const i = y * 4096 + x, white = high.pixels[i] === 255, parentX = Math.floor(x / 4), parentY = Math.floor(y / 4), pi = parentY * 1024 + parentX;
    if (high.pixels[i] !== original.pixels[pi]) totals.nearestNeighbourMismatchPixels++;
    const owners = ownersAt(groups, x + .5, y + .5), tile = tiles[Math.floor(y / 1024) * 4 + Math.floor(x / 1024)];
    if (owners.length) totals.polygonCenterPixels++;
    if (white) { totals.whitePixels++; tile.whitePixels++; touch(allWhite, x, y); }
    else totals.blackPixels++;
    for (const owner of owners) {
      const g = byGroup[groupIndex.get(owner.id)]; g.polygonCenterPixels++;
      const tileG = tile.perGroup[g.id] ??= { whiteMemberships: 0, exclusiveWhite: 0, blackInside: 0, unassignedFromNativeOwner: 0 };
      const groupTile = g.perTile[tile.id] ??= { whiteMemberships: 0, exclusiveWhite: 0, blackInside: 0, unassignedFromNativeOwner: 0 };
      if (white) { g.whiteMemberships++; tileG.whiteMemberships++; groupTile.whiteMemberships++; touch(g.whiteBounds, x, y); }
      else { g.blackPixelsInsidePolygon++; tileG.blackInside++; groupTile.blackInside++; touch(g.blackInsideBounds, x, y); }
      if (white && owners.length === 1) { g.exclusivelyOwnedWhitePixels++; tileG.exclusiveWhite++; groupTile.exclusiveWhite++; }
    }
    if (white && owners.length === 1) { totals.singleOwnerWhitePixels++; tile.singleOwnerWhitePixels++; }
    let parentOwners;
    if (white || owners.length) parentOwners = nativeGroups.filter((_, j) => nativeLabels[pi] & (1 << j));
    if (white) for (const owner of parentOwners) byGroup[groupIndex.get(owner.id)].copiedWhiteFromNativeOwner++;
    if (white && owners.length === 1 && !parentOwners.some(g => g.id === owners[0].id)) totals.parentOwnerChangedWhitePixels++;
    const category = white && owners.length === 0 ? 'unassignedWhite' : white && owners.length > 1 ? 'duplicateWhite' : !white && owners.length ? 'blackInsidePolygons' : null;
    if (!category) continue;
    const p = { x, y, tileId: tile.id, localX: x % 1024, localY: y % 1024, pixelCenter: [x + .5, y + .5],
      inverseMappedNativeCenter: [(x + .5) / 4, (y + .5) / 4], nearestNeighbourParent: { x: parentX, y: parentY, maskValue: original.pixels[pi],
        pixelCenter: [parentX + .5, parentY + .5], mappedCenter: [parentX * 4 + 2, parentY * 4 + 2], groupIds: parentOwners.map(g => g.id) },
      groupIds: owners.map(g => g.id), centerDeltaFromParent4K: [(x % 4) - 1.5, (y % 4) - 1.5],
      nearestEdge: nearestEdge(groups, x + .5, y + .5) };
    anomalies[category].push(p);
    if (category === 'unassignedWhite') {
      totals.unassignedWhitePixels++; add(tile.unassignedWhite, x, y);
      for (const owner of parentOwners) {
        const g = byGroup[groupIndex.get(owner.id)]; add(g.unassignedFromNativeOwner, x, y);
        (tile.perGroup[g.id] ??= { whiteMemberships: 0, exclusiveWhite: 0, blackInside: 0, unassignedFromNativeOwner: 0 }).unassignedFromNativeOwner++;
        (g.perTile[tile.id] ??= { whiteMemberships: 0, exclusiveWhite: 0, blackInside: 0, unassignedFromNativeOwner: 0 }).unassignedFromNativeOwner++;
      }
    } else if (category === 'duplicateWhite') { totals.multiplyAssignedWhitePixels++; add(tile.duplicateWhite, x, y); }
    else { totals.blackPixelsInsidePolygons++; add(tile.blackInside, x, y); }
  }
  await log(`Full 4K audit: ${JSON.stringify(totals)}`);
  const distributions = Object.fromEntries(Object.entries(anomalies).map(([name, points]) => [name, distribution(points)]));
  for (const [name, points] of Object.entries(anomalies)) await output(`${name}-coordinates.json`, { classification, coordinateConvention: 'zero-based integer pixel indices, top-left origin; pixelCenter=(x+0.5,y+0.5)', points });
  await output('coordinate-distributions.json', distributions);
  const groupStats = byGroup.map(g => ({ ...g, nativeExpandedWhiteExpectation: g.nativeWhitePixels * 16,
    unassignedFromNativeOwner: finish(g.unassignedFromNativeOwner), whiteBounds: bbox(g.whiteBounds), blackInsideBounds: bbox(g.blackInsideBounds) }));
  const tileStats = tiles.map(t => ({ ...t, unassignedWhite: finish(t.unassignedWhite), duplicateWhite: finish(t.duplicateWhite), blackInside: finish(t.blackInside) }));
  await output('group-counts.json', groupStats); await output('tile-counts.json', tileStats);
  const extractorResults = [], map = { width: 4096, height: 4096, worldBounds: manifest.worldBounds };
  let tileMaskMismatches = 0;
  for (const tile of manifest.tiles) {
    const prefix = `${candidateRoot}/chapter-one-4096-tiles`;
    const mask = await decode(`${prefix}/${tile.mask.file}`, true, tile.mask.sha256);
    const colour = await decode(`${prefix}/${tile.colour.file}`, false, tile.colour.sha256);
    assert.deepEqual([mask.width, mask.height, colour.width, colour.height], [1024, 1024, 1024, 1024]);
    for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
      if (mask.pixels[y * 1024 + x] !== high.pixels[(tile.row * 1024 + y) * 4096 + tile.col * 1024 + x]) tileMaskMismatches++;
    }
    const beforeHash = hash(mask.pixels);
    const result = { row: tile.row, col: tile.col, rawUntrimmedMask: true };
    try {
      const fragments = extractTileOcclusion(map, { ...colour, row: tile.row, col: tile.col }, { ...mask, row: tile.row, col: tile.col }, groups);
      result.status = 'PASS'; result.fragments = fragments.map(({ rgba, ...fragment }) => ({ ...fragment, rgbaSha256: hash(rgba) }));
      result.extractedWhitePixels = fragments.reduce((sum, f) => sum + f.whitePixels, 0);
      assert.equal(result.extractedWhitePixels, tileStats[tile.row * 4 + tile.col].whitePixels);
    } catch (error) { result.status = 'FAIL'; result.error = error.stack ?? String(error); }
    assert.equal(hash(mask.pixels), beforeHash, 'Actual extractor mutated the input pixels');
    const stats = tileStats[tile.row * 4 + tile.col];
    assert.equal(result.status === 'PASS', stats.unassignedWhite.count === 0 && stats.duplicateWhite.count === 0);
    extractorResults.push(result);
    await log(`RAW EXTRACT r${tile.row}c${tile.col}: ${result.status}${result.error ? ` ${result.error.split('\n')[0]}` : ` white=${result.extractedWhitePixels}`}`);
  }
  await output('raw-extractor-results.json', { classification, description: 'Unmodified actual extractTileOcclusion, real colour and original mask tiles, no DEV trimmer; FAIL results intentionally retained.', results: extractorResults });
  assert.equal(tileMaskMismatches, 0);
  assert.equal(totals.whitePixels, native.whitePixels * 16);
  assert.equal(totals.whitePixels, totals.singleOwnerWhitePixels + totals.unassignedWhitePixels + totals.multiplyAssignedWhitePixels);
  assert.equal(totals.nearestNeighbourMismatchPixels, 0);
  assert.equal(native.rasterDifferencePixels, 0);
  const rootCause = {
    actual1024MaskEqualsActualRuntimePolygonCenters: native.rasterDifferencePixels === 0,
    actual4KMaskEqualsNative4xNearestNeighbour: totals.nearestNeighbourMismatchPixels === 0,
    sampling: { parent: '(floor(x/4)+0.5, floor(y/4)+0.5)', fine: '((x+0.5)/4, (y+0.5)/4)',
      perAxisFineOffsetsNativePixels: [-.375, -.125, .125, .375], maxCenterDisplacement4KPixels: 1.5 * Math.SQRT2 },
    everyUnassignedHasExactlyOneNativeOwner: anomalies.unassignedWhite.every(p => p.nearestNeighbourParent.groupIds.length === 1),
    everyUnassignedParentWhite: anomalies.unassignedWhite.every(p => p.nearestNeighbourParent.maskValue === 255),
    everyUnassignedNearestEdgeBelongsToParentOwner: anomalies.unassignedWhite.every(p => p.nearestNeighbourParent.groupIds.includes(p.nearestEdge.groupId)),
    everyMissingInteriorHasBlackNativeParent: anomalies.blackInsidePolygons.every(p => p.nearestNeighbourParent.maskValue === 0),
    allUnassignedWithinCenterDisplacementBound: anomalies.unassignedWhite.every(p => p.nearestEdge.distance <= 1.5 * Math.SQRT2 + 1e-9),
    withinDevFringeTolerance2_2: anomalies.unassignedWhite.every(p => p.nearestEdge.distance <= 2.2),
    noEvidenceOfReconstructionOrNearestNeighbourCorruption: tileMaskMismatches === 0 && totals.nearestNeighbourMismatchPixels === 0,
    caution: 'Geometric source-sampling explanation only. Existing polygons are conservative candidate annotations, not approved art edges or production ownership.' };
  const unchanged = [];
  for (const [path, info] of tracked) {
    const after = hash(await readFile(join(root, path))); assert.equal(after, info.sha256, `Input changed: ${path}`);
    unchanged.push({ ...info, afterSha256: after, unchanged: true });
  }
  await output('input-hashes.json', unchanged);
  const audit = { schemaVersion: 1, classification, auditCompleted: true, candidateOwnershipValid: totals.unassignedWhitePixels === 0 && totals.multiplyAssignedWhitePixels === 0,
    productionAcceptance: 'not-assessed/not-approved', layout: { path: layoutPath, status: layout.status, mapId: layout.mapId, sourcePixels: layout.sourcePixels },
    candidate: { manifestPath, mapId: manifest.mapId, metadata: manifest.metadata, width: 4096, height: 4096, polygonScale: 4, worldBounds: manifest.worldBounds },
    semanticAuthority: { path: sourcePath, sha256: hash(source), predicateSha256: hash(predicate.getText(sourceFile)),
      typeScriptVersion: ts.version, sharpVersion: sharp.versions.sharp, runtimeSha256: hash(transpiled.outputText),
      method: 'Actual source transpiled with only an appended private-predicate export; actual public extractor called on all 16 original tiles.' },
    native, totals, whitePixelsBbox: bbox(allWhite), anomalySummaries: Object.fromEntries(Object.entries(distributions).map(([k, v]) => [k, { count: v.count, bbox: v.bbox, distancePixels: v.distancePixels, connectedComponents8: v.connectedComponents8.length }])),
    rootCause, tileMaskMismatches, rawExtractor: { passedTiles: extractorResults.filter(r => r.status === 'PASS').length, failedTiles: extractorResults.filter(r => r.status === 'FAIL').length },
    inputFileCount: unchanged.length, inputsUnchanged: true, outputImagesCreated: 0 };
  await output('audit.json', audit);
  await output('execution.json', { command: [process.execPath, posix(relative(root, fileURLToPath(import.meta.url)))], cwd: root,
    node: process.version, startedAt, finishedAt: new Date().toISOString(), exitCode: 0, meaning: 'audit completed, not candidate acceptance', output: out, sourceScriptSha256: hash(await readFile(fileURLToPath(import.meta.url))) });
  await log(`AUDIT COMPLETE: ${out}; candidate ownership ${audit.candidateOwnershipValid ? 'VALID' : 'FAIL'}; no images written`);
} catch (error) {
  const text = error.stack ?? String(error); console.error(text);
  await appendFile(join(out, 'stderr.txt'), `${text}\n`);
  await output('execution.json', { startedAt, finishedAt: new Date().toISOString(), exitCode: 1, error: text, output: out });
  process.exitCode = 1;
}
