document.addEventListener('DOMContentLoaded', function () {
  /* ===== Mobile menu toggle ===== */
  var menuBtn = document.querySelector('.mobile-menu-btn');
  var nav = document.querySelector('.nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      nav.classList.toggle('nav-open');
      var isOpen = nav.classList.contains('nav-open');
      menuBtn.setAttribute('aria-expanded', isOpen);
      menuBtn.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    });
  }

  /* ===== Back to top ===== */
  var backBtn = document.querySelector('.back-to-top');
  if (backBtn) {
    backBtn.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ===== Mobile dropdown toggle ===== */
  var dropdownItems = document.querySelectorAll('.nav-item-dropdown');
  dropdownItems.forEach(function (item) {
    var trigger = item.querySelector('.nav-link-trigger');
    if (trigger) {
      trigger.addEventListener('click', function (e) {
        if (window.innerWidth <= 767) {
          e.preventDefault();
          item.classList.toggle('dropdown-open');
          trigger.setAttribute('aria-expanded', item.classList.contains('dropdown-open'));
        }
      });
      /* keyboard: Enter / Space open the submenu and move focus to its first link */
      trigger.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          item.classList.add('dropdown-open');
          trigger.setAttribute('aria-expanded', 'true');
          var first = item.querySelector('.nav-dropdown a');
          if (first) first.focus();
        }
      });
    }
  });

  /* ===== Active nav highlighting ===== */
  var path = window.location.pathname;
  var navLinks = document.querySelectorAll('.nav-link');
  navLinks.forEach(function (link) {
    var href = link.pathname;
    if (!href) return;
    if (path === href || path === href.replace(/\/$/, '') || path.startsWith(href)) {
      link.classList.add('active');
    }
  });
});
