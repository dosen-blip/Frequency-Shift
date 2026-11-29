// Recorded sets (components/set-player.tsx): pressing a set's play button puts YouTube's player, in its
// privacy-enhanced mode, where the cover was, and starts it. Nothing from YouTube loads before that. The click is
// caught on the document, so a Sets page that the room's camera pans to (no page load) plays too. A click with a
// modifier key, or a browser without this script, follows the link to YouTube instead.
(function () {
  "use strict";

  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    var start = event.target && event.target.closest ? event.target.closest("[data-set-player]") : null;
    if (!start) return;
    event.preventDefault();

    var frame = document.createElement("iframe");
    frame.className = "set-player__video";
    frame.src =
      "https://www.youtube-nocookie.com/embed/" +
      encodeURIComponent(start.getAttribute("data-set-player")) +
      "?autoplay=1&rel=0&playsinline=1";
    frame.title = start.getAttribute("data-set-title") || "Recorded set";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    start.replaceWith(frame);
    frame.focus();
  });
})();
