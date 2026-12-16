#!/usr/bin/env python3
"""
Write the page title, description and share-preview tags (Open Graph) into the
<head> of every page, so links shared on WhatsApp, LinkedIn or Facebook show the
right title, text and image, and search engines get a canonical address.

Blog posts and projects take their text and image from site/data/site-data.json;
a 1200x630 share image is made for each of them in site/images/share/.
Other pages keep their own <title> and description and use the site image.

    python tools/site/build_meta.py                      # for https://onecodeworks.com/
    python tools/site/build_meta.py --base https://x/ --site <dir>   # e.g. a preview copy

Share previews need absolute addresses, which is why the base URL is a parameter.
Needs Pillow.
"""
import argparse
import html
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_BASE = 'https://onecodeworks.com/'
DEFAULT_IMAGE = 'images/share/onecode.jpg'
CATEGORIES = {
    'category/news/': 'News', 'category/general/': 'General', 'category/news/articles/': 'Articles',
    'category/news/articles/3d-articles/': '3D', 'category/html-5/': 'HTML 5',
}
START, END = '<!-- meta:start (tools/site/build_meta.py) -->', '<!-- meta:end -->'


def plain(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()


def shorten(s, n=158):
    if len(s) <= n:
        return s
    cut = s.rfind(' ', 0, n)
    return s[:cut if cut > 60 else n].rstrip(' ,;:–—-') + '…'


def share_image(site, src_rel, name):
    """Cover-crop a picture to 1200x630 JPEG (what WhatsApp/Facebook expect)."""
    out_rel = 'images/share/%s.jpg' % name
    src, out = site / src_rel, site / out_rel
    if not src.exists():
        return DEFAULT_IMAGE
    if out.exists() and out.stat().st_mtime >= src.stat().st_mtime:
        return out_rel
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGB', im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert('RGB')
    tw, th = 1200, 630
    scale = max(tw / im.width, th / im.height)
    im = im.resize((max(tw, round(im.width * scale)), max(th, round(im.height * scale))), Image.LANCZOS)
    left, top = (im.width - tw) // 2, max(0, (im.height - th) // 3)
    im.crop((left, top, left + tw, top + th)).save(out, 'JPEG', quality=82, optimize=True, progressive=True)
    return out_rel


def esc(s):
    return html.escape(s, quote=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default=DEFAULT_BASE)
    ap.add_argument('--site', default=str(ROOT / 'site'))
    a = ap.parse_args()
    base = a.base.rstrip('/') + '/'
    site = Path(a.site)
    (site / 'images' / 'share').mkdir(parents=True, exist_ok=True)
    data = json.loads((site / 'data' / 'site-data.json').read_text(encoding='utf-8'))
    posts = {p['slug']: p for p in data['blogPosts'] if not p.get('archived')}
    projects = {p['slug']: p for p in data['projects']}

    n = 0
    for path in sorted(site.rglob('index.html')):
        rel = path.relative_to(site).as_posix()
        if rel.startswith(('press/', 'data/')):
            continue
        s = path.read_text(encoding='utf-8')
        if 'http-equiv="refresh"' in s:
            continue  # redirect pages
        url_path = rel[:-len('index.html')]
        title_m = re.search(r'<title>(.*?)</title>', s, re.S)
        desc_m = re.search(r'<meta name="description" content="([^"]*)"', s)
        title = plain(title_m.group(1)) if title_m else 'OneCode'
        desc = plain(desc_m.group(1)) if desc_m else ''
        image = DEFAULT_IMAGE
        og_type = 'website'
        parts = url_path.strip('/').split('/')
        if parts[0] == 'blog' and len(parts) == 2 and parts[1] in posts:
            p = posts[parts[1]]
            title = plain(p['title']) + ' | OneCode'
            desc = shorten(plain(p['excerpt']))
            image = share_image(site, p['imageUrl'], 'post-' + p['slug'])
            og_type = 'article'
        elif parts[0] == 'project' and len(parts) == 2 and parts[1] in projects:
            p = projects[parts[1]]
            title = plain(p['title']) + ' | OneCode Projects'
            desc = shorten(plain(p['description']))
            image = share_image(site, p['imageUrl'], 'project-' + p['slug'])
        elif url_path in CATEGORIES:
            title = 'News: %s | OneCode' % CATEGORIES[url_path]
            desc = 'OneCode news and articles in the %s category.' % CATEGORIES[url_path]
        if not desc or desc == title:
            desc = 'OneCode builds apps, games and 3D experiences for mobile, web and desktop.'

        block = '\n  '.join([
            START,
            '<title>%s</title>' % esc(title),
            '<meta name="description" content="%s">' % esc(desc),
            '<link rel="canonical" href="%s">' % esc(base + url_path),
            '<meta property="og:type" content="%s">' % og_type,
            '<meta property="og:site_name" content="OneCode">',
            '<meta property="og:locale" content="en_US">',
            '<meta property="og:url" content="%s">' % esc(base + url_path),
            '<meta property="og:title" content="%s">' % esc(title),
            '<meta property="og:description" content="%s">' % esc(desc),
            '<meta property="og:image" content="%s">' % esc(base + image),
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            '<meta name="twitter:card" content="summary_large_image">',
            END,
        ])
        # drop the old tags (and any earlier generated block), then insert the new block
        s = re.sub(re.escape(START) + r'.*?' + re.escape(END) + r'\n?\s*', '', s, flags=re.S)
        s = re.sub(r'\s*<title>.*?</title>', '', s, count=1, flags=re.S)
        s = re.sub(r'\s*<meta name="description"[^>]*>', '', s)
        s = re.sub(r'\s*<link rel="canonical"[^>]*>', '', s)
        s = re.sub(r'\s*<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>', '', s)
        s = re.sub(r'(<meta name="viewport"[^>]*>)', lambda m: m.group(1) + '\n  ' + block, s, count=1)
        path.write_text(s, encoding='utf-8', newline='\n')
        n += 1
    print('pages updated:', n)


if __name__ == '__main__':
    main()
