/* Portfolio page: filter + render */
/* Cut text at a word boundary */
function shorten(text, max) {
  if (text.length <= max) return text;
  var cut = text.lastIndexOf(' ', max);
  return text.substring(0, cut > 40 ? cut : max).replace(/[,;:\u2013\u2014-]+$/, '') + '\u2026';
}

document.addEventListener('DOMContentLoaded', function () {
  var filterCategories = [];
  var activeFilter = 'All Projects';

  fetch(siteBase + 'data/site-data.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var projects = data.projects;
      filterCategories = data.projectCategories || ['All Projects'];
      var filtersEl = document.getElementById('portfolio-filters');
      var listEl = document.getElementById('portfolio-list');

      function getCount(cat) {
        if (cat === 'All Projects') return projects.length;
        return projects.filter(function (p) { return p.categories.indexOf(cat) >= 0; }).length;
      }

      function renderFilters() {
        var html = '';
        filterCategories.forEach(function (cat, i) {
          if (i > 0) html += '<span class="pipe">|</span>';
          var label = cat === 'All Projects' ? cat : cat + ' (' + getCount(cat) + ')';
          var cls = cat === activeFilter ? 'filter-btn active' : 'filter-btn';
          html += '<button class="' + cls + '" data-cat="' + cat + '">' + label + '</button>';
        });
        filtersEl.innerHTML = html;

        filtersEl.querySelectorAll('.filter-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            activeFilter = this.getAttribute('data-cat');
            renderFilters();
            renderList();
          });
        });
      }

      function renderList() {
        var filtered = activeFilter === 'All Projects'
          ? projects
          : projects.filter(function (p) { return p.categories.indexOf(activeFilter) >= 0; });

        var html = '';
        filtered.forEach(function (p, idx) {
          var alt = idx % 2 === 0 ? ' alt' : '';
          html += '<div class="portfolio-item' + alt + '">' +
            '<a href="' + siteBase + 'project/' + p.slug + '/" class="portfolio-item-image">' +
            '<img src="' + siteBase + p.imageUrl + '" alt="' + p.title.replace(/"/g, '&quot;') + '" loading="lazy">' +
            '<div class="overlay"><span>View</span></div></a>' +
            '<div class="portfolio-item-text">' +
            '<a href="' + siteBase + 'project/' + p.slug + '/" class="portfolio-item-icon">◈</a>' +
            '<h3 class="portfolio-item-title"><a href="' + siteBase + 'project/' + p.slug + '/">' + p.title + '</a></h3>' +
            '<div class="portfolio-item-category">' + p.categories.join(', ') + '</div>' +
            '<div class="portfolio-item-excerpt">' + shorten(p.description, 120) + '</div>' +
            '</div></div>';
        });
        listEl.innerHTML = html;
      }

      renderFilters();
      renderList();
    });
});
