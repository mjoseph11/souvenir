#!/usr/bin/env node
/* Builds the web edition of a souvenir section: the same writing and photos as
   the book, reflowed into one scrolling page that reads well on a phone
   (Mathew 9 Dec: "Now this looks like a book. How would you make like a web page").
   The book's hand-built pages are laid out for paper (fixed inches, floats sized
   for an 8.5in page, paragraphs split across pages), so this reads their
   page-content, joins split paragraphs, drops the fixed sizes and styles it afresh.
   Usage: node scripts/build-web.js   -> history.html */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const outline = JSON.parse(read('data/outline.json'));
const history = outline.sections.find((s) => s.items.some((i) => i.file === 'src/pages/history-timeline.html'));

// Chapters of the web page, in book order. "files" match by prefix.
const CHAPTERS = [
  { id: 'christianity-in-india', nav: 'Christianity in India', files: 'history-nasrani-' },
  { id: 'pilgrimage', nav: 'A Pilgrimage of Faith', files: 'history-pilgrimage-' },
  { id: 'timeline', nav: 'Timeline', files: 'history-timeline' },
  { id: 'founding-members', nav: 'Founding Members', files: 'charter-families' },
  { id: 'in-memoriam', nav: 'In Memoriam', files: 'in-memoriam-members' },
  { id: 'building', nav: 'Building Our Church', files: 'history-construction-' },
  { id: 'trustees', nav: 'Trustees & Secretaries', files: 'past-trustees' },
];

function pageContent(html) {
  const start = html.indexOf('<div class="page-content"');
  const end = html.lastIndexOf('<div class="page-footer"');
  if (start < 0 || end < 0) throw new Error('no page-content');
  return html.slice(html.indexOf('>', start) + 1, end).replace(/\s*<\/div>\s*$/, '');
}

function clean(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<style>[\s\S]*?<\/style>/g, '')
    .replace(/\s(style|data-ar)="[^"]*"/g, '')
    .replace(/<img /g, '<img loading="lazy" ')
    .replace(/<div class="org-el">\s*<\/div>/g, '');
}

// A paragraph the book split over two pages: class "split-head" ends one page,
// "split-tail" starts the next. Join them; anything between (photos at the top
// of the next page) follows the joined paragraph.
function joinSplits(html) {
  return html.replace(/<p class="org-body split-head">([\s\S]*?)<\/p>([\s\S]*?)<p class="org-body split-tail">([\s\S]*?)<\/p>/g,
    (_, a, between, b) => `<p class="org-body">${a.trim()} ${b.trim()}</p>${between}`);
}

const files = history.items.filter((i) => i.file).map((i) => i.file);
const chapters = CHAPTERS.map((c) => {
  const mine = files.filter((f) => path.basename(f).startsWith(c.files));
  if (!mine.length) throw new Error(`no pages for ${c.id}`);
  return { ...c, html: joinSplits(clean(mine.map((f) => pageContent(read(f))).join('\n'))) };
});

// The Golden Jubilee picture pages, as full-width pictures
const pictures = history.items.filter((i) => i.fullpage && /^PICTURES:/.test(i.label || ''))
  .map((i) => `<figure class="pic"><img loading="lazy" src="${esc(i.fullpage.src)}" alt="${esc(i.fullpage.alt || i.label)}"></figure>`);
if (pictures.length) chapters.push({ id: 'jubilee-pictures', nav: 'Jubilee Pictures', html: `<h2 class="org-title">Golden Jubilee in Pictures</h2>\n${pictures.join('\n')}` });

// Navigation (Mathew 9 Dec: "Difficult to navigate"): a contents list at the top and in a
// Contents panel reachable from anywhere, the era headings inside long chapters as
// sub-entries, the current chapter named in the top bar, and "Next" at each chapter's end.
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
for (const c of chapters) {
  c.subs = [];
  c.html = c.html.replace(/<h2 class="org-era">([\s\S]*?)<\/h2>/g, (_, t) => {
    const id = `${c.id}-${c.subs.length + 1}`;
    c.subs.push({ id, title: strip(t) });
    return `<h2 class="org-era" id="${id}">${t}</h2>`;
  });
}
const tocList = `<ol class="toc-list">${chapters.map((c) => `<li><a href="#${c.id}">${esc(c.nav)}</a>${c.subs.length > 1 ? `<ul>${c.subs.map((x) => `<li><a href="#${x.id}">${esc(x.title)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>`;
const body = chapters.map((c, i) => {
  const next = chapters[i + 1];
  const foot = `<p class="chapter-foot">${next ? `<a class="next" href="#${next.id}">Next: ${esc(next.nav)} →</a>` : ''}<a href="#contents">↑ Contents</a></p>`;
  return `<section class="chapter" id="${c.id}" data-nav="${esc(c.nav)}">\n${c.html}\n${foot}\n</section>`;
}).join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Our History · St. Gregorios Malankara Orthodox Church, 1976–2026</title>
<meta name="description" content="Fifty years of St. Gregorios Malankara Orthodox Church, Bensalem, Pennsylvania: from the first Malayalam service in Philadelphia to the Golden Jubilee.">
<!-- Generated by scripts/build-web.js from the souvenir's history pages — edit src/pages, not this file. -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap">
<style>
:root { --maroon:#6B0000; --gold:#C9A227; --gold-dark:#8A6D12; --cream:#FBF6EC; --ink:#2A1410; --soft:#5A4A42; --line:#E3D3B4; }
* { box-sizing:border-box; }
html { scroll-behavior:smooth; scroll-padding-top:64px; }
body { margin:0; background:var(--cream); color:var(--ink); font:19px/1.6 'EB Garamond', Georgia, serif; -webkit-text-size-adjust:100%; }
img { max-width:100%; height:auto; display:block; }
a { color:var(--maroon); }

.hero { background:var(--maroon); color:var(--cream); text-align:center; padding:48px 20px 40px; }
.hero .eyebrow { font:600 13px/1.4 Arial, sans-serif; letter-spacing:.16em; text-transform:uppercase; color:#E5C66B; margin:0 0 12px; }
.hero h1 { font-size:clamp(40px, 9vw, 64px); line-height:1.05; margin:0; font-weight:600; }
.hero p.sub { font-style:italic; font-size:21px; margin:12px 0 0; color:#F1E2C8; }

.bar { position:sticky; top:0; z-index:5; background:var(--maroon); color:#F1E2C8; display:flex; align-items:center; gap:10px; padding:8px 12px; font:600 14px/1.2 Arial, sans-serif; }
.bar .home { color:#E5C66B; text-decoration:none; flex:none; }
.bar .here { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:400; }
.bar button { flex:none; font:600 14px/1 Arial, sans-serif; color:var(--maroon); background:#E5C66B; border:none; border-radius:999px; padding:10px 14px; cursor:pointer; }
.menu { position:fixed; inset:0; z-index:10; background:rgba(30,4,4,.55); }
.menu-in { position:absolute; top:0; right:0; bottom:0; width:min(88vw, 380px); background:var(--cream); overflow-y:auto; padding:18px 20px 40px; border-left:3px solid var(--gold); }
.menu-title { font:600 13px/1 Arial, sans-serif; letter-spacing:.14em; text-transform:uppercase; color:var(--gold-dark); margin:4px 0 12px; }
body.menu-open { overflow:hidden; }
.toc { margin:24px 0 8px; padding:18px 20px; background:#F3E9D6; border-top:4px solid var(--gold); }
.toc h2 { font-size:26px; color:var(--maroon); margin:0 0 8px; }
.toc-list { margin:0; padding-left:24px; }
.toc-list > li { padding:6px 0; border-bottom:1px solid var(--line); font-size:20px; }
.toc-list > li:last-child { border-bottom:none; }
.toc-list a { text-decoration:none; color:var(--maroon); font-weight:600; display:block; padding:4px 0; }
.toc-list ul { list-style:none; padding:0 0 4px 12px; margin:0; }
.toc-list ul li { padding:0; font-size:17px; }
.toc-list ul a { font-weight:400; color:var(--soft); padding:5px 0; }
.chapter-foot { display:flex; flex-wrap:wrap; gap:12px 20px; justify-content:space-between; align-items:center; margin-top:28px; font:600 15px/1.3 Arial, sans-serif; }
.chapter-foot a { text-decoration:none; color:var(--maroon); }
.chapter-foot a.next { background:var(--maroon); color:#F1E2C8; padding:12px 16px; border-radius:6px; }

main { max-width:760px; margin:0 auto; padding:8px 20px 40px; }
.chapter { padding-top:28px; border-bottom:1px solid var(--line); padding-bottom:28px; }
.chapter:last-child { border-bottom:none; }

.org-title, .section-heading h2 { font-size:clamp(30px, 6vw, 40px); line-height:1.15; color:var(--maroon); margin:8px 0 6px; font-weight:600; text-align:left; }
.org-era, .org-h { font-size:27px; line-height:1.2; color:var(--maroon); margin:34px 0 4px; font-weight:600; }
.org-sub, .section-heading p { font-style:italic; color:var(--gold-dark); font-size:20px; margin:0 0 6px; }
.org-rule, .gold-rule { width:72px; height:3px; background:var(--gold); margin:10px 0 18px; }
.org-body, .chapter p { margin:0 0 16px; }
.org-motto { text-align:center; font-style:italic; color:var(--maroon); font-size:22px; margin:24px 0; }
.m-sign { text-align:right; font-style:italic; color:var(--soft); margin-top:12px; }
.section-heading { margin-bottom:8px; }

figure { margin:0; }
figcaption, .org-caption { font:14px/1.35 Arial, sans-serif; color:var(--soft); margin-top:6px; text-align:center; }
.hist-float, .org-float { display:flow-root; margin:0 0 16px; }
.hist-float .hist-fig, .org-float .org-fig, .org-float figure { float:left; width:40%; max-width:240px; margin:4px 18px 8px 0; }
.hist-float.right .hist-fig, .org-float.right .org-fig, .org-float.right figure { float:right; margin:4px 0 8px 18px; }
.mb-row { display:flex; flex-wrap:wrap; gap:10px; margin:8px 0 20px; }
.mb-row figure { flex:1 1 200px; }
.mb-row img { width:100%; }
.org-photo img { width:100%; margin:8px 0; }
figure.pic { margin:0 0 18px; }
figure.pic img { width:100%; border:1px solid var(--line); }

.tlx-item { display:grid; grid-template-columns:92px 1fr; gap:14px; padding:10px 0; border-top:1px solid var(--line); }
.tlx-item.same { border-top:1px dashed var(--line); }
.tlx-when { text-align:right; }
.tlx-year { display:block; font-weight:700; color:var(--maroon); font-size:22px; line-height:1.1; }
.tlx-date { display:block; font:600 13px/1.3 Arial, sans-serif; color:var(--gold-dark); margin-top:2px; }
.tlx-text { line-height:1.45; }

.chapter ul { list-style:none; padding:0; margin:12px 0; }
.chapter li { padding:4px 0; border-bottom:1px solid var(--line); }
.imm-clergy { color:var(--maroon); font-weight:600; margin:12px 0; }
.imm-clergy p { margin:0 0 4px; }
.imm-list { columns:2; column-gap:24px; }
.imm-list li { break-inside:avoid; border-bottom:none; padding:2px 0; }
.imm-close { font-style:italic; color:var(--maroon); text-align:center; margin-top:20px; }
.trustee-cols { overflow-x:auto; }
.trustee-table { border-collapse:collapse; width:100%; font-size:17px; }
.trustee-table th { text-align:left; font:600 13px/1.3 Arial, sans-serif; text-transform:uppercase; letter-spacing:.06em; color:var(--gold-dark); border-bottom:2px solid var(--gold); padding:8px 6px; }
.trustee-table td { padding:7px 6px; border-bottom:1px solid var(--line); vertical-align:top; }
.trustee-table td.yr { font-weight:700; color:var(--maroon); white-space:nowrap; }

footer { background:var(--maroon); color:#F1E2C8; text-align:center; padding:28px 20px 36px; font-size:17px; }
footer a { color:#E5C66B; }
@media (min-width:820px) { .imm-list { columns:3; } .tlx-cols { columns:2; column-gap:40px; } .tlx-item { break-inside:avoid; } }
</style>
</head>
<body>
<header class="hero" id="top">
  <p class="eyebrow">St. Gregorios Malankara Orthodox Church · Bensalem, PA</p>
  <h1>Our History</h1>
  <p class="sub">Fifty years of faith, 1976–2026</p>
</header>
<div class="bar"><a class="home" href="#top">Our History</a><span class="here" id="here"></span><button type="button" id="menu-btn" aria-expanded="false" aria-controls="menu">☰ Contents</button></div>
<div class="menu" id="menu" hidden><div class="menu-in"><p class="menu-title">Contents</p>${tocList}</div></div>
<main>
<nav class="toc" id="contents" aria-label="Contents"><h2>Contents</h2>${tocList}</nav>
${body}
</main>
<footer>
  <p>From the Golden Jubilee Souvenir, 1976–2026.</p>
  <p><a href="soft-copy.html">Read the souvenir as a book</a> · <a href="https://www.sgmoc.org">www.sgmoc.org</a></p>
</footer>
<script>
const btn = document.getElementById('menu-btn'), menu = document.getElementById('menu'), here = document.getElementById('here');
function setMenu(open) { menu.hidden = !open; btn.setAttribute('aria-expanded', open); document.body.classList.toggle('menu-open', open); }
btn.onclick = () => setMenu(menu.hidden);
menu.addEventListener('click', (e) => { if (e.target.closest('a') || e.target === menu) setMenu(false); });
const chs = [...document.querySelectorAll('.chapter')];
function mark() { let cur = ''; for (const c of chs) if (c.getBoundingClientRect().top < 120) cur = c.dataset.nav; here.textContent = cur; }
addEventListener('scroll', mark, { passive: true }); mark();
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, 'history.html'), html);
console.log(`✓ history.html: ${chapters.length} chapters, ${(html.match(/<img /g) || []).length} pictures, ${Math.round(html.length / 1024)} KB`);
