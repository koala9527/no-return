import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Review artifact only. No source image is changed and no approval is inferred.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'tasks/campaign-refactor/review-2026-11-28');
const assetRoot = 'design/validation/ink-maps-2026-11-20';
const evidenceRoot = 'tasks/campaign-refactor/evidence/2026-11-28';
const readJson = async path => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const escapeHtml = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const url = path => relative(output, resolve(root, path)).replaceAll('\\', '/');
const index = await readJson('tasks/campaign-refactor/evidence/2026-11-21/map-candidate-review-2026-11-21.json');
const chapterOne = await readJson('tasks/campaign-refactor/evidence/2026-11-28/visual-review-01.json');
const independentReview = await readJson('tasks/campaign-refactor/evidence/2026-11-28/visual-review-02-10.json');
// Discover only complete, canonically named result records, never request/attempt files.
// Version order is numeric; regression candidates stay in the packet.
const evidenceFiles = new Set((await readdir(resolve(root, evidenceRoot), { withFileTypes: true }))
  .filter(entry => entry.isFile()).map(entry => entry.name));
const revisionRecords = [{ number: 2, path: `${evidenceRoot}/imagegen-user-retry-success-01.json` }];
for (const name of evidenceFiles) {
  const match = /^blood-night-v([1-9]\d*)-result\.json$/.exec(name);
  if (!match) continue;
  const number = Number(match[1]);
  if (!Number.isSafeInteger(number) || number < 3) continue;
  revisionRecords.push({ number, path: `${evidenceRoot}/${name}` });
}
revisionRecords.sort((a, b) => a.number - b.number);
for (const entry of revisionRecords) {
  Object.assign(entry, { chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-28', reviewRoot: evidenceRoot });
}
revisionRecords.push({ number: 13, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v13-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 14, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v14-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 15, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v15-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 16, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v16-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 17, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v17-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 18, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v18-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 19, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/blood-night-v19-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });
revisionRecords.push({ number: 20, chapterId: '01', title: '血夜', slug: 'blood-night', assetDate: '2026-12-01',
  path: 'tasks/campaign-refactor/evidence/2026-12-01/blood-night-v20-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-12-01' });
revisionRecords.push({ number: 3, chapterId: '05', title: '皇城', slug: 'imperial-city', assetDate: '2026-11-29',
  path: 'tasks/campaign-refactor/evidence/2026-11-29/imperial-city-v3-result.json',
  reviewRoot: 'tasks/campaign-refactor/evidence/2026-11-29' });

async function verifiedRevisionImage(source, sha256, record, expectedFormat) {
  if (typeof source !== 'string' || !source.startsWith(`${assetRoot}/revisions-`)
    || !/^revisions-\d{4}-\d{2}-\d{2}\/[^/]+\.(png|jpeg)$/.test(source.slice(assetRoot.length + 1))
    || source.includes('\\') || source.includes(':') || source.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Revision image must use a repository-relative revision path: ${source}`);
  }
  if (!/^[0-9a-f]{64}$/.test(sha256 ?? '') || !Number.isSafeInteger(record.width) || record.width <= 0
    || !Number.isSafeInteger(record.height) || record.height <= 0) throw new Error(`Missing revision hash/dimensions: ${source}`);
  const bytes = await readFile(resolve(root, source));
  const meta = await sharp(bytes).metadata();
  if (digest(bytes) !== sha256 || meta.width !== record.width || meta.height !== record.height
    || (meta.pages ?? 1) !== 1 || !['png', 'jpeg'].includes(meta.format)
    || (expectedFormat && meta.format !== expectedFormat)) throw new Error(`Revision differs from its source record: ${source}`);
  return { source, sha256: digest(bytes), width: meta.width, height: meta.height, bytes: bytes.length, format: meta.format };
}

const revisions = [];
const layoutProposals = new Map();
for (const { number, path, chapterId, title, slug, assetDate, reviewRoot } of revisionRecords) {
  const version = `v${number}`;
  const legacyV2 = chapterId === '01' && number === 2;
  const recordBytes = await readFile(resolve(root, path));
  const record = JSON.parse(recordBytes.toString('utf8'));
  if (record.schemaVersion !== 1 || (!legacyV2 && record.version !== version)
    || (record.chapterId !== undefined && record.chapterId !== chapterId)
    || (legacyV2 ? record.status : record.serviceResult) !== 'SUCCEEDED') {
    throw new Error(`Revision version/status does not match ${path}`);
  }
  const source = legacyV2 ? record.reviewPng : record.source;
  if (source !== `${assetRoot}/revisions-${assetDate}/${chapterId}-${slug}-${version}.png`) {
    throw new Error(`Revision source/version mismatch: ${path}`);
  }
  const image = await verifiedRevisionImage(source, legacyV2 ? record.reviewPngSha256 : record.sha256, record, 'png');
  const originalSource = legacyV2 ? record.output : record.original;
  const originalStem = `${assetRoot}/revisions-${assetDate}/${chapterId}-${slug}-${version}`;
  // JPEG originals (including legacy v2) must belong to this same revision as the review PNG.
  if (originalSource !== `${originalStem}.png` && originalSource !== `${originalStem}.jpeg`) {
    throw new Error(`Revision original/chapter/version/date mismatch: ${path}`);
  }
  const original = await verifiedRevisionImage(originalSource,
    legacyV2 ? record.sha256 : record.originalSha256, record, legacyV2 ? record.format : record.originalFormat);
  // The v4/v5 report explicitly includes a separately written v6 comparison.
  const reviewName = chapterId === '01' && [4, 5, 6].includes(number)
    ? 'visual-review-01-v4-v5-independent.md' : `visual-review-${chapterId}-${version}-independent.md`;
  const localEvidenceFiles = reviewRoot === evidenceRoot ? evidenceFiles
    : new Set((await readdir(resolve(root, reviewRoot), { withFileTypes: true })).filter(e => e.isFile()).map(e => e.name));
  let independentAgentReview = null;
  if (localEvidenceFiles.has(reviewName)) {
    const reviewPath = `${reviewRoot}/${reviewName}`;
    const bytes = await readFile(resolve(root, reviewPath));
    independentAgentReview = { source: reviewPath, sha256: digest(bytes), text: bytes.toString('utf8') };
  }
  let layoutReview = null;
  const layoutBase = `${slug}-${version}-layout-review`;
  const layoutSuffix = localEvidenceFiles.has(`${layoutBase}-r2.json`) || localEvidenceFiles.has(`${layoutBase}-r2.md`) ? '-r2' : '';
  const layoutJsonName = `${layoutBase}${layoutSuffix}.json`;
  const layoutMdName = `${layoutBase}${layoutSuffix}.md`;
  if (localEvidenceFiles.has(layoutJsonName) || localEvidenceFiles.has(layoutMdName)) {
    if (!localEvidenceFiles.has(layoutJsonName) || !localEvidenceFiles.has(layoutMdName)) {
      throw new Error(`Layout review must have JSON and Markdown pair for ${version}`);
    }
    const layoutJsonPath = `${reviewRoot}/${layoutJsonName}`;
    const layoutMdPath = `${reviewRoot}/${layoutMdName}`;
    const layoutJsonBytes = await readFile(resolve(root, layoutJsonPath));
    const layoutJson = JSON.parse(layoutJsonBytes.toString('utf8'));
    if (layoutJson.source !== source || layoutJson.sha256 !== image.sha256 || layoutJson.chapterId !== chapterId
      || layoutJson.width !== image.width || layoutJson.height !== image.height || layoutJson.productionApproved !== false
      || layoutJson.userReview !== 'pending' || layoutJson.artReview !== 'pending' || layoutJson.status !== 'proposal-not-approved') {
      throw new Error(`Layout review is not bound to the exact unapproved image for ${version}`);
    }
    const layoutMdBytes = await readFile(resolve(root, layoutMdPath));
    layoutProposals.set(`${chapterId}:${version}`, layoutJson);
    const independentLayoutPath = `${reviewRoot}/${slug}-${version}-layout-independent-review.md`;
    const independentLayoutBytes = localEvidenceFiles.has(`${slug}-${version}-layout-independent-review.md`)
      ? await readFile(resolve(root, independentLayoutPath)) : null;
    const closurePath = chapterId === '01' && version === 'v11' && layoutJson.revision === 2
      ? 'tasks/campaign-refactor/evidence/2026-11-29/layout-r2-independent-closure.md' : null;
    const closureBytes = closurePath ? await readFile(resolve(root, closurePath)) : null;
    layoutReview = { json: layoutJsonPath, jsonSha256: digest(layoutJsonBytes), markdown: layoutMdPath,
      markdownSha256: digest(layoutMdBytes), status: layoutJson.status, revision: layoutJson.revision ?? 1,
      supersedes: layoutJson.supersedes ?? null,
      localDefectClosure: closureBytes ? { source: closurePath, sha256: digest(closureBytes), scope: 'known-wood-overlap-only' } : null,
      independentReview: independentLayoutBytes ? { source: independentLayoutPath, sha256: digest(independentLayoutBytes) } : null };
  }
  if (record.observations !== undefined && (!Array.isArray(record.observations)
    || !record.observations.every(item => typeof item === 'string'))) throw new Error(`Invalid Agent observations: ${path}`);
  revisions.push({ chapterId, title, version, sectionId: `${slug}-${version}`,
    reviewId: chapterId === '01' ? `revision-${version}` : `revision-${chapterId}-${version}`, ...image, original,
    sourceRecord: path, sourceRecordSha256: digest(recordBytes),
    artifactRole: record.artifactRole ?? 'exterior-map-revision-candidate',
    agentVisualResult: record.agentVisualResult ?? null, agentObservations: record.observations ?? [], independentAgentReview,
    layoutReview,
    decisions: { style: 'pending', layout: 'pending', notes: '' },
    userReview: 'pending', artReview: 'pending', productionApproved: false,
    status: 'unapproved-revision-candidate; old 4K and runtime evidence do not apply' });
}
const candidates = [];
for (const entry of index.candidates) {
  const path = `${assetRoot}/${entry.projectFile}`;
  const bytes = await readFile(resolve(root, path));
  const meta = await sharp(bytes).metadata();
  if (digest(bytes) !== entry.sha256 || meta.width !== entry.width || meta.height !== entry.height) {
    throw new Error(`Candidate changed since indexed review: ${path}`);
  }
  const currentReview = independentReview.chapters.find(c => c.chapterId === entry.chapterId);
  candidates.push({ chapterId: entry.chapterId, title: entry.title, source: path,
    sha256: digest(bytes), width: meta.width, height: meta.height, bytes: bytes.length,
    reviewStatus: currentReview?.recommendation ?? '需先修正侧门、排水沟、钟楼场地和南侧下撤连接。',
    historicalReviewStatus: entry.reviewStatus, issues: currentReview?.issues ?? [],
    userReview: 'pending', artReview: 'pending', productionApproved: false });
}
if (candidates.length !== 10 || new Set(candidates.map(c => c.chapterId)).size !== 10) throw new Error('Expected ten unique indexed maps');
const originalChapter = candidates.find(c => c.chapterId === '01');
if (!originalChapter || chapterOne.source !== originalChapter.source || chapterOne.sourceSha256 !== originalChapter.sha256) {
  throw new Error('Original chapter-one review does not match the indexed source');
}
const originalChapterBinding = { chapterId: '01', version: 'indexed-original', source: originalChapter.source, sourceSha256: originalChapter.sha256 };
const highResolutionPath = `${assetRoot}/candidates-2026-11-21/01-blood-night_x4-cpu.png`;
const highResolutionBytes = await readFile(resolve(root, highResolutionPath));
const highResolutionMeta = await sharp(highResolutionBytes).metadata();
const packet = { schemaVersion: 1, date: '2026-12-01', purpose: 'human-review-packet-not-production-approval',
  candidates, chapterOne, revisions,
  legacyEvidence: { binding: originalChapterBinding, appliesToRevisions: false,
    note: 'Old 4K/mask/tile-lab evidence concerns only the original chapter-one candidate. Graybox uses a separate layout. No revised image inherits these results.' },
  highResolution: { source: highResolutionPath, sha256: digest(highResolutionBytes), width: highResolutionMeta.width,
    height: highResolutionMeta.height, binding: originalChapterBinding, status: 'candidate', approval: 'pending', inferenceExitCode: null },
  firstTimePlayers: { required: 5, actualRecords: [], status: 'pending', automationDoesNotCount: true } };
const markup = candidates.map(c => `<article id="chapter-${c.chapterId}">
  <h2>${escapeHtml(c.chapterId)} · ${escapeHtml(c.title)}</h2>
  <a href="${url(c.source)}" target="_blank" rel="noopener"><img src="${url(c.source)}" alt="${escapeHtml(c.title)} 当前候选，点开原图" loading="lazy"></a>
  <p>${escapeHtml(c.reviewStatus)}</p>${c.issues.length ? `<details><summary>本轮逐项观察（${c.issues.length} 项）</summary><ul>${c.issues.map(i => `<li><strong>${escapeHtml(i.region)}</strong>：${escapeHtml(i.observation)} ${escapeHtml(i.requiredChange)}</li>`).join('')}</ul></details>` : ''}<details><summary>文件与指纹</summary><p>${escapeHtml(c.source)}</p><code>${c.sha256}</code><p>${c.width} × ${c.height}</p></details>
  <label>风格审阅<select data-id="${c.chapterId}" data-field="style"><option value="pending">尚未审阅</option><option value="approved">认可此图风格</option><option value="changes-requested">需要修改</option></select></label>
  <label>玩法布局审阅<select data-id="${c.chapterId}" data-field="layout"><option value="pending">尚未审阅</option><option value="approved">认可此图布局</option><option value="changes-requested">需要修改</option></select></label>
  <label>意见<textarea data-id="${c.chapterId}" data-field="notes" placeholder="例如：钟楼南侧留出更宽的可走区域"></textarea></label>
</article>`).join('\n');
function layoutMarkup(r) {
  const data = layoutProposals.get(`${r.chapterId}:${r.version}`);
  if (!data) return '';
  const numbers = values => {
    if (!values.every(Number.isFinite)) throw new Error('Non-finite layout coordinate');
    return values.join(' ');
  };
  const polyline = (route, className) => `<polyline class="${className}" points="${route.polyline.map(p => numbers(p).replace(' ', ',')).join(' ')}"><title>${escapeHtml(route.id)} · 净空待验</title></polyline>`;
  const areas = data.arenas.map(a => {
    const title = `<title>${escapeHtml(a.bossName)} · 场地候选，未验证</title>`;
    return a.geometry.type === 'polygon'
      ? `<polygon class="layout-arena" points="${a.geometry.points.map(p => numbers(p).replace(' ', ',')).join(' ')}">${title}</polygon>`
      : `<rect class="layout-arena" x="${a.geometry.bbox[0]}" y="${a.geometry.bbox[1]}" width="${a.geometry.bbox[2]}" height="${a.geometry.bbox[3]}">${title}</rect>`;
  }).join('');
  const gaps = data.routeGaps.map(g => {
    if (g.polyline !== null) throw new Error('Review overlay cannot bridge an unresolved route gap');
    return `<rect class="layout-gap" x="${g.bbox[0]}" y="${g.bbox[1]}" width="${g.bbox[2]}" height="${g.bbox[3]}"><title>${escapeHtml(g.id)} · 屋顶遮挡，未连接</title></rect>`;
  }).join('');
  const points = data.checkpoints.map(p => `<circle class="layout-checkpoint" cx="${p.point[0]}" cy="${p.point[1]}" r="6"><title>${escapeHtml(p.id)} · 安全性待验</title></circle>`).join('');
  const current = r.layoutReview;
  return `<details class="layout-review" id="layout-${r.chapterId}-${r.version}"><summary>${escapeHtml(r.title)} ${r.version} 布局草案 r${current.revision} · 展开叠图</summary>
  <p>绿色线为目测主路，赭色线为药圃支路，蓝色范围为战场地面候选，圆点为检查点建议。红色虚框是门楼遮住的两处断点，框内没有连接线。标注只供审阅，原图未修改。</p>
  <div class="layout-overlay"><img src="${escapeHtml(url(r.source))}" alt="${escapeHtml(r.title)} ${r.version} 布局建议叠图，路线净空尚未验证" loading="lazy"><svg viewBox="0 0 ${data.width} ${data.height}" aria-label="场地、路线、检查点及未连接段">${areas}${data.mainRoutes.map(p => polyline(p, 'layout-main')).join('')}${data.branchRoutes.map(p => polyline(p, 'layout-branch')).join('')}${gaps}${points}</svg></div>
  <p class="status">四场、全部路线净空和检查点安全性尚未验证；两个门下断点保留。r2 仅修正正殿西南场地圈入倒木的问题，未改图或注册碰撞。</p>
  <p><a href="${escapeHtml(url(current.json))}">当前 r${current.revision} JSON</a> · <a href="${escapeHtml(url(current.markdown))}">完整说明</a>${current.supersedes ? ` · <a href="${escapeHtml(url(current.supersedes.json))}">保留原稿</a>` : ''}${current.independentReview ? ` · <a href="${escapeHtml(url(current.independentReview.source))}">独立发现与原稿限制</a>` : ''}${current.localDefectClosure ? ` · <a href="${escapeHtml(url(current.localDefectClosure.source))}">已知倒木交叠的独立关闭</a>` : ''}</p>
  <p class="muted">JSON SHA-256：<code>${current.jsonSha256}</code></p></details>`;
}
const revisionMarkup = revisions.map(r => `<article id="${r.sectionId}">
  <h2>${escapeHtml(r.title)}修订 ${r.version} · 待人类审阅</h2>
  ${r.artifactRole === 'roof-open-interior-ground-study-not-approved-master' ? '<p class="status">开顶地面研究：五处室内／门下地面为新设计，尚未配准为屋顶分层资产，不是批准母图。<a href="scale-study.html">对照外观、内层候选和现有角色量尺</a></p>' : ''}
  <p>${r.width} × ${r.height} · ${r.bytes.toLocaleString('en-US')} 字节 · 原十图中的本章仍为原候选。</p>
  ${r.width % 4 || r.height % 4 ? '<p class="status">原生尺寸不能均分 4×4；此候选未做补边或缩放，不是可交付的高清母图。</p>' : '<p class="muted">尺寸可被 4 整除不代表高清画质或生产审批通过。</p>'}
  <div class="overlay"><a href="${escapeHtml(url(r.source))}" target="_blank" rel="noopener"><img src="${escapeHtml(url(r.source))}" alt="${escapeHtml(r.title)} ${r.version} 原尺寸待审候选" loading="lazy"></a></div>
  <p><a href="${escapeHtml(url(r.source))}" target="_blank" rel="noopener">打开 ${r.version} 审阅 PNG 原图</a> · <a href="${escapeHtml(url(r.original.source))}" target="_blank" rel="noopener">保留的生成原件（${escapeHtml(r.original.format)}，${r.original.width} × ${r.original.height}）</a> · <a href="${escapeHtml(url(r.sourceRecord))}">本版来源记录与提示词</a></p>
  <details><summary>本版图像与来源指纹</summary><p>${escapeHtml(r.source)}</p><code>${r.sha256}</code><p>生成原件 SHA-256：<code>${r.original.sha256}</code></p><p>来源记录 SHA-256：<code>${r.sourceRecordSha256}</code></p></details>
  <h3>本版已记录的 Agent 观察</h3><p class="muted">以下内容来自本版记录，未作新的视觉复核；服务出图成功与 Agent 意见均不构成人类审批。退步版继续保留。</p>
  ${r.agentVisualResult ? `<p>来源中的 Agent 结论：<strong>${escapeHtml(r.agentVisualResult)}</strong></p>` : ''}
  ${r.agentObservations.length ? `<ul>${r.agentObservations.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul>` : '<p>本版生成记录未附逐项 Agent 观察。</p>'}
  ${r.independentAgentReview ? `<details><summary>本版独立 Agent 复核原文</summary><p><a href="${escapeHtml(url(r.independentAgentReview.source))}">打开 ${r.version} 独立审阅记录</a></p><pre class="agent-review">${escapeHtml(r.independentAgentReview.text)}</pre></details>` : '<p>尚无本版独立审阅记录，未引用其他版本的意见。</p>'}
  ${layoutMarkup(r)}
  <p class="status">${r.version} 的用户／美术审阅均 pending；旧 4K、遮罩和运行证据不适用于本版。本版未设为生产图。</p>
  <div class="reviewer"><label>${r.version} 风格审阅<select id="${r.reviewId}-style"><option value="pending">尚未审阅</option><option value="approved">认可此图风格</option><option value="changes-requested">需要修改</option></select></label>
  <label>${r.version} 玩法布局审阅<select id="${r.reviewId}-layout"><option value="pending">尚未审阅</option><option value="approved">认可此图布局</option><option value="changes-requested">需要修改</option></select></label>
  <label>${r.version} 意见（待填写）<textarea id="${r.reviewId}-notes" placeholder="仅记录 ${r.version} 的意见；尚未填写"></textarea></label></div>
</article>`).join('\n');
const hotspots = chapterOne.requestedEdits.map(e => `<g><rect x="${e.bounds[0]}" y="${e.bounds[1]}" width="${e.bounds[2]}" height="${e.bounds[3]}"/><text x="${e.bounds[0]}" y="${e.bounds[1] - 8}">${escapeHtml(e.label)}</text></g>`).join('');
const routes = chapterOne.routeWitnesses.map(e => `<polyline points="${e.points.map(p => p.join(',')).join(' ')}"><title>${escapeHtml(e.reason)}</title></polyline>`).join('');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>无归 · 十章地图审阅</title><link rel="icon" href="data:,"><style>
:root{color-scheme:light;font-family:system-ui,"Microsoft YaHei",sans-serif;background:#e7dfcc;color:#1b1712;line-height:1.65}body{margin:0 auto;max-width:1480px;padding:32px}h1{font-size:36px;margin:0}h2{font-size:24px}a{color:#375957}button,select,input,textarea{font:inherit}button{background:#1b1712;color:#f5eddd;border:0;padding:10px 22px;cursor:pointer}button:focus-visible,a:focus-visible{outline:3px solid #375957;outline-offset:4px}.intro{max-width:920px}.status{color:#783b26;font-weight:600}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:32px}article{border-top:2px solid #8f8470;padding:12px 0}article img{width:100%;aspect-ratio:1;object-fit:contain}label{display:block;margin:12px 0}select,input,textarea{box-sizing:border-box;display:block;width:100%;padding:9px;border:1px solid #a79b85;background:#f7f1e4;color:inherit}textarea{min-height:90px}code{overflow-wrap:anywhere;font-size:12px}details p{overflow-wrap:anywhere}.overlay{position:relative;max-width:850px}.overlay img{display:block;width:100%}.overlay svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.overlay rect{fill:#ba702222;stroke:#9e4e14;stroke-width:3}.overlay text{font-size:18px;fill:#522b10;paint-order:stroke;stroke:#f5eddd;stroke-width:4px}.overlay polyline{fill:none;stroke:#943929;stroke-width:5;stroke-dasharray:7 4}.agent-review{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}.layout-overlay{position:relative;max-width:1000px}.layout-overlay img{display:block;width:100%}.layout-overlay svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.layout-arena{fill:#326c9a20;stroke:#326c9a;stroke-width:2}.layout-main{fill:none;stroke:#277356;stroke-width:3}.layout-branch{fill:none;stroke:#b87920;stroke-width:4}.layout-gap{fill:#94392912;stroke:#943929;stroke-width:3;stroke-dasharray:8 5}.layout-checkpoint{fill:#f7f1e4;stroke:#277356;stroke-width:3}.reviewer{max-width:720px}section{margin:48px 0}.muted{color:#655b4d}nav{display:flex;flex-wrap:wrap;gap:18px}#result{white-space:pre-wrap}footer{margin:48px 0;border-top:1px solid #a79b85;padding-top:24px}@media(max-width:600px){body{padding:18px}.grid{grid-template-columns:1fr}h1{font-size:28px}}
</style><header><p>无归 / 地图生产前审阅 / 2026.12.01 更新</p><h1>先确认空间，再定稿水墨</h1><div class="intro"><p>十章候选、首章空间问题及高清试片集中在此。点击地图可查看原图；每张图可以分别记录风格与玩法布局意见。</p><p class="status">当前十章均待用户／美术审阅。M01–M04 尚未通过。</p><p>审阅风格或布局后，还需要完成高清细节、正式遮罩、碰撞、出生点和运行验收。表单只在你点击导出时生成审阅记录，不会修改工程状态。</p></div><nav><a href="#blood-night">原首章空间</a><a href="#revisions">各章修订候选</a><a href="scale-study.html">室内与角色量尺</a><a href="interior-study.html">五处室内结构试走</a><a href="bell-stair-study.html">连续钟楼短梯</a><a href="bell-motion-study.html">钟楼同槌三摆试走</a><a href="bell-slot-v3-study.html">钟楼插鞘与留置试走</a><a href="bell-held-v4-review.html">钟楼接槌送钟三视图</a><a href="bell-slot-v5-study.html">插鞘v5避板试走</a><a href="bell-character-support-review.html">人物尺寸与双足支撑</a><a href="bell-direct-release-review.html">统一人物与怀中首摆</a><a href="chapter-route-study.html">全章连续路线试走</a><a href="chapter-route-v2-study.html">全章路线v2与触控</a><a href="stretcher-route-review.html">救伤转运与转角</a><a href="bell-sequence-v7-review.html">同一人物三摆与新卡槽</a><a href="encounter-space-review.html">四场器物与双人空间</a><a href="gate-clearance-review.html">南门柱后退让对照</a><a href="temple-contact-review.html">正殿供桌取灯对照</a><a href="#maps">十章逐图</a><a href="#hd">高清细节</a><a href="#review">记录意见</a><a href="../evidence/2026-11-28/visual-review-02-10.md">独立逐章复核</a></nav></header>
<section id="blood-night"><h2>《血夜》原候选的四处空间问题</h2><p>橙色框是本轮建议修订处；红色虚线是旧标注已发现的穿墙段。标记只存在于审阅页，原图字节未变。</p><div class="overlay"><img src="${url(chapterOne.source)}" alt="首章原图及独立审阅标记"><svg viewBox="0 0 1024 1024" aria-label="四处空间缺口及旧路线问题">${hotspots}${routes}</svg></div><ol>${chapterOne.requestedEdits.map(e => `<li><strong>${escapeHtml(e.label)}</strong>：${escapeHtml(e.reason)}</li>`).join('')}</ol><p>主路建议：南阶 → 山门 → 藏经楼 → 钟楼 → 正殿 → 药圃 → 南阶下山。四场应有独立交战地面和歇脚点；动态门扇、钟槌及机关需与底图区分。</p><p>已有灰盒的 8192 × 8192 是待验证世界范围。灰盒与彩图布局不同，碰撞和出生不能直接搬用。<a href="../evidence/2026-11-21/spatial-audit/observations.json">查看已有空间审计</a>。</p><a href="../evidence/2026-11-28/graybox/browser-verification.json">本机灰盒运行报告</a> · <a href="../evidence/2026-11-28/graybox/02-overview.png">灰盒全图</a></section>
<section id="revisions"><h2>地图修订候选 · 按章节和版本分别审阅</h2><p>已发现 ${revisions.length} 个修订版本。每版原图、来源与 Agent 观察分别保留，包括退步版；风格、布局和意见分别填写，不继承其他版本的意见。所有版本均未获生产批准。</p>${revisionMarkup}</section>
<section id="maps"><h2>十章此前审阅对象（保留原版）</h2><p>角色可读性、三小一大场地、主支路回流与章节差异需要逐图确认。各章修订版在上方逐版审阅；此处十章仍为原索引图，意见分别绑定对应 SHA-256。旧候选和失败记录继续保留。</p><div class="grid">${markup}</div></section>
<section id="hd"><h2>原首章高清试片与运行证据</h2><p class="status">本节 4K、遮罩和彩图运行证据仅绑定原索引首章，不适用于上方任何修订版。灰盒另用独立布局，也不构成修订图验收。</p><p>原首章 SHA-256：<code>${originalChapterBinding.sourceSha256}</code></p><p>已有实际 Real-ESRGAN CPU 输出：${highResolutionMeta.width} × ${highResolutionMeta.height}。可在原尺寸检查屋顶、石阶、树枝及门洞边缘。技术放大没有修复原候选的空间问题，原推理子进程退出码未记录。</p><p><a href="${url(highResolutionPath)}" target="_blank" rel="noopener">打开 4096² 高清原图</a> · <a href="${url(`${assetRoot}/candidates-2026-11-21/chapter-one-4096-tiles/manifest.json`)}">16 彩图 + 16 候选遮罩清单</a></p><p>当前遮罩来自最近邻放大，尚非生产遮罩；原始文件有 1,228 个未归属边缘白像素，16 片中有 8 片被严格提取器拒绝。双人物已经在同一候选屋檐完成真实键盘往返和显示深度检查，但完整前景类型、像素边缘、碰撞、出生点与路线仍待生产验收。</p><details><summary>查看最新技术证据及其边界</summary><p>原始遮罩独立审计确认：最近邻复制与放大后的多边形像素中心判定有 2,444 个像素的两向差异。原始文件未裁边、未补白；实验场景的内存裁边不能成为生产遮罩。</p><p><a href="../evidence/2026-11-28/polygon-audit/REPORT.md">原始像素与采样根因</a> · <a href="../evidence/2026-11-28/polygon-gate/candidate-audit.json">精确归属失败报告</a> · <a href="../evidence/2026-11-28/dual-actors/runtime-02/browser-verification.json">双人物显示深度报告</a> · <a href="../evidence/2026-11-28/dual-actors/runtime-02/02-player-behind-companion-front.png">双人物观察截图</a></p><p>显示深度检查不等于自动化逐像素可见性证明，也不代表角色美术或正式 NPC 已交付。</p></details><label>高清画质审阅<select id="hd-decision"><option value="pending">尚未审阅</option><option value="approved">认可当前高清画质</option><option value="changes-requested">需要修改</option></select></label></section>
<section id="review" class="reviewer"><h2>导出本次审阅意见</h2><label>审阅人姓名或署名<input id="reviewer-name" autocomplete="off" placeholder="由实际审阅人填写"></label><label>身份<select id="reviewer-role"><option value="user">用户</option><option value="art">美术审阅人</option></select></label><label>原首章 8192² 暂定世界范围（不绑定修订版）<select id="world-decision"><option value="pending">待运行及节奏确认</option><option value="approved">已实际审阅并认可</option><option value="changes-requested">需要调整</option></select></label><button id="export" type="button">导出审阅 JSON</button><p id="result" aria-live="polite"></p><p class="muted">导出记录绑定当前图片指纹。修图后须重新审阅。此页不会代替你作出批准，也不会把意见自动升级为生产验收。</p></section>
<footer><p>首次玩家门槛：首章完整可玩后，至少五名真实首次接触玩家参与；记录主路墙钟、有效游玩、菜单、支路、死亡重试和卡点。目前收集 0 份，脚本与智能体不计入样本。</p><p><a href="packet.json">本次审阅资料索引</a> · <a href="../todo.md">完整 A–G 清单</a></p></footer>
<script id="packet" type="application/json">${JSON.stringify(packet).replaceAll('<', '\\u003c')}</script><script>
const packet=JSON.parse(document.getElementById('packet').textContent);
document.getElementById('export').addEventListener('click',()=>{
 const reviewer=document.getElementById('reviewer-name').value.trim();
 const result=document.getElementById('result');
 if(!reviewer){result.textContent='请填写实际审阅人的署名。';return;}
 const records=packet.candidates.map(c=>({...c,decisions:Object.fromEntries([...document.querySelectorAll('[data-id="'+c.chapterId+'"]')].map(el=>[el.dataset.field,el.value]))}));
 const record={schemaVersion:1,purpose:'human-map-review-submission',reviewer,reviewerRole:document.getElementById('reviewer-role').value,submittedAt:new Date().toISOString(),records,highResolution:{...packet.highResolution,decision:document.getElementById('hd-decision').value},worldBounds:{...packet.chapterOne.worldBoundsProposal,binding:packet.legacyEvidence.binding,decision:document.getElementById('world-decision').value},productionApproved:false};
 record.revisions=packet.revisions.map(r=>({...r,binding:{chapterId:r.chapterId,version:r.version,source:r.source,sourceSha256:r.sha256,sourceRecordSha256:r.sourceRecordSha256},decisions:{style:document.getElementById(r.reviewId+'-style').value,layout:document.getElementById(r.reviewId+'-layout').value,notes:document.getElementById(r.reviewId+'-notes').value},productionApproved:false}));
 const blob=new Blob([JSON.stringify(record,null,2)+'\\n'],{type:'application/json'}),href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='no-return-map-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);result.textContent='已导出本次意见。将文件交回工程后，逐项核验；生产状态仍待其余门槛。';
});</script></html>`;
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'index.html'), html, 'utf8');
await writeFile(resolve(output, 'packet.json'), `${JSON.stringify(packet, null, 2)}\n`);
console.log(JSON.stringify({ output: relative(root, output), candidates: candidates.length, revisions: revisions.map(r => `${r.chapterId}:${r.version}`), sourceHashesVerified: true, productionApproved: false }, null, 2));
