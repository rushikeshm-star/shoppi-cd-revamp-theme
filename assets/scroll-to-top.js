(function () {
  var SHOW_AFTER = 400;
  var button = document.getElementById('scroll-to-top');
  if (!button) return;

  var ticking = false;

  function updateVisibility() {
    button.classList.toggle('is-visible', window.scrollY > SHOW_AFTER);
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(updateVisibility);
      ticking = true;
    }
  }, { passive: true });

  updateVisibility();

  button.addEventListener('mouseenter', function (e) {
    var rect = button.getBoundingClientRect();
    button.style.setProperty('--ripple-x', (e.clientX - rect.left) + 'px');
    button.style.setProperty('--ripple-y', (e.clientY - rect.top) + 'px');
  });

  button.addEventListener('click', function () {
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
})();
