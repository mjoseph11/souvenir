#!/usr/bin/env node
/**
 * check-print-margins.js — the print file (index-print.html, BLEED=1) must put
 * every line of text exactly where the website (index.html) puts it on the
 * trimmed page.
 *
 * Why (10 Dec): a rule in style-frame.css set the hand-built pages' side
 * padding to a fixed 0.56in, overriding bleed.css, so in the print file the
 * text sat 0.44in from the trim instead of 0.56in and ran to the edges of the
 * cream text panel. check-layout.js only looks at the website, so nothing
 * caught it until the sample print came back.
 *
 * How: builds index-print.html (BLEED=1 node scripts/build.js; index.html is
 * not touched), opens both in headless Chrome, and for every page measures the
 * left and right edges of the text inside the content area, relative to the
 * trimmed page (the print sheet is 0.12in larger on each side). Any page where
 * they differ by more than 0.02in fails. The header and footer bands are left
 * out: bleed.css moves their text inward on purpose, for the 0.2in safety line.
 *
 * Run:  node scripts/check-print-margins.js     (exit 1 if any page differs)
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const root = path.resolve(__dirname, '..');
const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((p) => fs.existsSync(p));
if (!chrome) { console.error('No Chrome/Edge found. Set CHROME=/path/to/chrome.'); process.exit(2); }

execFileSync(process.execPath, [path.join(__dirname, 'build.js')], {
  cwd: root, env: { ...process.env, BLEED: '1' }, stdio: 'ignore',
});

// Runs inside the page: per page, the leftmost and rightmost text edge in the
// content area, in inches from the trimmed page's left and right edges.
const probe = (bleed) => `<script>addEventListener('load', function () {
  setTimeout(function () {
    var IN = 96, out = [];
    document.querySelectorAll('.page').forEach(function (pg, i) {
      var pr = pg.getBoundingClientRect(), L = Infinity, R = -Infinity;
      var w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
      for (var n; (n = w.nextNode());) {
        if (!n.nodeValue.trim()) continue;
        var el = n.parentElement;
        if (el.closest('.page-header, .page-footer, .m-band, .m-badge, .cover, .back-cover, script, style')) continue;
        var cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        var r = document.createRange(); r.selectNodeContents(n);
        var rects = r.getClientRects();
        for (var k = 0; k < rects.length; k++) {
          var b = rects[k]; if (!b.width) continue;
          L = Math.min(L, b.left); R = Math.max(R, b.right);
        }
      }
      out.push(L === Infinity ? null : [ (L - pr.left) / IN - ${bleed}, (pr.right - R) / IN - ${bleed} ]);
    });
    var pre = document.createElement('pre'); pre.id = 'margin-report';
    pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
  }, 1500);
});</script>`;

function measure(file, bleed) {
  const html = fs.readFileSync(path.join(root, file), 'utf8').replace('</body>', probe(bleed) + '</body>');
  const tmp = path.join(root, `.margins-${path.basename(file)}`);   // same folder, so images resolve
  fs.writeFileSync(tmp, html);
  try {
    const dom = execFileSync(chrome,
      ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--window-size=1100,1400',
       '--virtual-time-budget=60000', '--dump-dom', pathToFileURL(tmp).href],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = dom.match(/<pre id="margin-report">([\s\S]*?)<\/pre>/);
    if (!m) { console.error(`Margin report not found for ${file}.`); process.exit(2); }
    return JSON.parse(m[1]);
  } finally { fs.unlinkSync(tmp); }
}

const web = measure('index.html', 0);
const print = measure('index-print.html', 0.12);
if (web.length !== print.length) {
  console.error(`✗ Page count differs: website ${web.length}, print file ${print.length}.`);
  process.exit(1);
}
const bad = [];
web.forEach((w, i) => {
  const p = print[i];
  if (!w || !p) return;
  const dl = p[0] - w[0], dr = p[1] - w[1];
  if (Math.abs(dl) > 0.02 || Math.abs(dr) > 0.02)
    bad.push(`  p${i + 1}: website ${w[0].toFixed(2)}/${w[1].toFixed(2)}in, print ${p[0].toFixed(2)}/${p[1].toFixed(2)}in (left/right from the trim)`);
});
if (!bad.length) { console.log(`✓ Print margins match the website (${web.length} pages).`); process.exit(0); }
console.error(`✗ Print file text sits differently from the website on ${bad.length} page(s):\n${bad.join('\n')}`);
process.exit(1);
