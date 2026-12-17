#!/usr/bin/env python3
"""
Build the archived copies of press articles that the site falls back to.

Input:  press-archive/<slug>/   (made by the capture scripts: article.json, blocks2.json,
                                 images/, snapshot.webp, info.json)
        site/data/site-data.json (posts with "archiveUrl" and "press")
Output: site/press/<slug>/index.html + snapshot.webp + images/
        site/press/index.html (list of all archived articles)

Run from the repository root:  python tools/press/build_press_archive.py
Needs Pillow (pip install pillow).
"""
import html
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / 'press-archive'
SITE = ROOT / 'site'
OUT = SITE / 'press'

MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
          'September', 'October', 'November', 'December']

# Text that belongs to the newspaper's page furniture, not to the article
DROP_EXACT = {
    'הדפסת כתבה זמינה למנויים בלבד',
    'ללא פרסומות ותמונות, ובהגשה נוחה להדפסה',
    'טכנולוגי', 'מדור טכנולוגי', 'ניהול וצמיחה', "אנשי מפתח - ''קרן זוית''",
    'דברו אליי:', 'לינקדין-', 'keren-brown-tsamir', 'מייל-', '[email protected]',
    'ליצירת קשר',
}
# Lines containing these are dropped (obfuscated e-mails, personal contact lines)
DROP_CONTAINS = ('email protected', 'google.co.il', "ההומפייג' שלי")
# Stop reading the page at these (comments, "more from the site" widgets)
STOP_STARTS = ('מדי פעם אנחנו מארחים', 'Labels')
# Short lines that are credits, not section headings
KEEP_AS_P = ('בשיתוף', 'ניהול והפקה', 'קרדיט', 'צילום', 'מאת ', 'הכותבת', 'עו"ד קרן בראון צמיר')


def esc(s):
    return html.escape(str(s or ''), quote=True)


def numeric_date(english):
    m = re.match(r'(\w+) (\d+), (\d{4})', english or '')
    if not m:
        return english or ''
    return '%d.%d.%d' % (int(m.group(2)), MONTHS.index(m.group(1)) + 1, int(m.group(3)))


def load_blocks(adir):
    """Article blocks, preferring the richer of the two extractions."""
    a = json.loads((adir / 'article.json').read_text(encoding='utf-8'))
    blocks = a.get('blocks', [])
    chars = sum(len(b.get('text', '')) for b in blocks)
    b2file = adir / 'blocks2.json'
    if chars < 1500 and b2file.exists():
        b2 = json.loads(b2file.read_text(encoding='utf-8'))
        blocks = b2.get('blocks', [])
    return a, blocks


def clean_blocks(blocks, dek, h1):
    out, seen_text, seen_img = [], set(), set()
    for b in blocks:
        t = (b.get('text') or '').strip()
        if b['type'] != 'img':
            if t.startswith(STOP_STARTS) or b['type'] == 'h2' and t == 'Labels':
                break
            t = re.sub(r'\s+', ' ', t.replace('\u00a0', ' ')).strip() if '\n' not in t else t.replace('\u00a0', ' ')
            if t in DROP_EXACT or not t or any(x in t for x in DROP_CONTAINS):
                continue
            if t == (dek or '').strip() or t == (h1 or '').strip():
                continue
            if re.match(r'^רונן צמיר \d+ ב', t):  # re-dated byline on the new Start Israel site
                continue
            if t in seen_text:
                continue
            seen_text.add(t)
            kind = b['type']
            if kind == 'p' and len(t) < 70 and not re.search(r'[.!?:"”׳\'…]$', t) and not t.startswith(KEEP_AS_P) \
                    and not re.match(r'^\d', t):
                kind = 'h3'
            if re.match(r'^(מאת|קרדיט|צילום)\s', t) and len(t) < 90:
                kind = 'credit'
            out.append({'type': kind, 'text': t})
        else:
            key = b.get('local') or b.get('src')
            dims = (b.get('w'), b.get('h'), b.get('caption', ''))
            if key in seen_img or (out and out[-1]['type'] == 'img' and out[-1].get('dims') == dims):
                continue
            seen_img.add(key)
            out.append({'type': 'img', 'local': b.get('local'), 'src': b.get('src'),
                        'caption': b.get('caption', ''), 'alt': b.get('alt', ''), 'dims': dims})
    # drop trailing tag lists
    while out and out[-1]['type'] in ('li', 'h3') and len(out[-1].get('text', '')) < 40:
        out.pop()
    return out


def save_image(adir, block, dest_dir, n):
    dest_dir.mkdir(parents=True, exist_ok=True)
    src_path = adir / block['local'] if block.get('local') else None
    tmp = None
    if not src_path or not src_path.exists():
        if not block.get('src'):
            return None
        tmp = dest_dir / ('_dl%d' % n)
        req = urllib.request.Request(block['src'], headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=60) as r:
            tmp.write_bytes(r.read())
        src_path = tmp
    im = Image.open(src_path)
    if im.mode in ('RGBA', 'LA', 'P'):
        bg = Image.new('RGB', im.size, (255, 255, 255))
        im = im.convert('RGBA')
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert('RGB')
    if im.width > 900:
        im = im.resize((900, round(im.height * 900 / im.width)), Image.LANCZOS)
    name = 'img%d.jpg' % n
    im.save(dest_dir / name, 'JPEG', quality=82, optimize=True)
    if tmp:
        tmp.unlink()
    return 'images/' + name


def source_logo(src, prefix):
    if src.get('logo'):
        return '<img class="arch-src-logo%s" src="%s%s" alt="%s">' % (
            ' is-dark' if src.get('logoDark') else '', prefix, esc(src['logo']), esc(src['name']))
    return '<span class="arch-src-logo arch-src-text">%s</span>' % esc(src['name'])


HEADER_NAV = '''<header class="arch-bar">
  <a href="../../" class="arch-bar-logo"><img src="../../images/uploads/2013/10/onecode-novision.jpg" alt="OneCode" width="170" height="28"></a>
  <a href="../../blog/{slug}/" class="arch-bar-back">&larr; Back to OneCode News</a>
</header>'''


def build_page(post, src, adir, out_dir):
    a, blocks = load_blocks(adir)
    h1 = a.get('h1') or post['title']
    dek = a.get('description') or ''
    kicker = a.get('kicker') or ''
    info = json.loads((adir / 'info.json').read_text(encoding='utf-8')) if (adir / 'info.json').exists() else {}
    captured = (info.get('capturedAt') or '')[:10]
    blocks = clean_blocks(blocks, dek, h1)

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)

    has_snapshot = (adir / 'snapshot.webp').exists()
    if has_snapshot:
        shutil.copy2(adir / 'snapshot.webp', out_dir / 'snapshot.webp')

    body = []
    n = 0
    for b in blocks:
        if b['type'] == 'img':
            n += 1
            rel = save_image(adir, b, out_dir / 'images', n)
            if not rel:
                continue
            cap = b.get('caption') or ''
            body.append('<figure><img src="%s" alt="%s" loading="lazy">%s</figure>' % (
                rel, esc(b.get('alt') or cap or h1), ('<figcaption>%s</figcaption>' % esc(cap)) if cap else ''))
        elif b['type'] in ('h2', 'h3', 'h4'):
            body.append('<h2>%s</h2>' % esc(b['text']))
        elif b['type'] == 'li':
            body.append('<p class="arch-li">%s</p>' % esc(b['text']))
        elif b['type'] == 'credit':
            body.append('<p class="arch-credit">%s</p>' % esc(b['text']))
        elif b['type'] == 'blockquote':
            body.append('<blockquote>%s</blockquote>' % esc(b['text']).replace('\n', '<br>'))
        else:
            body.append('<p>%s</p>' % esc(b['text']).replace('\n', '<br>'))

    original = post['externalUrl']
    name = src['name']
    date = post['date']
    title_plain = re.sub(r'<[^>]+>', ' ', post['title'])

    tabs = ''
    snapshot_view = ''
    if has_snapshot:
        tabs = '''<div class="arch-tabs" role="tablist" aria-label="How to view the article">
    <button type="button" role="tab" id="tab-snapshot" aria-controls="view-snapshot" aria-selected="true">Original layout</button>
    <button type="button" role="tab" id="tab-text" aria-controls="view-text" aria-selected="false">Text version</button>
  </div>'''
        snapshot_view = '''<section class="arch-view arch-snapshot" id="view-snapshot" role="tabpanel" aria-labelledby="tab-snapshot">
    <a href="snapshot.webp" target="_blank" rel="noopener" title="Open the full-size image">
      <img src="snapshot.webp" alt="Snapshot of the article page as published in {name}">
    </a>
    <p class="arch-snapshot-note">Snapshot of the original page{captured}. Tap the image to open it full size.</p>
  </section>'''.format(name=esc(name), captured=(', captured ' + esc(captured)) if captured else '')

    page = '''<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Archived copy: {title_plain} | OneCode</title>
  <meta name="description" content="Archived copy of an article published in {name} on {date}.">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="{original}">
  <link rel="icon" href="../../favicon.png" type="image/png">
  <link rel="stylesheet" href="../../css/press-archive.css">
</head>
<body class="arch-page src-{source_key}">

{header}

<div class="arch-notice">
  <div class="arch-notice-inner">
    <span class="arch-notice-badge">Archived copy</span>
    <p>This article was published in <strong>{name}</strong> on {date}{lang}. OneCode keeps this copy so it stays available if the original page is moved or removed. All rights belong to the original publisher.</p>
    <a class="arch-notice-link" href="{original}" target="_blank" rel="noopener noreferrer">Open the original &#8599;</a>
  </div>
</div>

<main class="arch-main">
  {tabs}
  {snapshot_view}
  <article class="arch-view arch-text" id="view-text" lang="he" dir="rtl" role="tabpanel"{text_hidden}>
    <div class="arch-masthead">{logo}<span class="arch-masthead-date">{numdate}</span></div>
    {kicker_html}
    <h1>{h1}</h1>
    {dek_html}
    <div class="arch-body">
      {body}
    </div>
    <p class="arch-source-line">פורסם במקור ב-{name_he}: <a href="{original}" target="_blank" rel="noopener noreferrer" dir="ltr">{original_short}</a></p>
  </article>
</main>

<footer class="arch-footer">
  <p>Archived by <a href="../../">OneCode</a> for reference. &copy; {name} &mdash; all rights reserved to the original publisher.</p>
</footer>

<script>
(function () {{
  var tabs = document.querySelectorAll('.arch-tabs [role="tab"]');
  if (!tabs.length) return;
  function show(id) {{
    tabs.forEach(function (t) {{
      var on = t.getAttribute('aria-controls') === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }});
  }}
  tabs.forEach(function (t) {{
    t.addEventListener('click', function () {{ show(t.getAttribute('aria-controls')); }});
  }});
  /* On phones the snapshot text is too small to read: start with the text version */
  show(window.matchMedia('(max-width: 700px)').matches ? 'view-text' : 'view-snapshot');
}})();
</script>
</body>
</html>
'''.format(
        title_plain=esc(title_plain), name=esc(name), date=esc(date), original=esc(original),
        source_key=esc(post['press']['source']), header=HEADER_NAV.format(slug=esc(post['slug'])),
        lang=(' (in ' + esc(post['press'].get('language')) + ')') if post['press'].get('language') else '',
        tabs=tabs, snapshot_view=snapshot_view, text_hidden=' hidden' if has_snapshot else '',
        logo=source_logo(src, '../../'), numdate=esc(numeric_date(date)),
        kicker_html=('<p class="arch-kicker">%s</p>' % esc(kicker)) if kicker else '',
        h1=esc(h1), dek_html=('<p class="arch-dek">%s</p>' % esc(dek)) if dek else '',
        body='\n      '.join(body), name_he=esc(name),
        original_short=esc(re.sub(r'^https?://(www\.)?', '', original)[:60] + ('…' if len(original) > 70 else '')),
    )
    (out_dir / 'index.html').write_text(page, encoding='utf-8', newline='\n')
    return len(blocks)


def build_index(items, sources):
    rows = []
    for post in items:
        src = sources[post['press']['source']]
        rows.append('<li><a href="{slug}/"><span class="arch-list-src">{name}</span> <span class="arch-list-date">{date}</span>'
                    '<span class="arch-list-title">{title}</span></a></li>'.format(
                        slug=esc(post['slug']), name=esc(src['name']), date=esc(post['date']),
                        title=esc(re.sub(r'<[^>]+>', ' ', post['title']))))
    page = '''<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Press archive | OneCode</title>
  <meta name="robots" content="noindex, follow">
  <link rel="icon" href="../favicon.png" type="image/png">
  <link rel="stylesheet" href="../css/press-archive.css">
</head>
<body class="arch-page">
<header class="arch-bar">
  <a href="../" class="arch-bar-logo"><img src="../images/uploads/2013/10/onecode-novision.jpg" alt="OneCode" width="170" height="28"></a>
  <a href="../blog/" class="arch-bar-back">&larr; OneCode News</a>
</header>
<main class="arch-main arch-list-page">
  <h1>Press archive</h1>
  <p>Copies of articles about OneCode and Keren Brown-Tsamir, kept in case the original pages are removed.</p>
  <ul class="arch-list">
    {rows}
  </ul>
</main>
</body>
</html>
'''.format(rows='\n    '.join(rows))
    (OUT / 'index.html').write_text(page, encoding='utf-8', newline='\n')


def main():
    data = json.loads((SITE / 'data' / 'site-data.json').read_text(encoding='utf-8'))
    sources = data['pressSources']
    items = [p for p in data['blogPosts'] if p.get('archiveUrl') and p.get('press')]
    OUT.mkdir(exist_ok=True)
    items.sort(key=lambda p: (int(p['date'][-4:]), MONTHS.index(p['date'].split()[0]), int(p['date'].split()[1][:-1])), reverse=True)
    for post in items:
        adir = ARCHIVE / post['slug']
        if not (adir / 'article.json').exists():
            print('missing backup for', post['slug'], file=sys.stderr)
            continue
        n = build_page(post, sources[post['press']['source']], adir, OUT / post['slug'])
        print('built', post['slug'], n, 'blocks')
    build_index(items, sources)


if __name__ == '__main__':
    main()
