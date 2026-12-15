# Press archive tools

These scripts maintain the backups of press articles and the archived copies the site falls back to.
They are development tools: nothing here is uploaded to the website.

| Step | Command (from `tools/press/`) | Result |
|---|---|---|
| Install once | `npm install` (uses Playwright's Chromium: `npx playwright install chromium`) | |
| 1. Capture | `node capture.js ../../press-archive <slug> <url>` | `press-archive/<slug>/`: `fullpage.png` (convert to `fullpage.webp` to save space), `page.mhtml`, `page.html`, `info.json` |
| 2. Extract text and images | `node extract.js ../../press-archive <slug> <url>` | `article.json`, `images/` |
| 3. Snapshot of the article column | `node snapshot.js ../../press-archive <slug> <url>` | `snapshot.webp`, `blocks2.json` |
| 4. Build archive pages | `python build_press_archive.py` (from the repo root: `python tools/press/build_press_archive.py`) | `site/press/<slug>/`, `site/press/index.html` |
| Check links | `python tools/press/check_press_links.py` | `site/data/press-status.json` |

## Adding a new article

1. Add the post to `site/data/site-data.json` (`blogPosts`), with `externalUrl`,
   `press: { source, kind, language }`, `archiveUrl: "press/<slug>/"`, and optionally `portrait`
   (a round photo of Keren shown on the card when the article image does not show her).
   Use a `source` key from `pressSources`; add a new source there with its logo in `site/images/press/logos/`.
2. Copy `site/blog/<any-post>/index.html` to `site/blog/<slug>/index.html` (the page reads its slug from the URL).
3. Run steps 1-4 above, then add the post URL to `site/sitemap.xml`.

Some sites (for example Israel Hayom) block automated capture. For those, save the article from a
normal browser (Save page as > Webpage, Single File) into `press-archive/<slug>/`, render the saved copy
locally for `snapshot.webp`, and write `article.json` by hand.
See `press-archive/keren-brown-work-smarter-israel-hayom/` for the format.

## How "Read the full article" decides where to go

`BlogUtils.openPressArticle` in `site/js/blog-utils.js`:

1. If `data/press-status.json` lists the article as unavailable, it opens the archived copy.
2. Otherwise it sends a request to the original page (`fetch`, `no-cors`, 6 second timeout).
   If the newspaper's server answers, it opens the original; if not (site down, domain gone, network error), it opens the archived copy.

A page cannot read another site's reply in the browser, so step 2 cannot see a 404 page.
`check_press_links.py` can, which is why it should be run every few months.
