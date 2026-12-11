#!/usr/bin/env node
/* Copies only what the published pages use into _site/ for GitHub Pages.
   The repo holds ~380 MB of images (logo variants, review copies, originals);
   publishing all of it made Pages deploys slow and often fail. Each published
   page is scanned for local src=, href= and url(...) references.
   Usage: node scripts/pack-site.js [outDir]   (default _site) */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.resolve(root, process.argv[2] || '_site');
// The full book (index.html, index-print.html) is no longer published: it went for
// printing on 10 Dec 2026, and the family pages and photos shouldn't stay open to
// everyone online (Member Pages group 9 Dec; Manoj: "can take down" after printing).
// The site root gets a short landing page instead (written below). compare.html,
// preview-style.html and the review pages are dev tools.
const pages = ['status.html', 'how-we-made-it.html', 'soft-copy.html', 'history.html', 'wiki.html'].filter((f) => fs.existsSync(path.join(root, f)));

const decode = (s) => {
  s = s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  try { return decodeURIComponent(s); } catch { return s; }
};
const files = new Set(['.nojekyll', ...pages]);
const missing = new Set();
const ref = /(?:\bsrc|\bhref)\s*=\s*"([^"]+)"|(?:\bsrc|\bhref)\s*=\s*'([^']+)'|url\(\s*(?:"([^"]+)"|'([^']+)'|([^)'"\s]+))\s*\)/g;

for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  for (const m of html.matchAll(ref)) {
    let u = m.slice(1).find(Boolean);
    if (!u || /^(?:[a-z]+:|\/\/|#|data:)/i.test(u)) continue; // external, anchors, inline data
    u = decode(u.split(/[?#]/)[0]).replace(/^\.\//, '').replace(/^\//, '');
    if (!u) continue;
    if (fs.existsSync(path.join(root, u)) && fs.statSync(path.join(root, u)).isFile()) files.add(u);
    else missing.add(`${page}: ${u}`);
  }
}

fs.rmSync(out, { recursive: true, force: true });
let bytes = 0;
for (const f of files) {
  const src = path.join(root, f);
  if (!fs.existsSync(src)) continue;
  const dst = path.join(out, f);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  bytes += fs.statSync(src).size;
}
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>SGMOC Golden Jubilee Souvenir 1976–2026</title>
<style>body{font-family:Georgia,serif;max-width:36em;margin:3em auto;padding:0 1.2em;color:#2a2a2a;line-height:1.5}
h1{color:#6B0000;font-weight:normal}a{color:#6B0000}li{margin:.4em 0}</style></head>
<body><h1>SGMOC Golden Jubilee Souvenir 1976–2026</h1>
<p>The souvenir has gone to print, so the full book is no longer online.</p>
<ul>
<li><a href="history.html">Our History</a></li>
<li><a href="how-we-made-it.html">How we made the souvenir</a></li>
</ul>
<p><a href="https://www.sgmoc.org">St. Gregorios Malankara Orthodox Church</a> · Bensalem, PA</p>
</body></html>
`);
console.log(`✓ ${out}: ${files.size} files, ${(bytes / 1048576).toFixed(1)} MB`);
if (missing.size) console.log(`  ${missing.size} referenced file(s) not found:\n  ` + [...missing].slice(0, 20).join('\n  '));
