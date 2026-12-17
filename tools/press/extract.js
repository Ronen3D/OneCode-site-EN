// Re-visit article pages and extract the main article body: text blocks, images with captions, byline/date.
// Usage: node extract.js <outDir> <slug> <url> ...   writes <outDir>/<slug>/article.json and downloads images to <outDir>/<slug>/images/
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [outDir, ...pairs] = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'he-IL',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
  for (let i = 0; i < pairs.length; i += 2) {
    const slug = pairs[i], url = pairs[i + 1];
    const dir = path.join(outDir, slug);
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 200)); } });
      await page.waitForTimeout(2000);
      const data = await page.evaluate(() => {
        const h1 = document.querySelector('h1');
        // pick the ancestor of h1 (or body) that contains the most <p> text, but not the whole page footer
        let best = null, bestLen = 0;
        document.querySelectorAll('article, main, section, div').forEach(el => {
          const ps = el.querySelectorAll(':scope p');
          let len = 0; ps.forEach(p => len += p.innerText.length);
          const area = el.getBoundingClientRect().width;
          if (len > bestLen * 1.05 && area < 1000) { best = el; bestLen = len; }
        });
        const root = best || document.body;
        const blocks = [];
        const walker = root.querySelectorAll('h2, h3, h4, p, blockquote, li, figure, img');
        const seenImg = new Set();
        walker.forEach(el => {
          if (el.closest('aside, nav, footer')) return;
          const tag = el.tagName.toLowerCase();
          if (tag === 'img' || tag === 'figure') {
            const img = tag === 'img' ? el : el.querySelector('img');
            if (!img || seenImg.has(img)) return;
            if ((img.naturalWidth || 0) < 250) return;
            seenImg.add(img);
            const fig = img.closest('figure');
            const cap = fig ? (fig.querySelector('figcaption') || {}).innerText : '';
            blocks.push({ type: 'img', src: img.currentSrc || img.src, alt: img.alt, w: img.naturalWidth, h: img.naturalHeight, caption: cap || '' });
            return;
          }
          if (tag === 'li' && el.closest('p')) return;
          const t = el.innerText.trim();
          if (!t) return;
          if (el.parentElement && el.parentElement.closest('p, blockquote, li') && tag !== 'li') return;
          blocks.push({ type: tag, text: t });
        });
        // header image (above the body) if any
        const m = n => { const e = document.querySelector('meta[property="' + n + '"],meta[name="' + n + '"]'); return e ? e.content : null; };
        return { h1: h1 ? h1.innerText.trim() : document.title, ogImage: m('og:image'), description: m('og:description') || m('description'),
          published: m('article:published_time'), bodyChars: bestLen, blocks };
      });
      fs.mkdirSync(path.join(dir, 'images'), { recursive: true });
      let n = 0;
      for (const b of data.blocks.filter(b => b.type === 'img')) {
        try {
          const r = await ctx.request.get(b.src, { timeout: 30000 });
          const ct = r.headers()['content-type'] || '';
          const ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : ct.includes('gif') ? 'gif' : 'jpg';
          const f = 'img' + (++n) + '.' + ext;
          fs.writeFileSync(path.join(dir, 'images', f), await r.body());
          b.local = 'images/' + f;
        } catch (e) { b.error = String(e); }
      }
      if (data.ogImage) {
        try { const r = await ctx.request.get(data.ogImage); fs.writeFileSync(path.join(dir, 'images', 'og-image.jpg'), await r.body()); data.ogLocal = 'images/og-image.jpg'; } catch (e) {}
      }
      fs.writeFileSync(path.join(dir, 'article.json'), JSON.stringify(data, null, 2));
      console.log(slug, data.bodyChars, data.blocks.length, data.blocks.filter(b => b.type === 'img').length);
    } catch (e) { console.log(slug, 'ERR', String(e)); }
    await page.close();
  }
  await browser.close();
})();
