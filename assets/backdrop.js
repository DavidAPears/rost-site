/*!
 * The decorative video behind the hero, on the four pages that have one.
 *
 * It was costing every visitor 1.5MB before anything else loaded, because
 * `autoplay` with a `<source>` in the markup downloads the whole file
 * whatever `preload` says. On a phone on mobile data that is most of the
 * page weight, spent on something nobody came for.
 *
 * It was also only managed on the home page: player.js paused it when the
 * tab went away and honoured prefers-reduced-motion, and discover, connect
 * and create had neither. Somebody who had asked their operating system to
 * stop moving things got a looping video anyway on three pages out of four.
 *
 * So the source now lives in `data-src` and this decides whether to attach
 * it at all:
 *
 *   - reduced motion, or a narrow screen, or the browser reporting a slow
 *     connection or data saver: never attached. The poster frame is the
 *     design, and it is a still of the same footage.
 *   - otherwise: attached, played, and paused whenever the tab is hidden.
 *
 * If this file never runs, the poster shows and nothing is broken. That is
 * the point of keeping the source out of the markup.
 */
(function () {
  var videos = document.querySelectorAll('video.backdrop[data-src]');
  if (!videos.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = window.matchMedia('(max-width: 760px)').matches;

  /* Chrome and Edge only, and absent everywhere else, so every check is
     written to mean "no" when it cannot know. */
  var net = navigator.connection || {};
  var thrifty = net.saveData === true ||
    /^(slow-)?2g$/.test(String(net.effectiveType || ''));

  if (reduce || narrow || thrifty) return;

  Array.prototype.forEach.call(videos, function (video) {
    var source = document.createElement('source');
    source.type = 'video/mp4';
    source.src = video.getAttribute('data-src');
    video.appendChild(source);
    video.load();

    var play = function () {
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    };
    play();

    /* A loop nobody is looking at is a battery nobody consented to spend. */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') play();
      else video.pause();
    });
  });
})();
