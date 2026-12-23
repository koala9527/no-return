import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// This gate reads evidence. It does not grant human approval or run a game.
export const REPOSITORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0 && !/^(pending|todo|tbd|unknown|待定|待审批)$/i.test(value.trim());
const id = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const digest = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const check = (condition, message) => { if (!condition) throw new Error(message); };
const chapterNumbers = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0'));
const stages = ['M01', 'M02', 'M03', 'M04'];
const boundsKeys = ['x', 'y', 'width', 'height'];
const requiredOcclusionTypes = ['roof', 'canopy', 'wall-edge'];
const routeKinds = ['main', 'branch-return', 'building', 'exit', 'checkpoint'];
export const CLI_USAGE = 'Usage: node tools/campaign-production-gate.mjs check --manifest FILE [--root REPOSITORY]\nJSON stdout; exit 0 = production passed, 1 = production waiting, 2 = input/CLI error. Read-only; C03 is deferred.';

function bounds(value) {
  return object(value) && boundsKeys.every(k => Number.isSafeInteger(value[k]))
    && value.width > 0 && value.height > 0
    && Number.isSafeInteger(value.x + value.width) && Number.isSafeInteger(value.y + value.height);
}

function bindingOf(review) {
  return { chapterId: review?.chapterId, mapId: review?.mapId, sourceSha256: review?.source?.sha256, worldBounds: review?.worldBounds };
}

function sameBinding(actual, expected) {
  check(object(actual), 'Missing binding');
  for (const [key, value] of Object.entries(expected)) {
    if (key === 'worldBounds') {
      check(bounds(actual[key]) && bounds(value) && boundsKeys.every(k => actual[key][k] === value[k]), 'Stale or mismatched binding.worldBounds');
    } else {
      check(value !== undefined && value !== null && actual[key] === value, `Stale or mismatched binding.${key}`);
    }
  }
}

function dateTime(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value));
}

function record(value, kind, status = 'production') {
  check(object(value) && value.schemaVersion === 1 && value.kind === kind, `Expected schemaVersion 1 ${kind} record`);
  check(value.status === status, `${kind}.status must be ${status}; pending/candidate/experimental records cannot pass`);
}

function uniqueIds(values, label) {
  check(Array.isArray(values) && values.length > 0 && values.every(id), `${label} must be a nonempty stable-ID array`);
  check(new Set(values).size === values.length, `${label} contains duplicate IDs`);
}

/** Paths are repository relative, including references nested in evidence JSON. */
async function reader(root) {
  root = await realpath(root);
  const cache = new Map();
  async function pathFor(path) {
    check(typeof path === 'string' && path.length > 0 && !path.includes('\\') && !path.includes(':') && !isAbsolute(path)
      && path.split('/').every(part => part && part !== '.' && part !== '..'), 'Evidence path must be a safe repository-relative path');
    const absolute = await realpath(resolve(root, path));
    const rel = relative(root, absolute);
    check(rel && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel), 'Evidence path escapes repository (including symlinks)');
    return absolute;
  }
  async function artifact(ref) {
    check(object(ref) && digest(ref.sha256), 'Missing artifact reference or lowercase SHA-256 (pending is not evidence)');
    const absolute = await pathFor(ref.path);
    let bytes = cache.get(absolute);
    if (!bytes) { bytes = await readFile(absolute); cache.set(absolute, bytes); }
    check(sha256(bytes) === ref.sha256, `SHA-256 mismatch: ${ref.path}`);
    check(bytes.length > 0, `Empty evidence: ${ref.path}`);
    return { bytes, absolute };
  }
  async function json(ref) { return JSON.parse((await artifact(ref)).bytes.toString('utf8')); }
  return { artifact, json, pathFor };
}

/** A structurally valid attestation still needs a trusted human origin; hashes are not signatures. */
async function approval(read, ref, role, binding, scopes, now) {
  const doc = await read.json(ref);
  record(doc, 'campaign-approval', 'approved');
  sameBinding(doc.binding, binding);
  check(doc.role === role && doc.reviewer?.type === 'human' && text(doc.reviewer.id), `Expected a real human ${role} approval`);
  check(dateTime(doc.approvedAt) && Date.parse(doc.approvedAt) <= now, 'Approval time must be recorded and not in the future');
  check(Array.isArray(doc.scopes) && scopes.every(scope => doc.scopes.includes(scope)), `Approval must cover ${scopes.join(', ')}`);
  check(doc.origin?.kind === (role === 'user' ? 'user-message' : 'art-review') && text(doc.origin.locator), 'Missing original user/art approval source locator');
  await read.artifact(doc.origin.record);
}

async function image(read, ref, pixels = false, mask = false) {
  const { bytes } = await read.artifact(ref);
  const { default: sharp } = await import('sharp');
  const metadata = await sharp(bytes).metadata();
  check(metadata.format === 'png' && (metadata.pages ?? 1) === 1, 'Source must be a single lossless PNG');
  if (!pixels) return metadata;
  const raw = await sharp(bytes).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  let decoded = raw;
  if (mask) {
    decoded = Buffer.alloc(metadata.width * metadata.height);
    for (let i = 0; i < decoded.length; i++) {
      const offset = i * 4, value = raw[offset];
      check((value === 0 || value === 255) && raw[offset + 1] === value && raw[offset + 2] === value && raw[offset + 3] === 255, `Source mask contains a nonbinary/coloured/transparent pixel at ${i}`);
      decoded[i] = value;
    }
  }
  return { ...metadata, pixelSha256: sha256(decoded), pixels: decoded };
}

// Pixel bounds are half-open rectangles. Counting box coverage is only an exact
// ownership proof when the producer explicitly uses mask-intersect-pixel-bounds.
// A polygon's bounding box alone cannot prove polygon membership or overlap.
function maskCoverage(mask, groups) {
  const owners = new Uint8Array(mask.width * mask.height);
  for (const { pixelBounds: b } of groups) {
    for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) {
      const i = y * mask.width + x;
      if (mask.pixels[i] === 255) owners[i] = Math.min(2, owners[i] + 1);
    }
  }
  const result = { whitePixels: 0, outsideAllBoundsWhitePixels: 0, multipleBoundsWhitePixels: 0 };
  for (let i = 0; i < owners.length; i++) {
    if (mask.pixels[i] !== 255) continue;
    result.whitePixels++;
    if (owners[i] === 0) result.outsideAllBoundsWhitePixels++;
    if (owners[i] > 1) result.multipleBoundsWhitePixels++;
  }
  return result;
}

// Keep this half-open even/odd expression identical to containsPixel in
// src/gameplay/level/campaign-occlusion.ts. Tests execute that TS extractor as
// an independent oracle; no epsilon, edge dilation, fringe trimming or resizing.
function polygonContainsPixel(polygon, x, y) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Technical audit only: returns exact counts, including invalid ownership.
 * Input is the original one-channel binary Uint8Array/Uint8ClampedArray mask
 * (including Buffer) and mother-image pixel polygons.
 * Supplied pixelBounds are NOT membership data; derive bounds from vertices.
 * depthAnchorY is intentionally irrelevant here (gate checks world Y separately).
 */
export function analyzePolygonMaskOwnership(mask, groups) {
  check(mask && [mask.width, mask.height].every(n => Number.isSafeInteger(n) && n > 0 && n % 4 === 0), 'Map pixel dimensions must be positive integers divisible by 4');
  const size = mask.width * mask.height;
  check(Number.isSafeInteger(size) && (mask.pixels instanceof Uint8Array || mask.pixels instanceof Uint8ClampedArray)
    && mask.pixels.length === size, 'Invalid single-channel mask byte length or encoding');
  check(Array.isArray(groups), 'Missing polygon groups');
  uniqueIds(groups.map(group => group?.id), 'polygon group IDs');
  const prepared = groups.map(group => {
    const polygon = group.polygon;
    check(Array.isArray(polygon) && polygon.length >= 3, `Degenerate polygon: ${group.id}`);
    let left = mask.width, top = mask.height, right = 0, bottom = 0, area2 = 0;
    for (const point of polygon) {
      check(Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
        && point[0] >= 0 && point[0] <= mask.width && point[1] >= 0 && point[1] <= mask.height, `Polygon vertex invalid or outside mother image: ${group.id}`);
      left = Math.min(left, point[0]); top = Math.min(top, point[1]);
      right = Math.max(right, point[0]); bottom = Math.max(bottom, point[1]);
    }
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [x, y] = polygon[i], [px, py] = polygon[j];
      area2 += px * y - x * py;
    }
    check(Number.isFinite(area2) && area2 !== 0, `Degenerate polygon: ${group.id}`);
    return { group, left, top, right, bottom };
  });
  const owners = new Uint8Array(size);
  const result = { whitePixels: 0, unassignedWhitePixels: 0, multiplyAssignedWhitePixels: 0,
    groupWhitePixels: {}, unassignedExamples: [], multiplyAssignedExamples: [] };
  for (let i = 0; i < size; i++) {
    const value = mask.pixels[i];
    check(value === 0 || value === 255, `Non-binary mask pixel (${i % mask.width}, ${Math.floor(i / mask.width)}): ${value}`);
    if (value === 255) result.whitePixels++;
  }
  for (const { group, left, top, right, bottom } of prepared) {
    let count = 0;
    // Inclusive bbox centre test mirrors the runtime's fast rejection; the
    // polygon test alone decides which shared edge owns the pixel.
    const minX = Math.max(0, Math.ceil(left - 0.5)), maxX = Math.min(mask.width - 1, Math.floor(right - 0.5));
    const minY = Math.max(0, Math.ceil(top - 0.5)), maxY = Math.min(mask.height - 1, Math.floor(bottom - 0.5));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const i = y * mask.width + x;
      if (mask.pixels[i] !== 255 || !polygonContainsPixel(group.polygon, x + 0.5, y + 0.5)) continue;
      owners[i] = Math.min(2, owners[i] + 1);
      count++;
    }
    result.groupWhitePixels[group.id] = count;
  }
  for (let i = 0; i < size; i++) {
    if (mask.pixels[i] !== 255 || owners[i] === 1) continue;
    const example = [i % mask.width, Math.floor(i / mask.width)];
    if (owners[i] === 0) {
      result.unassignedWhitePixels++;
      if (result.unassignedExamples.length < 8) result.unassignedExamples.push(example);
    } else {
      result.multiplyAssignedWhitePixels++;
      if (result.multiplyAssignedExamples.length < 8) result.multiplyAssignedExamples.push(example);
    }
  }
  return result;
}

function interval(execution, now) {
  check(dateTime(execution?.startedAt) && dateTime(execution?.finishedAt), 'Missing wall-clock start/finish timestamps with timezone');
  const start = Date.parse(execution.startedAt), finish = Date.parse(execution.finishedAt);
  check(finish > start && finish <= now && execution.wallClockMs === finish - start, 'Invalid/reversed/future wall-clock interval or duration mismatch');
  check(execution.exitCode === 0, 'Execution exitCode must be recorded as numeric 0');
}

/** M01-M04 only. C03 player recruitment is intentionally not part of this decision. */
export async function evaluateProductionGate(manifest, { root = REPOSITORY_ROOT, now = Date.now() } = {}) {
  const read = await reader(resolve(root));
  const issues = [];
  const technical = { status: 'not-run', verifier: 'tools/map-pipeline.mjs#verifyMap' };
  const maskOwnership = { status: 'not-run' };
  const attempt = async (stage, code, path, fn) => {
    try { return await fn(); } catch (error) { issues.push({ stage, code, path, message: error.message }); return undefined; }
  };
  const m = object(manifest) ? manifest : {};
  await attempt('M01', 'MANIFEST', '$', () => {
    check(m.schemaVersion === 1 && m.kind === 'campaign-production-gate', 'Expected schemaVersion 1 campaign-production-gate manifest');
    check(m.status === 'ready', 'Manifest status must be ready; pending cannot pass');
  });
  const index = await attempt('M01', 'CANDIDATE_INDEX', 'candidateIndex', async () => {
    const doc = await read.json(m.candidateIndex);
    check(doc.schemaVersion === 1 && doc.requiredMaps === 10 && Array.isArray(doc.candidates) && doc.candidates.length === 10, 'Candidate index must cover exactly ten maps');
    check(chapterNumbers.every(number => doc.candidates.filter(c => c?.chapterId === number).length === 1), 'Candidate index must contain chapters 01-10 once each');
    await read.pathFor(m.candidateRoot);
    return doc;
  });
  const reviews = Array.isArray(m.reviews) ? m.reviews : [];
  await attempt('M01', 'REVIEW_COVERAGE', 'reviews', () => {
    check(reviews.length === 10 && chapterNumbers.every(number => reviews.filter(r => r?.candidateChapterId === number).length === 1), 'Require exactly one current review for each candidate chapter 01-10');
    uniqueIds(reviews.map(r => r?.chapterId), 'review chapterIds');
    uniqueIds(reviews.map(r => r?.mapId), 'review mapIds');
  });
  for (const [i, review] of reviews.entries()) {
    const path = `reviews[${i}]`, binding = bindingOf(review);
    await attempt('M01', 'REVIEW_SOURCE', path, async () => {
      check(object(review) && review.status === 'ready' && id(review.chapterId) && id(review.mapId) && bounds(review.worldBounds), 'Review requires ready status, stable chapter/map IDs and locked integer world bounds');
      const candidate = index?.candidates.find(c => c.chapterId === review.candidateChapterId);
      check(candidate && candidate.sha256 === review.source?.sha256, 'Review source differs from the selected candidate index');
      check(review.source.path === `${m.candidateRoot}/${candidate.projectFile}`, 'Review must reference the selected candidate path');
      const meta = await image(read, review.source);
      const bytes = (await read.artifact(review.source)).bytes;
      check(meta.width === candidate.width && meta.height === candidate.height && bytes.length === candidate.bytes, 'Selected candidate dimensions/bytes differ from index');
    });
    for (const role of ['user', 'art']) await attempt('M01', 'REVIEW_APPROVAL', `${path}.approvals.${role}`, () =>
      approval(read, review?.approvals?.[role], role, binding, ['source-style', 'world-layout'], now));
  }

  const p = object(m.pilot) ? m.pilot : {};
  const pilotReview = reviews.find(r => r?.candidateChapterId === p.candidateChapterId);
  const base = bindingOf(pilotReview);
  const source = pilotReview?.source;
  await attempt('M02', 'PILOT_IDENTITY', 'pilot', () => {
    check(p.candidateChapterId === '01' && pilotReview && p.status === 'ready', 'M02-M04 require the ready chapter-01 pilot');
    sameBinding(p.binding, base);
  });
  const hdBinding = { ...base, highResolutionSha256: p.highResolution?.image?.sha256 };
  const dataBinding = { ...hdBinding, maskSha256: p.mask?.image?.sha256, occlusionGroupsSha256: p.mask?.groups?.sha256 };
  const assetBinding = { ...dataBinding, tilesManifestSha256: p.tiles?.manifest?.sha256,
    collisionSha256: p.collision?.sha256, spawnSha256: p.spawns?.sha256 };
  const bundle = { ...assetBinding, runtimeBuildSha256: p.runtime?.build?.sha256, runtimePlanSha256: p.runtime?.plan?.sha256 };

  await attempt('M02', 'HIGH_RESOLUTION', 'pilot.highResolution', async () => {
    const doc = await read.json(p.highResolution?.provenance);
    record(doc, 'high-resolution-provenance');
    sameBinding(doc.binding, hdBinding);
    check(['model-super-resolution', 'manual-detailing'].includes(doc.method), 'High resolution requires real model super-resolution or manual detailing, not interpolation');
    check(text(doc.tool?.name) && text(doc.tool?.version) && text(doc.execution?.command), 'Missing high-resolution tool/version/command');
    interval(doc.execution, now);
    await read.artifact(doc.execution.log);
    await read.artifact(doc.license);
    if (doc.method === 'model-super-resolution') check(text(doc.model?.name) && digest(doc.model?.sha256), 'Model name and weights SHA-256 are required');
    const original = await image(read, source), high = await image(read, p.highResolution.image);
    check(high.width > original.width && high.height > original.height && high.width * original.height === high.height * original.width, 'High-resolution image must enlarge both axes without changing aspect ratio');
  });

  let tileManifest;
  await attempt('M03', 'TILE_VERIFY', 'pilot.tiles.manifest', async () => {
    try {
      const artifact = await read.artifact(p.tiles?.manifest);
      check(artifact.absolute.endsWith(`${sep}manifest.json`), 'Tile manifest filename must be manifest.json');
      const { verifyMap } = await import('./map-pipeline.mjs');
      technical.result = await verifyMap(dirname(artifact.absolute));
      technical.status = 'passed';
      tileManifest = JSON.parse(artifact.bytes.toString('utf8'));
    } catch (error) { technical.status = 'failed'; technical.message = error.message; throw error; }
  });
  await attempt('M03', 'TILE_BINDING', 'pilot.tiles', async () => {
    check(tileManifest, 'No verified tile manifest');
    check(tileManifest.chapterId === base.chapterId && tileManifest.mapId === base.mapId, 'Tile chapter/map identity mismatch');
    sameBinding({ ...base, worldBounds: tileManifest.worldBounds }, base);
    check(tileManifest.sources.map.sha256 === p.highResolution?.image?.sha256 && tileManifest.sources.mask.sha256 === p.mask?.image?.sha256, 'Tile source hashes differ from the declared high-resolution image/mask');
    // verifyMap proves reconstruction against manifest pixels; also bind those pixels to actual source files.
    for (const [kind, ref] of [['map', p.highResolution.image], ['mask', p.mask.image]]) {
      const actual = await image(read, ref, true, kind === 'mask');
      check(actual.width === tileManifest.width && actual.height === tileManifest.height && actual.pixelSha256 === tileManifest.sources[kind].pixelSha256, `Actual ${kind} source pixels differ from verified tiles`);
    }
    const meta = tileManifest.metadata;
    check(meta?.purpose === 'production' && meta.notFinal === false && meta.userApproval === 'approved'
      && meta.maskMethod === 'pixel-authored' && meta.collisionStatus === 'production' && meta.spawnStatus === 'production', 'Tile metadata still describes candidate, pending, nearest-neighbour or non-production assets');
  });

  const groups = await attempt('M03', 'MASK_PROVENANCE', 'pilot.mask', async () => {
    const doc = await read.json(p.mask?.provenance);
    record(doc, 'mask-provenance');
    sameBinding(doc.binding, dataBinding);
    check(doc.method === 'pixel-authored' && doc.resampling === 'none' && doc.unassignedWhitePixels === 0, 'Mask must be authored at final pixels with no resampling and no unassigned white pixels');
    await read.artifact(doc.sourceRecord);
    const groupDoc = await read.json(p.mask?.groups);
    record(groupDoc, 'occlusion-groups');
    sameBinding(groupDoc.binding, { ...hdBinding, maskSha256: p.mask?.image?.sha256 });
    check(Array.isArray(groupDoc.groups), 'Missing occlusion groups');
    uniqueIds(groupDoc.groups.map(g => g?.id), 'occlusion group IDs');
    const dimensions = await image(read, p.mask.image, true, true);
    const polygonOwnership = groupDoc.ownership?.kind === 'mask-intersect-polygons';
    for (const group of groupDoc.groups) {
      check(id(group.type), 'Occlusion group type must be a stable ID');
      if (!polygonOwnership) check(bounds(group.pixelBounds) && group.pixelBounds.x >= 0 && group.pixelBounds.y >= 0
        && group.pixelBounds.x + group.pixelBounds.width <= dimensions.width && group.pixelBounds.y + group.pixelBounds.height <= dimensions.height, 'Occlusion group pixel bounds are invalid');
      // Sorting boundary, not a traversable point: runtime pixel Y accepts
      // both 0 and imageHeight, mapping to the closed world-Y interval.
      check(bounds(base.worldBounds) && Number.isFinite(group.depthAnchorY) && group.depthAnchorY >= base.worldBounds.y
        && group.depthAnchorY <= base.worldBounds.y + base.worldBounds.height, 'Occlusion depth anchor is outside world bounds');
    }
    check(requiredOcclusionTypes.every(type => groupDoc.groups.some(g => g.type === type)), 'Pilot must cover roof, canopy and wall-edge groups');
    if (polygonOwnership) {
      Object.assign(maskOwnership, { status: 'waiting', semantics: groupDoc.ownership.kind });
      Object.assign(maskOwnership, analyzePolygonMaskOwnership(dimensions, groupDoc.groups));
      check(maskOwnership.unassignedWhitePixels === 0, `${maskOwnership.unassignedWhitePixels} unassigned white pixels under mask-intersect-polygons semantics`);
      check(maskOwnership.multiplyAssignedWhitePixels === 0, `${maskOwnership.multiplyAssignedWhitePixels} multiply assigned white pixels under mask-intersect-polygons semantics`);
      maskOwnership.status = 'passed';
      return groupDoc.groups;
    }
    Object.assign(maskOwnership, { status: 'waiting', semantics: groupDoc.ownership?.kind ?? null }, maskCoverage(dimensions, groupDoc.groups));
    check(maskOwnership.outsideAllBoundsWhitePixels === 0, `${maskOwnership.outsideAllBoundsWhitePixels} unassigned white pixels lie outside every group pixelBounds`);
    check(groupDoc.ownership?.kind === 'mask-intersect-pixel-bounds', 'Exact mask ownership semantics required: mask-intersect-pixel-bounds or mask-intersect-polygons; bounding boxes alone cannot certify polygon/fragment ownership');
    Object.assign(maskOwnership, { unassignedWhitePixels: maskOwnership.outsideAllBoundsWhitePixels,
      multiplyAssignedWhitePixels: maskOwnership.multipleBoundsWhitePixels });
    check(maskOwnership.multiplyAssignedWhitePixels === 0, `${maskOwnership.multiplyAssignedWhitePixels} multiply assigned white pixels under mask-intersect-pixel-bounds semantics`);
    maskOwnership.status = 'passed';
    return groupDoc.groups;
  });

  for (const [key, kind] of [['collision', 'collision-data'], ['spawns', 'spawn-data']]) {
    await attempt('M03', 'INDEPENDENT_DATA', `pilot.${key}`, async () => {
      const doc = await read.json(p[key]);
      record(doc, kind);
      sameBinding(doc.binding, hdBinding);
      check(doc.derivation === 'independent-world-data' && doc.derivedFromMask === false && object(doc.data) && Object.keys(doc.data).length > 0, `${kind} must contain independent world data, not mask-derived data`);
      await read.artifact(doc.sourceRecord);
    });
  }
  for (const role of ['user', 'art']) await attempt('M03', 'PRODUCTION_APPROVAL', `pilot.approvals.${role}`, () =>
    approval(read, p.approvals?.[role], role, assetBinding, ['high-resolution-detail', 'mask-edges', 'independent-data'], now));

  const plan = await attempt('M04', 'RUNTIME_PLAN', 'pilot.runtime.plan', async () => {
    await read.artifact(p.runtime?.build);
    const doc = await read.json(p.runtime?.plan);
    record(doc, 'runtime-plan');
    const { runtimePlanSha256: unused, ...planBinding } = bundle;
    sameBinding(doc.binding, planBinding);
    check(Array.isArray(doc.routes) && doc.routes.length > 0, 'Missing runtime routes');
    uniqueIds(doc.routes.map(r => r?.id), 'runtime route IDs');
    check(doc.routes.every(r => routeKinds.includes(r.kind)) && routeKinds.every(kind => doc.routes.some(r => r.kind === kind)), `Runtime plan must cover ${routeKinds.join(', ')}`);
    uniqueIds(doc.collisionCaseIds, 'collision case IDs');
    uniqueIds(doc.dynamicCaseIds, 'dynamic retry case IDs');
    check(groups, 'Runtime coverage requires validated occlusion groups');
    return doc;
  });
  const required = new Set(['traversal:horizontal', 'traversal:vertical', 'dual-actor:front-to-back', 'dual-actor:back-to-front', 'render:seams', 'render:unoccluded', 'render:mask-ownership']);
  for (const type of new Set((groups ?? []).map(g => g.type))) {
    required.add(`occlusion:${type}:front-to-back`); required.add(`occlusion:${type}:back-to-front`);
  }
  for (const route of plan?.routes ?? []) required.add(`route:${route.id}`);
  for (const caseId of plan?.collisionCaseIds ?? []) required.add(`collision:${caseId}`);
  for (const caseId of plan?.dynamicCaseIds ?? []) { required.add(`dynamic:${caseId}:transition`); required.add(`dynamic:${caseId}:retry`); }
  const covered = new Set();
  await attempt('M04', 'RUNTIME_REPORTS', 'pilot.runtime.reports', () => {
    check(Array.isArray(p.runtime?.reports) && p.runtime.reports.length > 0, 'At least one production runtime report is required');
  });
  for (const [i, ref] of (Array.isArray(p.runtime?.reports) ? p.runtime.reports : []).entries()) {
    await attempt('M04', 'RUNTIME_REPORT', `pilot.runtime.reports[${i}]`, async () => {
      const doc = await read.json(ref);
      record(doc, 'campaign-runtime-report', 'passed');
      sameBinding(doc.binding, bundle);
      check(doc.classification === 'production' && doc.scene?.kind === 'production' && id(doc.scene.id) && text(doc.scene.entrypoint)
        && !/campaign(?:Tile)?Lab|graybox|experiment|candidate/i.test(`${doc.scene.id} ${doc.scene.entrypoint}`), 'Experimental/dev/graybox/candidate reports cannot certify production');
      // Match src/main.ts: URLSearchParams decodes both names and values, and get
      // selects the first value. A regex over the original URL misses %63ampaignLab.
      const entrypoint = new URL(doc.scene.entrypoint);
      check(!['campaignTileLab', 'campaignLab'].some(key => entrypoint.searchParams.get(key) === '1'), 'Experimental/dev lab query parameters cannot certify production');
      check(doc.execution?.mode === 'real-input' && ['isolated-browser', 'manual'].includes(doc.execution.runner), 'Runtime must record real input, not a simulation/unit test');
      interval(doc.execution, now);
      await read.artifact(doc.execution.log);
      check(Array.isArray(doc.diagnostics) && doc.diagnostics.length === 0, 'Runtime diagnostics must be recorded and empty');
      check(Array.isArray(doc.checks) && doc.checks.length > 0 && new Set(doc.checks.map(c => c?.id)).size === doc.checks.length, 'Runtime checks are missing or duplicated');
      const accepted = [];
      for (const c of doc.checks) {
        check(text(c?.id) && c.status === 'passed' && object(c.observed) && Object.keys(c.observed).length > 0, 'Every supplied runtime check must have passed with observations; pending/failed checks cannot be hidden');
        check(Array.isArray(c.evidence) && c.evidence.length > 0, `Missing evidence for ${c.id}`);
        for (const evidence of c.evidence) await read.artifact(evidence);
        if (c.id.startsWith('dual-actor:')) {
          check(Array.isArray(c.actors) && c.actors.length >= 2 && c.actors.some(a => a?.kind === 'player')
            && c.actors.every(a => ['player', 'boss', 'npc'].includes(a?.kind)), 'Dual-actor checks need a player and another independently rendered actor');
          uniqueIds(c.actors.map(a => a?.id), 'runtime actor IDs');
        }
        accepted.push(c.id);
      }
      for (const key of accepted) covered.add(key);
    });
  }
  await attempt('M04', 'RUNTIME_COVERAGE', 'pilot.runtime', () => {
    const missing = [...required].filter(key => !covered.has(key));
    check(plan && missing.length === 0, `Incomplete production runtime coverage: ${missing.join(', ') || 'validated plan required'}`);
  });
  const milestoneResults = {};
  for (const [i, stage] of stages.entries()) {
    const ownIssues = issues.filter(issue => issue.stage === stage);
    const dependencies = stages.slice(0, i).filter(s => milestoneResults[s].status !== 'passed');
    milestoneResults[stage] = { status: ownIssues.length === 0 && dependencies.length === 0 ? 'passed' : 'waiting', issues: ownIssues, waitingFor: dependencies };
  }
  return { schemaVersion: 1, kind: 'campaign-production-gate-report', technical, maskOwnership,
    production: { status: issues.length === 0 ? 'passed' : 'waiting', passed: issues.length === 0 }, milestones: milestoneResults,
    runtimeCoverage: { required: [...required].sort(), covered: [...covered].sort() }, issues,
    c03: { status: 'deferred', blocksM01M04: false, minimumRealFirstTimePlayers: 5, validation: 'Not implemented here: require real first-time humans, unique participant identities, wall-clock and gameplay timings; agents/scripts are ineligible.' } };
}

export async function checkManifest(file, options = {}) {
  return evaluateProductionGate(JSON.parse(await readFile(file, 'utf8')), options);
}

function parseArgs(args) {
  check(args.shift() === 'check', CLI_USAGE);
  const values = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    check(['--manifest', '--root'].includes(key) && values[key] === undefined, `Unknown or duplicate argument: ${key}`);
    check(args[i + 1] && !args[i + 1].startsWith('--'), `Missing value for ${key}`);
    values[key] = args[i + 1];
  }
  check(values['--manifest'], CLI_USAGE);
  return { file: values['--manifest'], options: { root: values['--root'] ?? REPOSITORY_ROOT } };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--help') console.log(CLI_USAGE);
    else {
      const { file, options } = parseArgs(args);
      const report = await checkManifest(file, options);
      console.log(JSON.stringify(report, null, 2));
      process.exitCode = report.production.passed ? 0 : 1;
    }
  } catch (error) {
    console.log(JSON.stringify({ schemaVersion: 1, kind: 'campaign-production-gate-error', production: { status: 'waiting', passed: false }, error: error.message }, null, 2));
    process.exitCode = 2;
  }
}
