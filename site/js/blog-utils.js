/* Shared blog rendering utilities */
var BlogUtils = {
  _englishMonths: {
    'January': 0, 'February': 1, 'March': 2, 'April': 3,
    'May': 4, 'June': 5, 'July': 6, 'August': 7,
    'September': 8, 'October': 9, 'November': 10, 'December': 11
  },

  /* Press sources (TheMarker, Geektime...) and link status, set by useData() */
  _sources: {},
  _unavailable: {},

  /* Call once with the loaded site-data.json before rendering */
  useData: function (data) {
    var self = this;
    this._sources = (data && data.pressSources) || {};
    this._posts = {};
    ((data && data.blogPosts) || []).forEach(function (p) { self._posts[p.slug] = p; });
    /* Old posts without a page ("archived") stay in the data file but are not listed */
    if (data && data.blogPosts) {
      data.blogPosts = data.blogPosts.filter(function (p) { return !p.archived; });
    }
    return data;
  },

  esc: function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  /* Plain-text version of a title/excerpt for attributes (strips tags) */
  plain: function (s) {
    return this.esc(String(s == null ? '' : s).replace(/<[^>]*>/g, ' '));
  },

  parseEnglishDate: function (dateStr) {
    var match = dateStr.match(/^(\w+)\s+(\d+),\s+(\d+)$/);
    if (!match) return new Date(0);
    var month = this._englishMonths[match[1]];
    var day = parseInt(match[2], 10);
    var year = parseInt(match[3], 10);
    if (isNaN(day) || month === undefined || isNaN(year)) return new Date(0);
    return new Date(year, month, day);
  },

  sortPostsByDate: function (posts) {
    var self = this;
    return posts.slice().sort(function (a, b) {
      return self.parseEnglishDate(b.date) - self.parseEnglishDate(a.date);
    });
  },

  /* ----- Press helpers ----- */

  pressSource: function (post) {
    if (!post.press || !post.press.source) return null;
    return this._sources[post.press.source] || null;
  },

  isVideo: function (post) {
    return !!(post.video && post.video.youtubeId);
  },

  /* Source logo (or styled name when there is no logo file) */
  sourceLogo: function (src, cls) {
    if (!src) return '';
    if (src.logo) {
      return '<img class="' + (cls || 'press-logo') + (src.logoDark ? ' press-logo-dark' : '') + '" src="' + siteBase + src.logo + '" alt="' + this.esc(src.name) + '">';
    }
    return '<span class="' + (cls || 'press-logo') + ' press-logo-text">' + this.esc(src.name) + '</span>';
  },

  /* Overlays on a card image: source badge, Keren's portrait, video play button */
  renderMediaDecor: function (post) {
    var html = '';
    var src = this.pressSource(post);
    /* no badge when the cover image already shows the source's logo */
    if (src && !this.isVideo(post) && !post.coverShowsSource) {
      html += '<span class="press-badge' + (src.logoDark ? ' press-badge-dark' : '') + '" title="Published in ' + this.esc(src.name) + '">' +
        this.sourceLogo(src) + '</span>';
    }
    if (this.isVideo(post)) {
      html += '<span class="video-play" aria-hidden="true"></span>';
      if (post.video.duration) html += '<span class="video-duration">' + this.esc(post.video.duration) + '</span>';
    }
    if (post.portrait) {
      html += '<span class="press-portrait"><img src="' + siteBase + post.portrait + '" alt="Keren Brown-Tsamir" loading="lazy"></span>';
    }
    return html;
  },

  /* Small line above the title: "In the press · TheMarker · Op-ed by ..." */
  renderKicker: function (post) {
    if (!post.press) return '';
    var src = this.pressSource(post);
    var label = this.isVideo(post) ? 'Video' : 'In the press';
    var parts = [];
    if (src && !this.isVideo(post)) parts.push('<strong>' + this.esc(src.name) + '</strong>');
    if (post.press.kind) parts.push(this.esc(post.press.kind));
    return '<div class="press-kicker"><span class="press-kicker-label' + (this.isVideo(post) ? ' is-video' : '') + '">' + label + '</span>' +
      (parts.length ? '<span class="press-kicker-text">' + parts.join(' &middot; ') + '</span>' : '') + '</div>';
  },

  /* Press articles open the article itself (original site, or our archived copy if it is down),
     skipping the summary page on this site. Videos and OneCode's own posts keep their page. */
  opensDirectly: function (post) {
    return !!(post.press && post.externalUrl && post.archiveUrl && !this.isVideo(post));
  },

  /* href and attributes for a link to a post */
  linkAttrs: function (post, cls) {
    var c = cls ? ' class="' + cls + '"' : '';
    if (this.opensDirectly(post)) {
      return 'href="' + this.esc(post.externalUrl) + '"' + c + ' target="_blank" rel="noopener noreferrer" data-press-slug="' + this.esc(post.slug) + '"';
    }
    return 'href="' + siteBase + 'blog/' + post.slug + '/"' + c;
  },

  imageAlt: function (post) {
    return this.plain(post.imageAlt || post.title);
  },

  renderBlogCard: function (post) {
    var url = siteBase + 'blog/' + post.slug + '/';
    if (post.archived) {
      return '<article class="blog-card blog-card-archived">' +
        '<div class="blog-card-media"><img src="' + siteBase + post.imageUrl + '" alt="' + this.imageAlt(post) + '" loading="lazy"></div>' +
        '<div class="blog-card-body">' +
        '<h2 class="blog-card-title">' + post.title + '</h2>' +
        '<div class="blog-card-excerpt">' + post.excerpt + '</div>' +
        '<div class="blog-card-meta">' +
        '<span>' + post.date + '</span>' +
        '<span class="meta-separator">&middot;</span>' +
        '<span>' + post.author + '</span>' +
        '</div></div></article>';
    }
    var src = this.pressSource(post);
    var meta = '<span>' + post.date + '</span><span class="meta-separator">&middot;</span>';
    if (src) {
      meta += '<span class="press-meta-source">' + (this.isVideo(post) ? 'Watch on ' : 'Published in ') + this.esc(src.name) + '</span>';
    } else {
      meta += '<a href="' + siteBase + 'author/onecode/">' + post.author + '</a>';
    }
    return '<article class="blog-card' + (post.press ? ' blog-card-press' : '') + '">' +
      '<div class="blog-card-media"><a ' + this.linkAttrs(post, 'press-media') + '>' +
      '<img src="' + siteBase + post.imageUrl + '" alt="' + this.imageAlt(post) + '" loading="lazy">' +
      this.renderMediaDecor(post) + '</a></div>' +
      '<div class="blog-card-body">' +
      this.renderKicker(post) +
      '<h2 class="blog-card-title"><a ' + this.linkAttrs(post) + '>' + post.title + '</a></h2>' +
      '<div class="blog-card-excerpt">' + post.excerpt + '</div>' +
      '<a ' + this.linkAttrs(post, 'blog-card-readmore') + '>' + (this.isVideo(post) ? 'Watch the video &rarr;' : this.opensDirectly(post) ? 'Read the article &#8599;' : 'Read more &rarr;') + '</a>' +
      '<div class="blog-card-meta">' + meta + '</div></div></article>';
  },

  /* Compact card used on the home page */
  renderNewsCard: function (post) {
    return '<article class="news-card' + (post.press ? ' news-card-press' : '') + '">' +
      '<a ' + this.linkAttrs(post, 'news-card-media press-media') + '>' +
      '<img src="' + siteBase + post.imageUrl + '" alt="' + this.imageAlt(post) + '" loading="lazy">' +
      this.renderMediaDecor(post) + '</a>' +
      '<div class="news-card-body">' + this.renderKicker(post) +
      '<h3 class="news-card-title"><a ' + this.linkAttrs(post) + '>' + post.title + '</a></h3>' +
      '<div class="news-card-date">' + post.date + '</div></div></article>';
  },

  renderSidebar: function (posts) {
    var self = this;
    var recent = this.sortPostsByDate(posts.filter(function (p) { return !p.archived; })).slice(0, 5);
    var html = '<div class="sidebar">' +
      '<form class="search-widget" role="search" action="' + siteBase + 'blog/" method="get">' +
      '<h3 class="widget-title"><label for="news-search">Search</label></h3>' +
      '<div class="search-field">' +
      '<input type="search" id="news-search" name="q" placeholder="Search news..." autocomplete="off">' +
      '<button type="submit" aria-label="Search">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>' +
      '</button></div>' +
      '</form>' +
      '<div><h3 class="widget-title">Recent Posts</h3>' +
      '<ul class="sidebar-posts">';
    recent.forEach(function (p) {
      var src = self.pressSource(p);
      html += '<li>' +
        '<img class="sidebar-post-thumb" src="' + siteBase + p.imageUrl + '" alt="" loading="lazy">' +
        '<a ' + self.linkAttrs(p) + '>' + p.title +
        (src ? '<small class="sidebar-post-source">' + (self.isVideo(p) ? 'Video' : self.esc(src.name)) + '</small>' : '') + '</a>' +
        '</li>';
    });
    html += '</ul></div></div>';
    return html;
  },

  /* ----- Original article availability (with fallback to OneCode's archived copy) ----- */

  /*
   * Resolves true if the original page answers, false if it does not.
   * Browsers do not let a page read another site's response (CORS), so this
   * detects a site that is down, blocked, or has removed the domain. Pages a
   * newspaper deleted but still answers for are listed in data/press-status.json
   * (generated by tools/press/check_press_links.py) and go straight to the archive.
   */
  checkOriginal: function (url, timeoutMs) {
    return new Promise(function (resolve) {
      var finished = false;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (finished) return;
        finished = true;
        if (ctrl) ctrl.abort();
        resolve(false);
      }, timeoutMs || 6000);
      try {
        fetch(url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctrl ? ctrl.signal : undefined })
          .then(function () { if (!finished) { finished = true; clearTimeout(timer); resolve(true); } })
          .catch(function () { if (!finished) { finished = true; clearTimeout(timer); resolve(false); } });
      } catch (e) {
        finished = true; clearTimeout(timer); resolve(false);
      }
    });
  },

  _statusPromise: null,

  loadPressStatus: function () {
    if (!this._statusPromise) {
      this._statusPromise = fetch(siteBase + 'data/press-status.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : {}; })
        .catch(function () { return {}; });
    }
    return this._statusPromise;
  },

  /*
   * Click handler for "Read the full article": checks the original and opens it,
   * or opens the archived copy on this site when the original is unavailable.
   */
  openPressArticle: function (event, post, link) {
    if (!post.archiveUrl || !post.externalUrl) return; /* plain link */
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return; /* let the browser handle it */
    event.preventDefault();
    var self = this;
    var archive = siteBase + post.archiveUrl;
    /* Only the big "Read the full article" button shows a text while checking;
       card links (image, title) just get the busy cursor. */
    var labelEl = link.querySelector('.press-cta-label');
    var originalLabel = labelEl ? labelEl.innerHTML : '';
    link.classList.add('is-checking');
    if (labelEl) labelEl.textContent = 'Checking the original page…';

    /* Open the tab now, while we still have the click (otherwise popup blockers stop it) */
    var win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) {
      try {
        win.opener = null;
        win.document.title = 'Opening the article…';
        win.document.body.innerHTML = '<p style="font:16px/1.5 Arial,sans-serif;color:#555;padding:40px;text-align:center">Opening the article…</p>';
      } catch (e) { /* ignore */ }
    }

    var go = function (dest, usedArchive) {
      link.classList.remove('is-checking');
      if (labelEl) labelEl.innerHTML = originalLabel;
      var note = document.getElementById('press-fallback-note');
      if (note) note.hidden = !usedArchive;
      if (win && !win.closed) { win.location.href = dest; } else { window.location.href = dest; }
    };

    this.loadPressStatus().then(function (status) {
      var down = status && status.unavailable && status.unavailable.indexOf(post.slug) >= 0;
      if (down) { go(archive, true); return; }
      self.checkOriginal(post.externalUrl).then(function (ok) {
        go(ok ? post.externalUrl : archive, !ok);
      });
    });
  }
};

/*
 * News search: filters the post cards on list pages (news, category, author).
 * On other pages the form opens the News page with ?q=..., which applies the filter there.
 */
BlogUtils.filterCards = function (query) {
  var list = document.querySelector('#blog-list, #category-list, #author-list');
  if (!list) return false;
  var words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  var shown = 0;
  list.querySelectorAll('.blog-card').forEach(function (card) {
    var text = card.textContent.toLowerCase();
    var match = words.every(function (w) { return text.indexOf(w) >= 0; });
    card.hidden = !match;
    if (match) shown++;
  });
  var note = document.getElementById('search-status');
  if (!note) {
    note = document.createElement('p');
    note.id = 'search-status';
    note.className = 'search-status';
    note.setAttribute('role', 'status');
    list.parentNode.insertBefore(note, list);
  }
  if (!words.length) { note.hidden = true; return true; }
  note.hidden = false;
  note.innerHTML = shown
    ? shown + (shown === 1 ? ' result' : ' results') + ' for &ldquo;' + BlogUtils.esc(query) + '&rdquo; <button type="button" class="search-clear">Show all news</button>'
    : 'No news matches &ldquo;' + BlogUtils.esc(query) + '&rdquo;. <button type="button" class="search-clear">Show all news</button>';
  return true;
};

document.addEventListener('submit', function (e) {
  var form = e.target;
  if (!form.classList || !form.classList.contains('search-widget')) return;
  var q = form.querySelector('input[name="q"]').value.trim();
  if (BlogUtils.filterCards(q)) e.preventDefault();
});

document.addEventListener('input', function (e) {
  if (e.target && e.target.id === 'news-search') BlogUtils.filterCards(e.target.value.trim());
});

document.addEventListener('click', function (e) {
  if (!e.target.classList || !e.target.classList.contains('search-clear')) return;
  var input = document.getElementById('news-search');
  if (input) input.value = '';
  BlogUtils.filterCards('');
});

/* Card links to press articles: check the original and fall back to the archived copy */
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('a[data-press-slug]') : null;
  if (!a || !BlogUtils._posts) return;
  var post = BlogUtils._posts[a.getAttribute('data-press-slug')];
  if (post) BlogUtils.openPressArticle(e, post, a);
});

/* Apply ?q= once the list has been rendered */
BlogUtils.applyQueryFromUrl = function () {
  var m = window.location.search.match(/[?&]q=([^&]*)/);
  if (!m) return;
  var q = decodeURIComponent(m[1].replace(/\+/g, ' '));
  var input = document.getElementById('news-search');
  if (input) input.value = q;
  BlogUtils.filterCards(q);
};

