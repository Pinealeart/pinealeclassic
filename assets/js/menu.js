/**
 * menu.js — Menu del telefono e riga delle sezioni
 * - Apre e chiude il menu a tutto schermo (partials/menu.njk), un <dialog> nativo:
 *   Esc chiude, il fuoco resta dentro, la pagina sotto non scorre.
 * - Riga delle sezioni: sfuma i bordi solo da dove c'è ancora qualcosa da scorrere.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var menu = document.getElementById("menu");
  var apri = document.querySelector("[data-menu-apri]");
  if (!menu || !apri) return;

  var modale = typeof menu.showModal === "function";
  var lento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var timer = 0;

  function open() {
    if (menu.open) return;
    clearTimeout(timer);
    if (modale) menu.showModal(); else menu.setAttribute("open", "");
    root.classList.add("menu-aperto");
    apri.setAttribute("aria-expanded", "true");
    // Il fuoco va sulla X, non sul campo di ricerca: niente tastiera che salta su da sola
    var x = menu.querySelector("[data-menu-chiudi]");
    if (x) x.focus({ preventScroll: true });
    menu.scrollTop = 0;
    requestAnimationFrame(function () { requestAnimationFrame(function () { menu.classList.add("is-open"); }); });
    if (window.umami) window.umami.track("menu-aperto");
  }

  function finish() {
    clearTimeout(timer);
    if (menu.open) { if (modale) menu.close(); else menu.removeAttribute("open"); }
    root.classList.remove("menu-aperto");
    apri.setAttribute("aria-expanded", "false");
  }

  function close(subito) {
    if (!menu.open) return;
    menu.classList.remove("is-open");
    if (subito || lento) return finish();
    timer = setTimeout(function () { finish(); apri.focus({ preventScroll: true }); }, 320);
  }

  apri.addEventListener("click", open);
  menu.addEventListener("click", function (e) {
    if (e.target.closest("[data-menu-chiudi]")) return close();
    // Tocco sul fondo (fuori dal foglio): chiude
    if (e.target === menu) return close();
    // Voce della pagina in cui si è già: basta chiudere
    var a = e.target.closest("a[href]");
    if (a && a.getAttribute("aria-current") === "page" && a.pathname === location.pathname) {
      e.preventDefault();
      close();
    }
  });
  // Esc: chiusura con la stessa animazione
  menu.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
  // Chiusure da altre strade (per esempio il browser): stato sempre coerente
  menu.addEventListener("close", function () {
    menu.classList.remove("is-open");
    root.classList.remove("menu-aperto");
    apri.setAttribute("aria-expanded", "false");
  });
  // Tornando indietro (Safari rimette la pagina com'era): il menu non deve restare aperto
  window.addEventListener("pageshow", function (e) { if (e.persisted) close(true); });
  // Telefono girato o finestra allargata oltre il formato telefono: il menu non serve più
  var largo = window.matchMedia("(min-width: 721px)");
  var suLargo = function (m) { if (m.matches) close(true); };
  if (largo.addEventListener) largo.addEventListener("change", suLargo); else if (largo.addListener) largo.addListener(suLargo);
})();

/**
 * Riga delle sezioni (telefono e tablet): sfumatura a sinistra solo se si è già scorso,
 * a destra solo se c'è ancora altro. Così si capisce subito che la riga continua.
 */
(function () {
  "use strict";

  var list = document.querySelector(".mast .nav-list");
  if (!list) return;
  var ticking = false;

  function update() {
    ticking = false;
    var max = list.scrollWidth - list.clientWidth;
    list.classList.toggle("is-scorre", max > 2);
    list.classList.toggle("is-inizio", list.scrollLeft <= 2);
    list.classList.toggle("is-fine", list.scrollLeft >= max - 2);
  }
  function later() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  list.addEventListener("scroll", later, { passive: true });
  window.addEventListener("resize", later);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(later);
  update();
})();

/**
 * Testata fissa del telefono: la pagina le riserva sotto uno spazio alto quanto la testata
 * aperta (--mast-h). Si misura solo quando la testata è aperta e ferma, così lo spazio
 * non cambia mentre si scorre e la pagina non può più rimbalzare.
 */
(function () {
  "use strict";

  var mast = document.querySelector(".mast");
  if (!mast || !window.matchMedia) return;
  var telefono = window.matchMedia("(max-width: 720px)");
  var root = document.documentElement;
  var ultimo = 0;

  function misura() {
    if (!telefono.matches) { root.style.removeProperty("--mast-h"); ultimo = 0; return; }
    if (mast.classList.contains("is-compact") || getComputedStyle(mast).position !== "fixed") return;
    var h = Math.round(mast.getBoundingClientRect().height);
    if (h > 40 && h !== ultimo) { ultimo = h; root.style.setProperty("--mast-h", h + "px"); }
  }

  misura();
  // Fine delle transizioni della testata (si è riaperta del tutto), rotazione, caratteri caricati
  var attesa = 0;
  mast.addEventListener("transitionend", function () { clearTimeout(attesa); attesa = setTimeout(misura, 60); });
  window.addEventListener("resize", function () { requestAnimationFrame(misura); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(misura);
  window.addEventListener("load", misura);
})();

/**
 * Testata del telefono che si fa da parte: scorrendo verso il basso (si legge) sparisce
 * in dissolvenza, scorrendo verso l'alto (si cerca altro) riappare. Reagisce all'intenzione,
 * non al tremito del dito: serve un tratto deciso nella stessa direzione.
 * Sempre visibile in cima alla pagina, in fondo, col menu aperto o col fuoco al suo interno.
 */
(function () {
  "use strict";

  var mast = document.querySelector(".mast");
  if (!mast || !window.matchMedia) return;
  var telefono = window.matchMedia("(max-width: 720px)");
  var root = document.documentElement;
  var SPARISCI = 24, TORNA = 20; // px di scorrimento deciso
  var lastY = Math.max(0, window.scrollY), tratto = 0, nascosta = false, ticking = false;

  // Altezze lette una volta (e quando cambiano), mai durante lo scorrimento:
  // ogni lettura in corsa costringe il telefono a ricalcolare la pagina, e la dissolvenza scatta
  var misure = { max: 0, alto: 233 };
  function rimisura() {
    misure.max = document.documentElement.scrollHeight - window.innerHeight;
    misure.alto = parseFloat(getComputedStyle(root).getPropertyValue("--mast-h")) || 233;
  }
  rimisura();
  window.addEventListener("resize", rimisura);
  window.addEventListener("load", rimisura);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rimisura);
  if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(rimisura); }).observe(document.body);

  // Solo il fuoco da tastiera tiene ferma la testata: un tocco lascia il fuoco sul pulsante, e non deve bloccarla
  function fuocoTastiera() {
    try { return !!mast.querySelector(":focus-visible"); } catch (e) { return false; }
  }

  function imposta(si) {
    if (si === nascosta) return;
    nascosta = si;
    mast.classList.toggle("is-nascosta", si);
  }

  function update() {
    ticking = false;
    var y = window.scrollY;
    var max = misure.max;
    // Rimbalzo elastico di iPhone oltre i bordi: non conta
    if (y < 0 || y > max) return;
    var dy = y - lastY;
    lastY = y;

    if (!telefono.matches || root.classList.contains("menu-aperto") || root.classList.contains("pc-banda") ||
        fuocoTastiera()) { tratto = 0; return imposta(false); }
    // In cima: testata intera. In fondo: torna, per proporre le altre sezioni
    var alto = misure.alto;
    if (y < alto || y >= max - 64) { tratto = 0; return imposta(false); }

    // Salto improvviso (ritorno con «Indietro», link a un punto della pagina): non è il dito che scorre,
    // la testata resta com'è. Senza questo, tornando indietro la si ritrovava nascosta
    if (Math.abs(dy) > 300) { tratto = 0; return; }
    // Si somma lo scorrimento finché resta nella stessa direzione
    tratto = (dy > 0) === (tratto > 0) ? tratto + dy : dy;
    if (tratto > SPARISCI) imposta(true);
    else if (tratto < -TORNA) imposta(false);
  }

  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  // Tastiera: chi arriva col tabulatore su una voce nascosta la ritrova visibile
  mast.addEventListener("focusin", function () { requestAnimationFrame(function () { if (fuocoTastiera()) imposta(false); }); });
  // Rotazione o finestra allargata: si riparte dalla testata visibile
  var largo = function () { if (!telefono.matches) imposta(false); };
  if (telefono.addEventListener) telefono.addEventListener("change", largo);
})();
