/* Guida all'ascolto: i video di YouTube si guardano dentro l'articolo.
   Il lettore (span.video-art) è una facciata con l'anteprima; l'iframe si carica al primo tocco.
   I rimandi ai minuti (a.listen[data-yt]) fanno ripartire lo stesso lettore dal punto indicato. */
(function () {
  "use strict";
  var ORIGINE = "https://www.youtube-nocookie.com";

  function accendi(box, id, t) {
    var f = document.createElement("iframe");
    f.title = "Video";
    f.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.src = ORIGINE + "/embed/" + encodeURIComponent(id) +
      "?autoplay=1&rel=0&playsinline=1&hl=it" + (t > 0 ? "&start=" + t : "");
    box.textContent = "";
    box.appendChild(f);
    box.classList.add("is-acceso");
  }

  function visibile(el) {
    var r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= (window.innerHeight || document.documentElement.clientHeight);
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-yt][data-t]");
    if (!el) return;
    var id = el.getAttribute("data-yt");
    var box = document.querySelector('.video-art[data-yt="' + id + '"]');
    if (!box) return; // nessun lettore: resta il link a YouTube
    e.preventDefault();
    var t = parseInt(el.getAttribute("data-t"), 10) || 0;
    accendi(box, id, t);
    if (el.tagName === "A" && !visibile(box)) {
      box.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (window.umami) window.umami.track("ascolto-play", { video: id, t: t });
  });
})();
