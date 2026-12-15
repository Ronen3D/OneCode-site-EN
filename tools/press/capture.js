// Capture press articles: full-page PNG, MHTML, raw HTML, metadata + article text.
// Usage: node capture.js <outDir> <slug> <url> [<slug> <url> ...]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [outDir, ...pairs] = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: 'he-IL',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
  });
  for (let i = 0; i < pairs.length; i += 2) {
    const slug = pairs[i], url = pairs[i + 1];
    const dir = path.join(outDir, slug);
    fs.mkdirSync(dir, { recursive: true });
    const page = await ctx.newPage();
    const info = { slug, url, capturedAt: new Date().toISOString() };
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      info.status = resp && resp.status();
      info.finalUrl = page.url();
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      // scroll to trigger lazy images
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 250)); }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(2500);
      // close common popups/overlays
      for (const sel of ['button[aria-label*="סגור"]', 'button[aria-label*="Close"]', '[class*="close"]:visible']) {
        try { const b = page.locator(sel).first(); if (await b.isVisible({ timeout: 500 })) await b.click({ timeout: 1000 }); } catch (e) {}
      }
      const meta = await page.evaluate(() => {
        const m = n => { const e = document.querySelector('meta[property="' + n + '"],meta[name="' + n + '"]'); return e ? e.content : null; };
        const art = document.querySelector('article') || document.querySelector('main') || document.body;
        const imgs = Array.from(art.querySelectorAll('img')).map(i => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight })).filter(i => i.w >= 200);
        return {
          title: document.title, ogTitle: m('og:title'), ogImage: m('og:image'), ogDescription: m('og:description'),
          published: m('article:published_time') || m('og:published_time') || m('pubdate'),
          siteName: m('og:site_name'), text: art.innerText, images: imgs
        };
      });
      Object.assign(info, meta);
      fs.writeFileSync(path.join(dir, 'page.html'), await page.content());
      const cdp = await ctx.newCDPSession(page);
      const { data } = await cdp.send('Page.captureSnapshot', { format: 'mhtml' });
      fs.writeFileSync(path.join(dir, 'page.mhtml'), data);
      await page.screenshot({ path: path.join(dir, 'fullpage.png'), fullPage: true });
      info.ok = true;
    } catch (e) {
      info.ok = false; info.error = String(e);
    }
    fs.writeFileSync(path.join(dir, 'info.json'), JSON.stringify(info, null, 2));
    console.log(slug, info.ok, info.status, info.finalUrl, (info.text || '').length, info.error || '');
    await page.close();
  }
  await browser.close();
})();
