/* PINEALE CLASSIC — ANTEPRIMA (Manifesto, Mecenati, Pubblicità)
   Caricato in testa al contenuto, senza defer: aggiunge subito la classe lx-js
   (così le comparse non lampeggiano), poi aspetta la pagina. Nessun servizio esterno:
   il modulo prepara un messaggio nel programma di posta di chi scrive. */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add("lx-js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ready(fn) { d.readyState === "loading" ? d.addEventListener("DOMContentLoaded", fn) : fn(); }

  ready(function () {
    /* Comparsa morbida allo scorrimento */
    var els = d.querySelectorAll(".lx-r");
    if ("IntersectionObserver" in window && !reduce) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
      els.forEach(function (el) { io.observe(el); });
    } else {
      els.forEach(function (el) { el.classList.add("is-in"); });
    }

    /* Il dossier: si rompe il sigillo, si apre la busta, esce il modulo */
    d.querySelectorAll("[data-lx-dossier]").forEach(function (box) {
      var btn = box.querySelector("[data-lx-open]");
      var form = box.querySelector("form");
      var status = box.querySelector(".lx-status");
      if (!form) return;

      if (btn) btn.addEventListener("click", function () {
        box.classList.add("is-open");
        btn.setAttribute("aria-expanded", "true");
        if (window.umami) window.umami.track(form.dataset.event + "-apri");
        var first = form.querySelector("input:not([type=radio])");
        setTimeout(function () {
          if (first) first.focus({ preventScroll: true });
          form.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
        }, reduce ? 0 : 1300);
      });

      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!form.reportValidity()) return;

        var seen = {}, lines = [], nome = "";
        Array.prototype.forEach.call(form.elements, function (el) {
          if (!el.name || seen[el.name]) return;
          if (el.type === "radio") {
            var on = form.querySelector('input[name="' + el.name + '"]:checked');
            seen[el.name] = true;
            if (!on) return;
            var fs = el.closest("fieldset");
            lines.push((fs && fs.dataset.label) + ": " + on.value);
            return;
          }
          var v = (el.value || "").trim();
          seen[el.name] = true;
          if (el.name === "nome") nome = v;
          if (v) lines.push(el.dataset.label + ": " + v);
        });

        var subject = form.dataset.subject + (nome ? " · " + nome : "");
        var body = form.dataset.intro + "\n\n" + lines.join("\n") + "\n\nCordiali saluti";
        if (window.umami) window.umami.track(form.dataset.event + "-invia");
        window.location.href = "mailto:" + form.dataset.email +
          "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
        if (status) status.textContent = "Il vostro messaggio è pronto nel programma di posta. Vi risponderemo personalmente.";
      });
    });
  });
})();
