/* Individual project page rendering */
document.addEventListener('DOMContentLoaded', function () {
  var pathParts = window.location.pathname.replace(/\/$/, '').split('/');
  var slug = pathParts[pathParts.length - 1];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function shorten(text, max) {
    if (text.length <= max) return text;
    var cut = text.lastIndexOf(' ', max);
    return text.substring(0, cut > 30 ? cut : max).replace(/[,;:–—-]+$/, '') + '…';
  }

  /* Plain-language platform notes for each category */
  var categoryNotes = {
    'Games': 'Game',
    'Applications': 'App',
    '3D': '3D',
    'Cross Platform': 'Cross platform (one codebase for mobile and web)',
    'HTML5': 'HTML5, runs in the browser',
    'Unity': 'Unity engine'
  };

  fetch(siteBase + 'data/site-data.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var projects = data.projects;
      var projectIndex = -1;
      var project = null;
      for (var i = 0; i < projects.length; i++) {
        if (projects[i].slug === slug) { project = projects[i]; projectIndex = i; break; }
      }
      if (!project) { document.getElementById('project-content').innerHTML = '<p>Project not found</p>'; return; }

      document.title = project.title + ' | OneCode';
      document.getElementById('project-hero-title').textContent = project.title;

      /* Image (+ extra images) */
      var imgEl = document.getElementById('project-image');
      if (imgEl) { imgEl.src = siteBase + project.imageUrl; imgEl.alt = project.title; }
      if (project.gallery && project.gallery.length && imgEl) {
        project.gallery.forEach(function (g) {
          var extra = document.createElement('img');
          extra.src = siteBase + g;
          extra.alt = project.title;
          extra.loading = 'lazy';
          extra.className = 'project-gallery-image';
          imgEl.parentNode.appendChild(extra);
        });
      }

      /* Description, details and call to action */
      var details = project.categories.map(function (c) {
        return '<li>' + esc(categoryNotes[c] || c) + '</li>';
      }).join('');
      document.getElementById('project-description').innerHTML =
        '<p>' + project.description + '</p>' +
        '<div class="project-details"><h2>Project type</h2><ul>' + details + '</ul></div>' +
        '<div class="project-cta"><p>Have a similar project in mind?</p>' +
        '<a href="' + siteBase + 'contact/" class="project-cta-btn">Talk to us</a></div>';

      /* Next project nav */
      var navEl = document.getElementById('project-nav');
      if (projectIndex < projects.length - 1) {
        var next = projects[projectIndex + 1];
        navEl.innerHTML = '<a href="' + siteBase + 'project/' + next.slug + '/" class="project-nav-icon" aria-hidden="true">◈</a>' +
          '<a href="' + siteBase + 'project/' + next.slug + '/">Next project: ' + next.title + '</a>';
      } else {
        navEl.style.display = 'none';
      }

      /* More projects: start after the current one so each page shows a different set,
         prefer projects that share a category, then fill with the rest */
      var ordered = projects.slice(projectIndex + 1).concat(projects.slice(0, projectIndex));
      var sharing = ordered.filter(function (p) {
        return p.categories.some(function (c) { return project.categories.indexOf(c) >= 0; });
      });
      var related = sharing.slice(0, 2).concat(ordered.filter(function (p) { return sharing.slice(0, 2).indexOf(p) < 0; })).slice(0, 4);

      var relatedEl = document.getElementById('project-related-grid');
      if (related.length > 0) {
        var html = '';
        related.forEach(function (r) {
          html += '<div class="related-card">' +
            '<a href="' + siteBase + 'project/' + r.slug + '/" class="related-card-image">' +
            '<img src="' + siteBase + r.imageUrl + '" alt="' + esc(r.title) + '" loading="lazy">' +
            '<div class="overlay"><span>View</span></div></a>' +
            '<h3 class="related-card-title"><a href="' + siteBase + 'project/' + r.slug + '/">' + r.title + '</a></h3>' +
            '<div class="related-card-category">' + r.categories.join(', ') + '</div>' +
            '<div class="related-card-excerpt">' + shorten(r.description, 80) + '</div></div>';
        });
        relatedEl.innerHTML = html;
      } else {
        document.getElementById('project-related').style.display = 'none';
      }
    });
});
