import { createHash } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mapRoot = resolve(root, 'design/validation/ink-maps-2026-11-20');
const reviewPath = resolve(root, 'tasks/campaign-refactor/evidence/2026-11-21/map-candidate-review-2026-11-21.json');
const output = resolve(mapRoot, 'overview-candidates-2026-11-21-current.png');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const escapeXml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[character]);
const svg = (width, height, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);

const review = JSON.parse(await readFile(reviewPath, 'utf8'));
if (review.requiredMaps !== 10 || review.candidates?.length !== 10) throw new Error('Review index must contain exactly ten candidates');
const ids = new Set();
const columns = 5, cardWidth = 380, imageSize = 350, cardGap = 16, headerHeight = 68, captionHeight = 64;
const canvasWidth = columns * cardWidth + (columns + 1) * cardGap;
const rows = Math.ceil(review.candidates.length / columns);
const cardHeight = imageSize + captionHeight;
const canvasHeight = headerHeight + rows * cardHeight + (rows + 1) * cardGap;
const layers = [{ input: svg(canvasWidth, headerHeight,
  `<text x="20" y="32" font-family="sans-serif" font-size="25" fill="#1B1712">《无归》十章地图候选 · 当前索引版本</text>`
  + `<text x="20" y="57" font-family="sans-serif" font-size="15" fill="#6E655A">候选及初审对照；用户审批、正式高清资产、碰撞与运行验收仍须独立完成</text>`), left: 0, top: 0 }];

for (const [index, candidate] of review.candidates.entries()) {
  if (ids.has(candidate.chapterId)) throw new Error(`Duplicate chapterId: ${candidate.chapterId}`);
  ids.add(candidate.chapterId);
  if (!/^0[1-9]$|^10$/.test(candidate.chapterId)) throw new Error(`Invalid chapterId: ${candidate.chapterId}`);
  const path = resolve(mapRoot, candidate.projectFile);
  const pathFromRoot = relative(mapRoot, path);
  if (!pathFromRoot || pathFromRoot === '..' || pathFromRoot.startsWith(`..${sep}`) || isAbsolute(pathFromRoot)) {
    throw new Error(`Candidate escaped map root: ${candidate.projectFile}`);
  }
  const bytes = await readFile(path);
  if (hash(bytes) !== candidate.sha256 || bytes.length !== candidate.bytes) throw new Error(`Candidate file drifted: ${path}`);
  const metadata = await sharp(bytes).metadata();
  if (metadata.format !== 'png' || metadata.width !== candidate.width || metadata.height !== candidate.height) {
    throw new Error(`Candidate metadata drifted: ${path}`);
  }
  const row = Math.floor(index / columns), col = index % columns;
  const left = cardGap + col * (cardWidth + cardGap);
  const top = headerHeight + cardGap + row * (cardHeight + cardGap);
  const preview = await sharp(bytes).resize(imageSize, imageSize, { fit: 'contain', background: '#E7DFCC' }).png().toBuffer();
  layers.push({ input: preview, left, top });
  const title = escapeXml(`${candidate.chapterId} · ${candidate.title}`);
  const status = escapeXml(candidate.reviewStatus);
  const approval = escapeXml(`用户：${candidate.userReview}　生产：否`);
  layers.push({ input: svg(cardWidth, captionHeight,
    `<rect width="100%" height="100%" fill="#E7DFCC"/>`
    + `<text x="6" y="19" font-family="sans-serif" font-size="17" font-weight="700" fill="#1B1712">${title}</text>`
    + `<text x="6" y="39" font-family="sans-serif" font-size="13" fill="#1B1712">${status}</text>`
    + `<text x="6" y="58" font-family="sans-serif" font-size="12" fill="#6E655A">${approval}</text>`), left, top: top + imageSize });
}
if (ids.size !== 10) throw new Error('Review index does not cover all ten chapter IDs');

await mkdir(dirname(output), { recursive: true });
await sharp({ create: { width: canvasWidth, height: canvasHeight, channels: 3, background: '#F0EADD' } })
  .composite(layers).png().toFile(output);
const built = await readFile(output);
const result = await sharp(built).metadata();
if (result.width !== canvasWidth || result.height !== canvasHeight || result.format !== 'png') throw new Error('Overview failed output validation');
console.log(JSON.stringify({ output, width: result.width, height: result.height, bytes: built.length, sha256: hash(built), candidates: review.candidates.length }, null, 2));
