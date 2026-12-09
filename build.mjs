// Generates the static shells from board.json. No dependencies.
//   node build.mjs
// board.json stays the only place content lives: every page fetches it at load,
// so editing content needs no rebuild. A rebuild is only needed when a project
// is added, removed or re-slugged, because that is what creates its page.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';

const data = JSON.parse(readFileSync('board.json', 'utf8'));

const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slugOf = (p, i) => p.slug || `project-${i + 1}`;

function shell({ view, slug, root, title, desc }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#08090b">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}styles.css">
</head>
<body data-view="${view}" data-slug="${esc(slug)}" data-root="${root}">
<main class="wrap">
  <div id="app"></div>
  <noscript><p>الصفحة محتاجة JavaScript عشان تقرا ملف البيانات وتعرضه. من غيره مش هتشوف غير العنوان.</p></noscript>
</main>
<script src="${root}app.js"></script>
</body>
</html>
`;
}

// project pages
const live = new Set();
(data.projects || []).forEach((p, i) => {
  const slug = slugOf(p, i);
  live.add(slug);
  mkdirSync(`p/${slug}`, { recursive: true });
  writeFileSync(`p/${slug}/index.html`, shell({
    view: 'item',
    slug,
    root: '../../',
    title: `${p.name} — لوحة غرفة العمليات`,
    desc: p.state || 'صفحة مشروع',
  }));
});

// drop pages for projects that no longer exist
if (existsSync('p')) {
  for (const d of readdirSync('p')) {
    if (!live.has(d)) rmSync(`p/${d}`, { recursive: true, force: true });
  }
}

// the board
writeFileSync('index.html', shell({
  view: 'board',
  slug: '',
  root: '',
  title: 'لوحة غرفة العمليات',
  desc: 'اللي مستني منك، ومشاريعك واقفة فين. صورة مكتوبة من ملف واحد، مش بث مباشر.',
}));

console.log(`built ${live.size} project page(s) + board`);
