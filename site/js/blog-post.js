/* Blog post page rendering */
document.addEventListener('DOMContentLoaded', function () {
  var pathParts = window.location.pathname.replace(/\/$/, '').split('/');
  var slug = pathParts[pathParts.length - 1];

  fetch(siteBase + 'data/site-data.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      BlogUtils.useData(data);
      var post = null;
      for (var i = 0; i < data.blogPosts.length; i++) {
        if (data.blogPosts[i].slug === slug) { post = data.blogPosts[i]; break; }
      }
      if (!post) { document.getElementById('post-content').innerHTML = '<p>Post not found</p>'; return; }

      var src = BlogUtils.pressSource(post);
      var isVideo = BlogUtils.isVideo(post);

      /* Page title */
      document.title = post.title + ' - OneCode';
      var metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', post.excerpt.replace(/<[^>]*>/g, ' ').substring(0, 160));

      /* Hero */
      document.getElementById('post-hero-title').textContent = post.title.replace(/<[^>]*>/g, ' ');

      /* Breadcrumb */
      var breadcrumbEl = document.getElementById('post-breadcrumb');
      if (breadcrumbEl) {
        breadcrumbEl.innerHTML =
          '<a href="' + siteBase + '">Home</a>' +
          '<span class="breadcrumb-separator">›</span>' +
          '<a href="' + siteBase + 'blog/">News</a>' +
          '<span class="breadcrumb-separator">›</span>' +
          '<span>' + post.title + '</span>';
      }

      var article = document.querySelector('.post-article');
      var imgEl = document.getElementById('post-image');

      /* "Published in ..." panel for press items and videos */
      if (post.press) {
        var panel = document.createElement('div');
        panel.className = 'press-source-panel' + (isVideo ? ' is-video' : '');
        var portrait = post.portrait
          ? '<img class="press-source-portrait" src="' + siteBase + post.portrait + '" alt="Keren Brown-Tsamir">'
          : '';
        var where = '';
        if (src) {
          where = '<div class="press-source-where">' +
            '<span class="press-source-label">' + (isVideo ? 'Video on' : 'Published in') + '</span>' +
            '<span class="press-source-logo' + (src.logoDark ? ' press-badge-dark' : '') + '">' + BlogUtils.sourceLogo(src) + '</span>' +
            '</div>';
        }
        var details = [post.date];
        if (post.press.language) details.push('In ' + BlogUtils.esc(post.press.language));
        if (isVideo && post.video.duration) details.push(BlogUtils.esc(post.video.duration));
        panel.innerHTML = portrait +
          '<div class="press-source-text">' + where +
          (post.press.kind ? '<div class="press-source-kind">' + BlogUtils.esc(post.press.kind) + '</div>' : '') +
          '<div class="press-source-details">' + details.join(' &middot; ') + '</div>' +
          '</div>';
        article.insertBefore(panel, article.firstChild);
      }

      /* Featured image, or the video player */
      if (isVideo) {
        var player = document.createElement('div');
        player.className = 'video-embed';
        player.innerHTML = '<button type="button" class="video-embed-start" aria-label="Play the video">' +
          '<img src="' + siteBase + post.imageUrl + '" alt="' + BlogUtils.imageAlt(post) + '">' +
          '<span class="video-play" aria-hidden="true"></span></button>';
        player.querySelector('button').addEventListener('click', function () {
          player.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(post.video.youtubeId) +
            '?autoplay=1&rel=0" title="' + BlogUtils.plain(post.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
        });
        imgEl.parentNode.replaceChild(player, imgEl);
      } else if (imgEl) {
        var figure = document.createElement('figure');
        figure.className = 'post-figure press-media';
        imgEl.src = siteBase + post.imageUrl;
        imgEl.alt = String(post.imageAlt || post.title).replace(/<[^>]*>/g, ' ');
        imgEl.parentNode.insertBefore(figure, imgEl);
        figure.appendChild(imgEl);
        if (post.imageCredit) {
          var creditEl = document.createElement('small');
          creditEl.className = 'post-image-credit';
          creditEl.textContent = post.imageCredit;
          figure.appendChild(creditEl);
        } else if (src) {
          var capEl = document.createElement('small');
          capEl.className = 'post-image-credit';
          capEl.textContent = 'Image from the article in ' + src.name;
          figure.appendChild(capEl);
        }
      }

      /* Meta (above body) */
      document.getElementById('post-meta').innerHTML =
        '<span>' + post.date + '</span>' +
        '<span class="meta-separator">&middot;</span>' +
        (src ? '<span>' + (isVideo ? 'Video on ' : 'Published in ') + BlogUtils.esc(src.name) + '</span>'
             : '<a href="' + siteBase + 'author/onecode/">' + post.author + '</a>');

      /* Body */
      var bodyEl = document.getElementById('post-body');
      if (post.contentUrl) {
        fetch(siteBase + post.contentUrl)
          .then(function (r) { return r.text(); })
          .then(function (html) { bodyEl.innerHTML = html; });
      } else {
        var body = '';
        if (post.press && !isVideo && src) {
          body += '<p class="press-summary-label">Summary of the article in ' + BlogUtils.esc(src.name) + '</p>';
        }
        body += '<p>' + post.excerpt + '</p>';
        if (isVideo) {
          body += '<div class="press-cta-row"><a href="' + BlogUtils.esc(post.externalUrl) + '" target="_blank" rel="noopener noreferrer" class="press-cta">' +
            '<span class="press-cta-label">Watch on YouTube</span> <span aria-hidden="true">&#8599;</span></a></div>';
        } else if (post.externalUrl) {
          var name = src ? src.name : 'the original site';
          body += '<div class="press-cta-row">' +
            '<a href="' + BlogUtils.esc(post.externalUrl) + '" target="_blank" rel="noopener noreferrer" class="press-cta external-article-link" id="press-cta">' +
            '<span class="press-cta-label">Read the full article on ' + BlogUtils.esc(name) + '</span> <span aria-hidden="true">&#8599;</span></a>';
          if (post.archiveUrl) {
            body += '<a href="' + siteBase + post.archiveUrl + '" class="press-archive-link">View the archived copy on our site</a>';
          }
          body += '</div>' +
            '<p class="press-fallback-note" id="press-fallback-note" hidden>The original page did not respond, so we opened the copy archived on our site.</p>';
        }
        bodyEl.innerHTML = body;
        var cta = document.getElementById('press-cta');
        if (cta && post.archiveUrl) {
          cta.addEventListener('click', function (e) { BlogUtils.openPressArticle(e, post, cta); });
        }
      }

      /* No comment system on this site: remove the old placeholder */
      var commentsEl = document.getElementById('post-comments');
      if (commentsEl) commentsEl.parentNode.removeChild(commentsEl);

      /* Related posts */
      var relatedEl = document.getElementById('related-posts');
      if (relatedEl) {
        var pool = BlogUtils.sortPostsByDate(data.blogPosts.filter(function (p) { return !p.archived && p.slug !== post.slug; }));
        /* press items -> other press items; OneCode's own articles -> other own articles */
        var sameKind = pool.filter(function (p) { return !!p.press === !!post.press; });
        var related = sameKind.filter(function (p) {
          return post.press || p.categories.some(function (c) { return post.categories.indexOf(c) >= 0; });
        });
        if (related.length < 3) related = related.concat(sameKind.filter(function (p) { return related.indexOf(p) < 0; }));
        related = related.slice(0, 3);
        if (related.length === 0) related = pool.slice(0, 3);
        var relHtml = '<h3 class="related-posts-title">' + (post.press ? 'More in the press' : 'Related Articles') + '</h3><div class="related-posts-grid">';
        related.forEach(function (r) {
          relHtml += '<div class="related-post-card">' +
            '<a href="' + siteBase + 'blog/' + r.slug + '/" class="press-media press-media-small"><img src="' + siteBase + r.imageUrl + '" alt="' + BlogUtils.imageAlt(r) + '" loading="lazy">' +
            BlogUtils.renderMediaDecor(r) + '</a>' +
            '<div class="related-post-card-body">' +
            '<h4><a href="' + siteBase + 'blog/' + r.slug + '/">' + r.title + '</a></h4>' +
            '<div class="related-post-date">' + r.date + '</div>' +
            '</div></div>';
        });
        relHtml += '</div>';
        relatedEl.innerHTML = relHtml;
      }

      /* Sidebar */
      document.getElementById('blog-sidebar').innerHTML = BlogUtils.renderSidebar(data.blogPosts);
    });
});
