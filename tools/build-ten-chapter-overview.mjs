import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT_FILE = join(ROOT, 'tasks/campaign-refactor/evidence/2026-12-23/ten-chapter-candidates-overview.html');
const OUT_DIR = dirname(OUT_FILE);
mkdirSync(OUT_DIR, { recursive: true });

const CANDIDATES = [
  {
    chapter: '01',
    id: 'blood-night',
    title: '血夜（外观版）',
    version: 'v13',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-11-29/01-blood-night-v13.png',
    note: '保留屋顶全貌、恢复两组院内物件；缺少开顶室内地面。1254² 不可直接均分 4×4。',
  },
  {
    chapter: '01',
    id: 'blood-night',
    title: '血夜（开顶版）',
    version: 'v20',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png',
    note: '清掉南院残余石缝、五柱双架保留；中央带规整化及非目标屋面重画待人工裁定。',
  },
  {
    chapter: '02',
    id: 'lone-city',
    title: '孤城',
    version: 'v8',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/02-lone-city-v8.png',
    note: '拉清 Y 型道岔与三小一大留白；剩铁砧微 3/4 阴影与淡檐影。',
  },
  {
    chapter: '03',
    id: 'black-market',
    title: '黑市',
    version: 'v4',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/03-black-market-v4.png',
    note: '已转 90° 正交顶视并打通中央院与双桥；西院天平仍略带侧视图标感。',
  },
  {
    chapter: '04',
    id: 'northern-wastes',
    title: '北荒',
    version: 'v2',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-11-21/04-northern-wastes-v2.png',
    note: '留白与顶视基础较好，待补场地职责与出入口细节。',
  },
  {
    chapter: '05',
    id: 'imperial-city',
    title: '皇城',
    version: 'v4',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/05-imperial-city-v4.png',
    note: '消除斜墙并拉开 NE 大院层级；屋瓦平行线偏制图（二修遇 HTTP 503，未重试）。',
  },
  {
    chapter: '06',
    id: 'sunken-ferry',
    title: '沉渡',
    version: 'v2',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/06-sunken-ferry-v2.png',
    note: '清空 NE 潮尺台中心并连 4 桥；水道偏浅待加墨纹（二修遇 HTTP 503，未重试）。',
  },
  {
    chapter: '07',
    id: 'paper-city',
    title: '纸城',
    version: 'v4',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/07-paper-city-v4.png',
    note: '自然围合四院并曲水三桥；屋瓦勾线偏工整（二修遇 HTTP 503，未重试）。',
  },
  {
    chapter: '08',
    id: 'red-salt',
    title: '赤盐',
    version: 'v2',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/08-red-salt-v2.png',
    note: '清晰区分干盐壳、木栈道与卤池，无红底，符合美术圣经墨阶。',
  },
  {
    chapter: '09',
    id: 'split-pass',
    title: '裂关',
    version: 'v7',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-12-23/09-split-pass-v7.png',
    note: '补齐三站区分与东西双回流旁路；南台下缘略贴底边（二修遇 HTTP 503，未重试）。',
  },
  {
    chapter: '10',
    id: 'no-return',
    title: '无归',
    version: 'v2',
    relPath: 'design/validation/ink-maps-2026-11-20/revisions-2026-11-21/10-no-return-v2.png',
    note: '留白与顶视基础较好，待补听证场职责与安全点细化。',
  },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const rows = [];
for (const c of CANDIDATES) {
  const abs = join(ROOT, c.relPath);
  const buf = readFileSync(abs);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const meta = await sharp(buf).metadata();
  const previewBuf = await sharp(buf).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  const dataUri = `data:image/jpeg;base64,${previewBuf.toString('base64')}`;
  rows.push({
    ...c,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    bytes: buf.byteLength,
    sha256,
    dataUri,
  });
}

const cardsHtml = rows.map((r, i) => `
  <article class="card">
    <div class="card-head">
      <span class="chapter">${esc(r.chapter)} · ${esc(r.title)}</span>
      <span class="ver">${esc(r.version)}</span>
      <span class="badge">pending</span>
    </div>
    <button type="button" class="thumb" data-lightbox-idx="${i}" aria-label="放大查看 ${esc(r.chapter)} ${esc(r.title)} ${esc(r.version)}">
      <img src="${r.dataUri}" alt="${esc(r.chapter)} ${esc(r.title)} ${esc(r.version)}" />
    </button>
    <dl class="meta">
      <div><dt>尺寸</dt><dd>${r.width}×${r.height} PNG</dd></div>
      <div><dt>体积</dt><dd>${(r.bytes / 1024).toFixed(1)} KiB（${r.bytes.toLocaleString('en-US')} B）</dd></div>
      <div><dt>SHA-256</dt><dd class="mono">${esc(r.sha256)}</dd></div>
      <div><dt>来源</dt><dd class="mono">${esc(r.relPath)}</dd></div>
    </dl>
    <p class="note">${esc(r.note)}</p>
    <div class="review-line">userReview: <strong>pending</strong> · artReview: <strong>pending</strong> · productionApproved: <strong>false</strong></div>
  </article>`).join('\n');

const cliTemplate = `node tools/record-human-map-approval.mjs \`
  --role user \`
  --reviewer <你的真实署名> \`
  --at <ISO时间如2026-12-23T18:30:00Z> \`
  --chapter blood-night \`
  --map blood-night-v20 \`
  --world-bounds '{"x":0,"y":0,"width":6144,"height":6144}' \`
  --source design/validation/ink-maps-2026-11-20/revisions-2026-12-01/01-blood-night-v20.png \`
  --record tasks/campaign-refactor/evidence/2026-12-23/track-a-decision.md \`
  --locator 'user-reply-2026-12-23' \`
  --out tasks/campaign-refactor/evidence/2026-12-23/approvals/01-user.json`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>《无归》十章最新候选地图总览（待人工审阅）</title>
<style>
  :root {
    --paper: #e7dfcc;
    --panel: #f2ece0;
    --ink: #1b1712;
    --pale: #6e655a;
    --ochre: #9e6b3c;
    --cinnabar: #a6231a;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px;
    background: var(--paper);
    color: var(--ink);
    font-family: "STKaiti", "KaiTi", "SimSun", serif;
    line-height: 1.5;
  }
  header {
    border-bottom: 2px solid var(--ink);
    padding-bottom: 16px;
    margin-bottom: 24px;
  }
  h1 { margin: 0 0 6px; font-size: 28px; }
  .sub { margin: 0; color: var(--pale); font-size: 15px; }
  .warn {
    margin-top: 12px;
    padding: 10px 14px;
    border: 1px solid var(--cinnabar);
    background: rgba(166, 35, 26, 0.08);
    font-size: 14px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
    gap: 20px;
  }
  .card {
    background: var(--panel);
    border: 1px solid var(--pale);
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card-head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 18px;
    font-weight: bold;
  }
  .ver {
    font-family: ui-monospace, monospace;
    font-size: 13px;
    color: var(--ochre);
    border: 1px solid var(--ochre);
    padding: 1px 6px;
  }
  .badge {
    margin-left: auto;
    font-family: ui-monospace, monospace;
    font-size: 12px;
    color: var(--cinnabar);
    border: 1px solid var(--cinnabar);
    padding: 1px 8px;
    text-transform: uppercase;
  }
  .thumb {
    display: block;
    width: 100%;
    padding: 0;
    border: 1px solid var(--ink);
    background: #fff;
    aspect-ratio: 1 / 1;
    overflow: hidden;
    cursor: zoom-in;
  }
  .thumb:focus-visible {
    outline: 3px solid var(--ochre);
    outline-offset: 2px;
  }
  .thumb img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  dialog.lightbox {
    max-width: min(94vw, 1180px);
    max-height: 94vh;
    padding: 14px;
    border: 2px solid var(--ink);
    background: var(--paper);
    color: var(--ink);
  }
  dialog.lightbox::backdrop {
    background: rgba(27, 23, 18, 0.78);
  }
  .lb-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 10px;
  }
  .lb-title { font-size: 18px; font-weight: bold; }
  .lb-src { font-family: ui-monospace, monospace; font-size: 12px; color: var(--pale); word-break: break-all; }
  .lb-close {
    margin-left: auto;
    padding: 4px 12px;
    border: 1px solid var(--ink);
    background: var(--panel);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
    flex-shrink: 0;
  }
  .lb-img {
    display: block;
    max-width: 100%;
    max-height: calc(94vh - 88px);
    margin: 0 auto;
    border: 1px solid var(--ink);
    background: #fff;
  }
  .meta {
    margin: 0;
    font-size: 13px;
    display: grid;
    gap: 4px;
  }
  .meta div { display: flex; gap: 8px; }
  .meta dt { min-width: 58px; color: var(--pale); flex-shrink: 0; }
  .meta dd { margin: 0; word-break: break-all; }
  .mono { font-family: ui-monospace, monospace; font-size: 12px; }
  .note { margin: 0; font-size: 14px; }
  .review-line {
    font-family: ui-monospace, monospace;
    font-size: 12px;
    color: var(--pale);
    border-top: 1px dashed var(--pale);
    padding-top: 6px;
  }
  footer {
    margin-top: 28px;
    padding: 16px;
    background: var(--panel);
    border: 1px solid var(--ink);
  }
  footer h2 { margin: 0 0 8px; font-size: 20px; }
  pre {
    margin: 0;
    padding: 12px;
    background: var(--ink);
    color: var(--paper);
    overflow-x: auto;
    font-size: 13px;
    font-family: ui-monospace, monospace;
  }
</style>
</head>
<body>
  <header>
    <h1>《无归》十章最新候选地图总览（Track A · 2026-12-23）</h1>
    <p class="sub">共 ${rows.length} 张候选 PNG（覆盖第 01–10 章，其中第 01 章并列 v13 外观版与 v20 开顶版）。冻结索引 <code>map-candidate-review-2026-11-21.json</code> 未改动。</p>
    <p class="sub">内嵌预览由原始无损 PNG 原分辨率实时编码生成（<code>quality=86</code>），便于离线与编辑器内置预览直接显示；下方尺寸、体积与 SHA-256 均严格对应原始 PNG 文件。点击任意图片可放大查看。</p>
    <div class="warn">
      <strong>诚实状态声明：</strong>所有候选当前均为 <code>userReview: pending</code>、<code>artReview: pending</code>、<code>productionApproved: false</code>。本页仅汇总实测文件元数据与审阅说明，不构成 M01–M04 生产通过。
    </div>
  </header>
  <main class="grid">
    ${cardsHtml}
  </main>
  <footer>
    <h2>人类拍板后锁定审批 CLI 模板（拒绝 agent/codex/pending 占位署名）</h2>
    <pre>${esc(cliTemplate)}</pre>
  </footer>
  <dialog class="lightbox" id="lightbox">
    <div class="lb-head">
      <div>
        <div class="lb-title" id="lbTitle"></div>
        <div class="lb-src" id="lbSrc"></div>
      </div>
      <button type="button" class="lb-close" id="lbClose">关闭（Esc）</button>
    </div>
    <img class="lb-img" id="lbImg" alt="" />
  </dialog>
  <script>
    (() => {
      const dialog = document.getElementById('lightbox');
      const lbImg = document.getElementById('lbImg');
      const lbTitle = document.getElementById('lbTitle');
      const lbSrc = document.getElementById('lbSrc');
      const lbClose = document.getElementById('lbClose');
      const cards = Array.from(document.querySelectorAll('.card'));
      for (const btn of document.querySelectorAll('[data-lightbox-idx]')) {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-lightbox-idx'));
          const card = cards[idx];
          const img = btn.querySelector('img');
          if (!card || !img) return;
          lbImg.src = img.src;
          lbImg.alt = img.alt;
          lbTitle.textContent = img.alt;
          const srcEl = card.querySelectorAll('.meta dd.mono')[1];
          lbSrc.textContent = srcEl ? srcEl.textContent : '';
          if (typeof dialog.showModal === 'function') dialog.showModal();
          else dialog.setAttribute('open', '');
        });
      }
      const closeBox = () => {
        if (typeof dialog.close === 'function') dialog.close();
        else dialog.removeAttribute('open');
      };
      lbClose.addEventListener('click', closeBox);
      dialog.addEventListener('click', (ev) => {
        if (ev.target === dialog) closeBox();
      });
    })();
  </script>
</body>
</html>
`;

writeFileSync(OUT_FILE, html, 'utf8');
console.log(JSON.stringify({ out: relative(ROOT, OUT_FILE).replace(/\\/g, '/'), count: rows.length }));
