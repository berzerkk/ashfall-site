// Ashfall — site : lecteur YouTube chargé au clic (aucune requête vers YouTube avant la lecture, hors vignette).
(function () {
  'use strict';
  document.querySelectorAll('.yt-facade[data-yt]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(btn.getAttribute('data-yt')) + '?autoplay=1&rel=0&vq=hd2160';
      frame.title = btn.getAttribute('aria-label') || 'YouTube';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.className = 'yt-frame';
      btn.replaceWith(frame);
    }, { once: true });
  });
})();
