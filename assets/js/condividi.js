/**
 * Condividi (Programma di sala): un menu con WhatsApp, Telegram, Facebook, X, email e «Copia link»;
 * sui dispositivi che lo permettono anche «Altre app…» (il menu di sistema).
 * Pulsanti: <button data-condividi data-url data-titolo data-testo [data-evento]>.
 * Funziona anche sui pulsanti creati dopo (la Guida all'ascolto clona la scheda): ascolta i clic su tutto il documento.
 */
(function () {
  "use strict";
  var menu = null, aperto = null;
  var enc = encodeURIComponent;
  var track = function (ev, dati) { try { if (window.umami) window.umami.track(ev, dati); } catch (e) {} };
  var icone = {
    whatsapp: '<path d="M12 3.2a8.7 8.7 0 0 0-7.5 13.1L3.3 20.8l4.6-1.2A8.7 8.7 0 1 0 12 3.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8.2c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.1-.1.3 0 .5.6 1 1.5 1.9 2.5 2.4.2.1.4.1.5 0l.6-.7c.2-.2.3-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .5-.2 1.2-.8 1.5-.6.4-1.5.5-3-.1-2.2-.9-3.7-3.1-3.9-3.4-.2-.3-1-1.3-1-2.5 0-.8.4-1.3.6-1.6Z" fill="currentColor"/>',
    telegram: '<path d="M20.5 4.5 3.6 11c-.9.3-.9 1 0 1.2l4.2 1.3 1.6 5c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.2-2.1 4.4 3.2c.8.4 1.4.2 1.6-.8l2.9-13.4c.3-1.2-.4-1.7-1.8-1.2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="m8 13.4 9.3-5.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    facebook: '<path d="M13.5 21v-7.6h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H7.9v3h2.6V21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    x: '<path d="M4 4h4.6l11.4 16h-4.6L4 4Zm15.6 0-6.2 7M10.6 13 4.4 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    email: '<rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    copia: '<rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
    altro: '<circle cx="6" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="18" cy="12" r="1.6" fill="currentColor"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">' + icone[k] + "</svg>"; };

  function voci(d) {
    var testoUrl = d.testo + "\n" + d.url;
    return [
      ["whatsapp", "WhatsApp", "https://wa.me/?text=" + enc(testoUrl)],
      ["telegram", "Telegram", "https://t.me/share/url?url=" + enc(d.url) + "&text=" + enc(d.testo)],
      ["facebook", "Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + enc(d.url)],
      ["x", "X", "https://x.com/intent/post?text=" + enc(d.testo) + "&url=" + enc(d.url)],
      ["email", "Email", "mailto:?subject=" + enc(d.titolo) + "&body=" + enc(d.testo + "\n\n" + d.url)]
    ];
  }

  function chiudi(rimettiFuoco) {
    if (!menu) return;
    menu.remove(); menu = null;
    document.documentElement.classList.remove("cond-aperto");
    if (aperto) { aperto.setAttribute("aria-expanded", "false"); if (rimettiFuoco) aperto.focus(); }
    aperto = null;
  }

  function apri(btn) {
    var d = { url: btn.dataset.url, titolo: btn.dataset.titolo || document.title, testo: btn.dataset.testo || btn.dataset.titolo || "" };
    var ev = btn.dataset.evento || "condividi";
    // nelle statistiche: che cosa si condivide (un brano o il programma intero), da dove e su quale schermo
    var base = { cosa: btn.dataset.brano || btn.dataset.etichetta || "", schermo: matchMedia("(max-width: 720px)").matches ? "telefono" : "computer" };
    var conRete = function (rete) { return { rete: rete, cosa: base.cosa, schermo: base.schermo }; };
    track("condividi-menu", { da: ev, cosa: base.cosa, schermo: base.schermo });
    chiudi();
    aperto = btn; btn.setAttribute("aria-expanded", "true");
    menu = document.createElement("div");
    menu.className = "cond-menu"; menu.setAttribute("role", "dialog"); menu.setAttribute("aria-label", "Condividi");
    var html = '<p class="cond-tit"><span>Condividi</span>' + (btn.dataset.etichetta ? "<strong></strong>" : "") + '</p><ul class="cond-voci">';
    voci(d).forEach(function (v) {
      html += '<li><a class="cond-voce cond-' + v[0] + '" href="' + v[2] + '" target="_blank" rel="noopener" data-cond-rete="' + v[0] + '">' + svg(v[0]) + "<span>" + v[1] + "</span></a></li>";
    });
    html += '<li><button type="button" class="cond-voce" data-cond-copia>' + svg("copia") + "<span>Copia link</span></button></li>";
    if (navigator.share) html += '<li><button type="button" class="cond-voce" data-cond-altro>' + svg("altro") + "<span>Altre app…</span></button></li>";
    html += '</ul><button type="button" class="cond-chiudi" data-cond-chiudi aria-label="Chiudi">×</button>';
    menu.innerHTML = html;
    if (btn.dataset.etichetta) menu.querySelector(".cond-tit strong").textContent = btn.dataset.etichetta;
    document.body.append(menu);
    document.documentElement.classList.add("cond-aperto");

    // Al computer il menu si apre accanto al pulsante; al telefono sale dal basso come un foglio
    if (!matchMedia("(max-width: 720px)").matches) {
      var r = btn.getBoundingClientRect(), m = menu.getBoundingClientRect();
      var top = r.bottom + 8; if (top + m.height > innerHeight - 12) top = Math.max(12, r.top - m.height - 8);
      var left = Math.min(Math.max(12, r.left), innerWidth - m.width - 12);
      menu.style.top = top + "px"; menu.style.left = left + "px";
    }
    var primo = menu.querySelector(".cond-voce"); if (primo) primo.focus({ preventScroll: true });

    menu.addEventListener("click", function (e) {
      var t = e.target;
      var rete = t.closest("[data-cond-rete]");
      if (rete) { track(ev, conRete(rete.dataset.condRete)); setTimeout(chiudi, 50); return; }
      if (t.closest("[data-cond-copia]")) {
        var b = t.closest("[data-cond-copia]"), s = b.querySelector("span");
        var fatto = function () { s.textContent = "Link copiato"; b.classList.add("is-fatto"); track(ev, conRete("copia")); setTimeout(chiudi, 1100); };
        if (navigator.clipboard) navigator.clipboard.writeText(d.url).then(fatto, function () { prompt("Copia il link:", d.url); });
        else prompt("Copia il link:", d.url);
        return;
      }
      if (t.closest("[data-cond-altro]")) {
        track(ev, conRete("altre app"));
        navigator.share({ title: d.titolo, text: d.testo, url: d.url }).catch(function () {});
        chiudi(); return;
      }
      if (t.closest("[data-cond-chiudi]")) chiudi(true);
    });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-condividi]");
    if (btn) { e.preventDefault(); e.stopPropagation(); if (aperto === btn) chiudi(true); else apri(btn); return; }
    if (menu && !menu.contains(e.target)) chiudi();
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu) chiudi(true); });
  addEventListener("resize", function () { if (menu && !matchMedia("(max-width: 720px)").matches) chiudi(); });
})();
