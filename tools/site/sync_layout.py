#!/usr/bin/env python3
"""
Keep the header (logo + menu) and footer identical on every page.

The site is plain HTML, so each page carries its own copy of the header and
footer. This script rewrites them on all pages from the templates below,
adjusting relative paths (./, ../, ../../) to each page's depth.

Run from the repository root after changing the menu or footer:
    python tools/site/sync_layout.py
"""
import re
from pathlib import Path

SITE = Path(__file__).resolve().parents[2] / 'site'
SKIP_DIRS = ('press/', 'data/')

ICON = {
    'spec': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#0E6BA8" aria-hidden="true"><path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z"/></svg>',
    'sol': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#2E7D32" aria-hidden="true"><path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/></svg>',
    'proj': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#5C3D2E" aria-hidden="true"><path d="M20 7h-4V5c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zm-6-2v2h-4V5h4z"/></svg>',
    'news': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#E8862A" aria-hidden="true"><path d="M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zm2.8-12.01c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1l5 6V3L5 9H4z"/></svg>',
    'about': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#5B2D8E" aria-hidden="true"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>',
    'contact': '<svg width="20" height="20" viewBox="0 0 24 24" fill="#C44B4F" aria-hidden="true"><path d="M15.5 1h-8A2.5 2.5 0 005 3.5v17A2.5 2.5 0 007.5 23h8a2.5 2.5 0 002.5-2.5v-17A2.5 2.5 0 0015.5 1zm-4 21c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4.5-4H7V4h9v14z"/></svg>',
}

SPECIALIZATIONS = [
    ('specializations/webgl-cross-platform/', 'WebGL with Cross Platform'),
    ('specializations/vr-ar/', 'Virtual / Augmented Reality (VR + AR)'),
    ('specializations/app-design/', 'App Design &amp; Architecture'),
    ('specializations/game-development/', 'Game Development'),
    ('specializations/mobile-apps/', 'Mobile App Development'),
    ('specializations/3d-apps/', '3D App Development'),
    ('specializations/webgl-html5/', 'WebGL &amp; HTML5 App Development'),
]
SOLUTIONS = [
    ('solutions/one-vision/', 'One Vision Business Consulting &amp; Development'),
    ('solutions/for-studios/', 'OneCode for Studios &amp; Designers'),
    ('solutions/for-software-houses/', 'OneCode for Software Houses'),
]


def dropdown(icon, label, sub, items, p, all_href=None, all_label=None):
    links = ''.join('<li><a href="%s%s">%s</a></li>' % (p, h, t) for h, t in items)
    if all_href:
        links = '<li><a href="%s%s">%s</a></li>' % (p, all_href, all_label) + links
    return ('<li class="nav-item nav-item-dropdown"><span class="nav-link nav-link-trigger" role="button" tabindex="0" '
            'aria-haspopup="true" aria-expanded="false"><i class="nav-icon">%s</i><span class="nav-label">%s</span>'
            '<small class="nav-sub">%s</small></span><ul class="nav-dropdown">%s</ul></li>') % (ICON[icon], label, sub, links)


def link(icon, label, sub, href, p):
    return ('<li class="nav-item"><a href="%s%s" class="nav-link"><i class="nav-icon">%s</i><span class="nav-label">%s</span>'
            '<small class="nav-sub">%s</small></a></li>') % (p, href, ICON[icon], label, sub)


def header(p):
    items = [
        dropdown('spec', 'Specializations', '&amp; Services', SPECIALIZATIONS, p, 'specializations/', 'All Specializations'),
        dropdown('sol', 'Solutions', '&amp; Services', SOLUTIONS, p),
        link('proj', 'Projects', '&amp; Apps', 'portfolio/', p),
        link('news', 'News', '&amp; Articles', 'blog/', p),
        link('about', 'About', '&amp; Team', 'about/', p),
        link('contact', 'Contact', '', 'contact/', p),
    ]
    return '''<header class="header">
  <div class="header-inner">
    <div class="logo-wrap">
      <a href="{p}" class="logo" title="OneCode | Software Studio – 3D, Games &amp; App Development">
        <img src="{p}images/uploads/2013/10/onecode-novision.jpg" alt="OneCode" class="logo-image" width="339" height="55">
      </a>
    </div>
    <div class="nav-wrap">
      <button class="mobile-menu-btn" aria-label="Open menu" aria-expanded="false" type="button"><span class="menu-icon">☰</span> Menu</button>
      <nav class="nav" aria-label="Main menu">
        <ul class="nav-list">
          {items}
        </ul>
      </nav>
    </div>
  </div>
</header>'''.format(p=p, items='\n          '.join(items))


SOCIAL = [
    ('https://www.linkedin.com/company/onecode-ltd/', 'LinkedIn', '<svg viewBox="0 0 55 55" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="27.5" cy="27.5" r="27.5" fill="#0077B5"/><path d="M19.5 36.5V23.5h4.2v13h-4.2zm2.1-14.8a2.45 2.45 0 1 1 0-4.9 2.45 2.45 0 0 1 0 4.9zM36.5 36.5h-4.2v-6.3c0-1.5-.03-3.45-2.1-3.45-2.1 0-2.43 1.64-2.43 3.34v6.41h-4.2V23.5h4.03v1.78h.06c.56-1.06 1.93-2.18 3.97-2.18 4.25 0 5.03 2.8 5.03 6.43v6.97z" fill="#fff"/></svg>'),
    ('https://www.facebook.com/onecode3d/', 'Facebook', '<svg viewBox="0 0 55 55" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="27.5" cy="27.5" r="27.5" fill="#3b5998"/><path d="M30.2 28.7h3.3l.5-3.7h-3.8v-2.3c0-1.5.5-2.7 2.7-2.7h1.6v-3.2c-.8-.1-1.8-.2-3.2-.2-3.3 0-5.5 2-5.5 5.8V25h-3.3v3.7h3.3V39h4.4V28.7z" fill="#fff"/></svg>'),
    ('https://www.youtube.com/channel/UCMo8QiZlB8JaJYTSekKv8UA', 'YouTube', '<svg viewBox="0 0 55 55" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="27.5" cy="27.5" r="27.5" fill="#e52d27"/><path d="M38.1 22.4a3.1 3.1 0 0 0-2.2-2.2c-1.9-.5-9.6-.5-9.6-.5s-7.7 0-9.6.5a3.1 3.1 0 0 0-2.2 2.2c-.5 1.9-.5 5.8-.5 5.8s0 3.9.5 5.8a3.1 3.1 0 0 0 2.2 2.2c1.9.5 9.6.5 9.6.5s7.7 0 9.6-.5a3.1 3.1 0 0 0 2.2-2.2c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM24.1 31.8v-7.2l6.4 3.6-6.4 3.6z" fill="#fff"/></svg>'),
]


def footer(p):
    social = '\n          '.join(
        '<a href="%s" target="_blank" rel="noopener noreferrer" class="social-icon" aria-label="OneCode on %s">%s</a>' % (u, n, s)
        for u, n, s in SOCIAL)
    return '''<footer class="footer">
  <section class="bottom-wrap">
    <div class="footer-inner">
      <div class="credits">
        <span class="follow-text">Follow us on</span>
        <div class="social-links">
          {social}
        </div>
        <div class="spacer"></div>
        <p class="copyright">&copy; OneCode. All rights reserved.</p>
      </div>
      <a href="#" class="back-to-top" title="Back to top of page"><span class="back-to-top-text">Back to top</span><span class="back-to-top-arrow"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7 2L13 8L11.6 9.4L7 4.8L2.4 9.4L1 8L7 2Z" fill="#fff"/></svg></span></a>
    </div>
  </section>
</footer>'''.format(social=social)


def prefix_for(rel):
    depth = rel.count('/')
    return './' if depth == 0 else '../' * depth


def main():
    changed = 0
    for path in sorted(SITE.rglob('*.html')):
        rel = path.relative_to(SITE).as_posix()
        if rel.startswith(SKIP_DIRS):
            continue
        s = path.read_text(encoding='utf-8')
        if '<header class="header">' not in s:
            continue
        p = prefix_for(rel)
        if rel == '404.html':
            p = '/'  # served for any missing address, see 404.html
        new = re.sub(r'<header class="header">.*?</header>', lambda m: header(p), s, count=1, flags=re.S)
        new = re.sub(r'<footer class="footer">.*?</footer>', lambda m: footer(p), new, count=1, flags=re.S)
        if new != s:
            path.write_text(new, encoding='utf-8', newline='\n')
            changed += 1
    print('pages updated:', changed)


if __name__ == '__main__':
    main()
