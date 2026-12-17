// For each article: load slowly so lazy images render, take a full-page screenshot,
// crop it to the article column (headline -> end of body) and save a web-friendly snapshot.
// Also re-extracts article text with a block-level walker (fallback for sites without <p>).
// Usage: node snapshot.js <archiveDir> <slug> <url> ...
const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

(async () => {
  const [outDir, ...pairs] = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, locale: 'he-IL',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  for (let i = 0; i < pairs.length; i += 2) {
    const slug = pairs[i], url = pairs[i + 1];
    const dir = path.join(outDir, slug);
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 300)); }
        // force lazy images
        document.querySelectorAll('img[loading="lazy"]').forEach(img => { img.loading = 'eager'; });
        await Promise.all(Array.from(document.images).filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 8000); })));
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(2000);
      const info = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        const sy = window.scrollY;
        // find article container: smallest ancestor of h1 with lots of text, else largest-text narrow element
        let root = null, best = 0;
        document.querySelectorAll('article, main, section, div').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.width > 1000 || r.width < 400) return;
          const len = el.innerText.length;
          if (len > best * 1.1) { best = len; root = el; }
        });
        // prefer an element that contains both h1 and the body
        let anc = h1;
        while (anc && anc !== document.body) {
          const r = anc.getBoundingClientRect();
          if (r.width <= 1000 && anc.innerText.length >= best * 0.8) { root = anc; break; }
          anc = anc.parentElement;
        }
        const rr = root.getBoundingClientRect();
        const hr = h1 ? h1.getBoundingClientRect() : rr;
        // find last real paragraph inside root to cut off "related" widgets
        let bottom = rr.bottom;
        const cm = document.querySelector('#comments, .comments-area, #wpdiscuz, [id*="wpdiscuz"], .wpd-thread-wrapper');
        if (cm) { const ct = cm.getBoundingClientRect().top; if (ct > hr.bottom && ct < bottom) bottom = ct; }
        document.querySelectorAll('body *').forEach(el => { const ps = getComputedStyle(el).position; if (ps === 'fixed' || ps === 'sticky') el.style.setProperty('display', 'none', 'important'); });
        const blocks = [];
        const isBlockLeaf = el => !Array.from(el.children).some(c => ['P', 'DIV', 'H2', 'H3', 'H4', 'UL', 'OL', 'FIGURE', 'BLOCKQUOTE', 'SECTION'].includes(c.tagName));
        root.querySelectorAll('h2, h3, h4, p, li, blockquote, div, img').forEach(el => {
          if (el.closest('aside, nav, footer, [class*="related" i], [class*="recommend" i]')) return;
          const tag = el.tagName.toLowerCase();
          if (tag === 'img') {
            if ((el.naturalWidth || 0) >= 250) blocks.push({ type: 'img', src: el.currentSrc || el.src, alt: el.alt, w: el.naturalWidth, h: el.naturalHeight });
            return;
          }
          if (tag === 'div' && !isBlockLeaf(el)) return;
          if (el.parentElement && el.parentElement.closest('p, li, blockquote, h2, h3, h4')) return;
          const t = (el.innerText || '').trim();
          if (!t || t.length < 2) return;
          blocks.push({ type: tag === 'div' ? 'p' : tag, text: t });
        });
        return { crop: { left: Math.min(rr.left, hr.left) - 30, top: Math.min(rr.top, hr.top) + sy - 60, right: Math.max(rr.right, hr.right) + 30, bottom: bottom + sy + 30 },
          pageH: document.documentElement.scrollHeight, blocks, h1: h1 ? h1.innerText.trim() : '' };
      });
      const full = path.join(dir, 'fullpage.png');
      await page.screenshot({ path: full, fullPage: true });
      const meta = await sharp(full).metadata();
      const c = info.crop;
      const left = Math.max(0, Math.floor(c.left)), top = Math.max(0, Math.floor(c.top));
      const width = Math.min(meta.width - left, Math.ceil(c.right - c.left));
      const height = Math.min(meta.height - top, Math.ceil(c.bottom - c.top));
      await sharp(full).extract({ left, top, width, height }).webp({ quality: 74 }).toFile(path.join(dir, 'snapshot.webp'));
      fs.writeFileSync(path.join(dir, 'blocks2.json'), JSON.stringify(info, null, 2));
      console.log(slug, 'crop', left, top, width, height, 'blocks', info.blocks.length, 'chars', info.blocks.reduce((a, b) => a + (b.text || '').length, 0));
    } catch (e) { console.log(slug, 'ERR', String(e).slice(0, 300)); }
    await page.close();
  }
  await browser.close();
})();
