#!/usr/bin/env python3
"""
Check whether the original press articles are still online and write
site/data/press-status.json, which the site reads when a visitor clicks
"Read the full article".

Why this exists: in the browser the site can only tell whether the newspaper's
server answers at all (a cross-site page cannot read the reply). A removed
article usually still answers, with a 404 page or a redirect to the home page.
This script sees the real reply, so articles listed here as unavailable send
visitors straight to OneCode's archived copy.

Run from the repository root, then upload site/data/press-status.json:
    python tools/press/check_press_links.py
"""
import datetime
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'site' / 'data' / 'site-data.json'
STATUS = ROOT / 'site' / 'data' / 'press-status.json'
UA = 'Mozilla/5.0 (compatible; OneCode-link-check/1.0; +https://onecodeworks.com/)'


def check(url):
    """Returns (available: bool | None, note). None = could not tell (e.g. the site blocks scripts)."""
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'he,en'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            final = r.geturl()
            path = urlparse(final).path.rstrip('/')
            if path == '' and urlparse(url).path.rstrip('/') != '':
                return False, 'redirected to the home page (%s)' % final
            return True, 'HTTP %d' % r.status
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return False, 'HTTP %d' % e.code
        return None, 'HTTP %d (not conclusive)' % e.code
    except Exception as e:  # DNS failure, timeout, TLS error...
        return False, type(e).__name__ + ': ' + str(e)[:120]


def main():
    data = json.loads(DATA.read_text(encoding='utf-8'))
    unavailable, report = [], []
    for post in data['blogPosts']:
        if not (post.get('archiveUrl') and post.get('externalUrl')):
            continue
        ok, note = check(post['externalUrl'])
        report.append('%-45s %-8s %s' % (post['slug'], {True: 'online', False: 'OFFLINE', None: '?'}[ok], note))
        if ok is False:
            unavailable.append(post['slug'])
    print('\n'.join(report))
    status = {
        'checkedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'unavailable': unavailable,
    }
    STATUS.write_text(json.dumps(status, indent=2) + '\n', encoding='utf-8')
    print('\nwrote', STATUS.relative_to(ROOT), '-', len(unavailable), 'unavailable')
    return 0


if __name__ == '__main__':
    sys.exit(main())
