/**
 * EDIZIONE D'INVERNO — neve sulla copertina della home e nel piè di pagina,
 * così la pagina si apre e si chiude sotto la stessa nevicata (niente luci: più sobrio).
 * - Neve: fiocchi su tre profondità, qualche grande fiocco sfocato in primo piano; ogni tanto,
 *   tra i fiocchi, scende la losanga d'oro dell'emblema.
 * - Capodanno (date in src/_data/inverno.js): bollicine dorate che salgono tra la neve e più losanghe;
 *   allo scoccare della mezzanotte del 1° gennaio, se la pagina è aperta, cade una pioggia di losanghe d'oro.
 * - Ogni scena si ferma da sola quando esce dallo schermo o la scheda è in secondo piano.
 * - Il pulsante nella riga della data ferma e riavvia (la scelta resta salvata); chi chiede meno movimento
 *   parte con la neve ferma.
 * - Fuori dalle date non fa nulla e toglie il bollo.
 * - Prova in anteprima: ?stagione=capodanno mostra la veste di Capodanno; ?brindisi aggiunge la mezzanotte dopo 3 secondi.
 */
(function () {
  "use strict";
  var cover = document.querySelector("[data-inverno]");
  var bollo = document.querySelector("[data-inverno-bollo]");
  if (!cover) return;

  function giorno(s, fine) { return new Date(s + (fine ? "T23:59:59" : "T00:00:00")); }
  var oggi = new Date();
  var q = new URLSearchParams(location.search);
  if (oggi < giorno(cover.dataset.dal) || oggi > giorno(cover.dataset.al, true)) { if (bollo) bollo.remove(); return; }
  var capodanno = q.get("stagione") === "capodanno" ||
    (oggi >= giorno(cover.dataset.capDal) && oggi <= giorno(cover.dataset.capAl, true));

  cover.classList.add("cover--inverno");
  var poco = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CHIAVE = "pc-neve";
  var accesa = (function () { try { var s = localStorage.getItem(CHIAVE); return s ? s === "si" : !poco; } catch (e) { return !poco; } })();


  /* ── Una scena: la neve su un fondo scuro (copertina o piè di pagina) ── */
  var ventoMira = 0;
  function scena(el) {
    var vento = 0;
    el.classList.add("inv-scena");
    if (capodanno) el.classList.add("inv--capodanno");
    /* ── Neve (e bollicine a Capodanno) ─────────────────────────────────── */
    var cv = document.createElement("canvas");
    cv.className = "neve";
    cv.setAttribute("aria-hidden", "true");
    el.appendChild(cv);
    var ctx = cv.getContext("2d");
    var W = 0, H = 0, dpr = 1, fiocchi = [], extra = [], visibile = true, raf = 0, prima = 0;

    // Un fiocco morbido disegnato una volta sola e poi riusato (più leggero per i telefoni)
    function morbido(rgb) {
      var c = document.createElement("canvas");
      c.width = c.height = 64;
      var s = c.getContext("2d");
      var gr = s.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(" + rgb + ",1)");
      gr.addColorStop(0.35, "rgba(" + rgb + ",0.75)");
      gr.addColorStop(1, "rgba(" + rgb + ",0)");
      s.fillStyle = gr; s.fillRect(0, 0, 64, 64);
      return c;
    }
    var sprite = morbido("255,252,246");
    var spriteOro = morbido("255,214,140");

    // tipo: "f" fiocco, "b" grande fiocco sfocato in primo piano, "l" losanga, "c" bollicina
    function nuovo(inizio, tipo) {
      var z = Math.random();                         // profondità: 0 lontano, 1 vicino
      var r = Math.random();
      tipo = tipo || (r < (capodanno ? 0.1 : 0.05) ? "l" : r < 0.08 + (capodanno ? 0.05 : 0) ? "b" : capodanno && r < 0.32 ? "c" : "f");
      var f = {
        t: tipo, z: z,
        x: Math.random() * W,
        y: inizio ? Math.random() * H : -14 - Math.random() * 40,
        r: 1.2 + z * z * 3.6,
        vy: 0.22 + z * 0.75 + Math.random() * 0.15,
        fase: Math.random() * 6.28,
        amp: 0.25 + Math.random() * 0.6,
        a: 0.45 + z * 0.5,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.02
      };
      if (tipo === "l") { f.r = 4 + z * 2.5; f.a = 0.9; }
      if (tipo === "b") { f.r = 9 + Math.random() * 9; f.a = 0.07 + Math.random() * 0.07; f.vy = 0.9 + Math.random() * 0.5; }
      if (tipo === "c") {                            // bollicina: sale dal basso, ondeggia, si accende e si spegne
        f.r = 1.4 + z * 2.6; f.vy = -(0.35 + z * 0.7); f.a = 0.5 + z * 0.4;
        f.y = inizio ? Math.random() * H : H + 10 + Math.random() * 40;
      }
      return f;
    }
    function misura() {
      var r = el.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, r.width < 720 ? 1.5 : 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var quanti = Math.max(32, Math.min(140, Math.round(W * H / 10000)));
      while (fiocchi.length < quanti) fiocchi.push(nuovo(true));
      fiocchi.length = quanti;
    }
    function losanga(f, colore) {
      var s = f.r, sh = 0.55 + 0.45 * Math.abs(Math.cos(f.rot * 2));   // luccica girando
      ctx.save();
      ctx.translate(f.x, f.y); ctx.rotate(f.rot);
      ctx.globalAlpha = f.a * sh;
      ctx.strokeStyle = ctx.fillStyle = colore || "#ecc677"; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(0, -s * 1.35); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.35); ctx.lineTo(-s, 0); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    function bollicina(f) {
      ctx.globalAlpha = f.a * (0.6 + 0.4 * Math.sin(f.fase * 3));
      ctx.strokeStyle = "#f3d58c"; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.stroke();
      ctx.fillStyle = "#fff4d6";
      ctx.beginPath(); ctx.arc(f.x - f.r * 0.35, f.y - f.r * 0.35, f.r * 0.28, 0, 6.283); ctx.fill();
    }
    function muovi(f, dt) {
      f.fase += 0.012 * dt;
      f.y += f.vy * dt;
      f.x += (Math.sin(f.fase) * f.amp * 0.35 + vento * (0.4 + f.z)) * dt;
      f.rot += f.vr * dt;
      if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
    }
    function disegna(f) {
      if (f.t === "l") return losanga(f);
      if (f.t === "c") return bollicina(f);
      var s = f.r * 2.6;
      ctx.globalAlpha = f.a;
      ctx.drawImage(f.t === "b" && capodanno ? spriteOro : sprite, f.x - s / 2, f.y - s / 2, s, s);
    }
    function passo(ora) {
      raf = 0;
      var dt = prima ? Math.min(3, (ora - prima) / 16.67) : 1;   // stessa velocità a 60 e a 120 Hz
      prima = ora;
      vento += (ventoMira - vento) * 0.02 * dt;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < fiocchi.length; i++) {
        var f = fiocchi[i];
        muovi(f, dt);
        if (f.y > H + 30 || f.y < -40) { fiocchi[i] = nuovo(false); continue; }
        disegna(f);
      }
      // Pioggia di mezzanotte: losanghe d'oro più grandi, che si esauriscono da sole
      for (var k = extra.length - 1; k >= 0; k--) {
        var e = extra[k];
        muovi(e, dt);
        if (e.y > H + 30) { extra.splice(k, 1); continue; }
        losanga(e, e.col);
      }
      ctx.globalAlpha = 1;
      avvia();
    }
    function avvia() { if (!raf && accesa && visibile && !document.hidden) raf = requestAnimationFrame(passo); }
    function ferma() { if (raf) cancelAnimationFrame(raf); raf = 0; prima = 0; }

    /* La mezzanotte in questa scena: se si vede, cade una pioggia di losanghe d'oro */
    function brindisi() {
      if (poco || !accesa || !visibile) return;
      var quante = W < 720 ? 50 : 110;
      var ori = ["#ecc677", "#f6d27e", "#fff1c9", "#e9b856"];
      for (var i = 0; i < quante; i++) {
        var e = nuovo(false, "l");
        e.y = -10 - Math.random() * H * 0.6;
        e.r = 3.5 + Math.random() * 4;
        e.vy = 1 + Math.random() * 1.6;
        e.vr = (Math.random() - 0.5) * 0.08;
        e.a = 1;
        e.col = ori[i % ori.length];
        extra.push(e);
      }
      avvia();
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (v) { visibile = v[0].isIntersecting; visibile ? avvia() : ferma(); }).observe(el);
    } else visibile = true;

    misura();
    if (!accesa) cv.classList.add("is-ferma");
    avvia();

    return {
      avvia: avvia, ferma: ferma, brindisi: brindisi,
      ridisegna: misura,
      spegni: function (si) {
        cv.classList.toggle("is-ferma", si);
        if (!si) avvia(); else setTimeout(function () { if (!accesa) { ferma(); ctx.clearRect(0, 0, W, H); } }, 1200);
      }
    };
  }
  // In ogni scena visibile l'IntersectionObserver la avvia; parte ferma finché non compare
  var scene = [cover].concat([].slice.call(document.querySelectorAll("[data-inverno-scena]"))).map(scena);

  /* ── Mezzanotte del 1° gennaio: il brindisi, in tutte le scene ─────── */
  function brindisi() { scene.forEach(function (s) { s.brindisi(); }); }
  if (capodanno) {
    var mezzanotte = new Date(oggi.getFullYear() + (oggi.getMonth() === 11 ? 1 : 0), 0, 1, 0, 0, 0);
    var manca = mezzanotte - oggi;
    if (manca > 0 && manca < 864e5) setTimeout(brindisi, manca);
    if (q.has("brindisi")) setTimeout(brindisi, 3000);
  }

  // Il vento segue il puntatore (solo con il mouse): a sinistra soffia verso sinistra, e viceversa
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") ventoMira = (e.clientX / window.innerWidth - 0.5) * 0.9;
  }, { passive: true });

  document.addEventListener("visibilitychange", function () {
    scene.forEach(function (s) { document.hidden ? s.ferma() : s.avvia(); });
  });

  var t0;
  window.addEventListener("resize", function () {
    clearTimeout(t0);
    t0 = setTimeout(function () { scene.forEach(function (s) { s.ridisegna(); }); }, 150);
  });

  /* ── Pulsante nella riga della data ─────────────────────────────────── */
  var btn = document.querySelector("[data-neve]");
  function aggiornaBtn() {
    if (!btn) return;
    btn.setAttribute("aria-pressed", accesa ? "true" : "false");
    var txt = accesa ? "Ferma la neve" : "Fai nevicare";
    btn.querySelector(".inv-neve-txt").textContent = txt;
    btn.title = txt;
  }
  if (btn) {
    btn.hidden = false;
    btn.addEventListener("click", function () {
      accesa = !accesa;
      try { localStorage.setItem(CHIAVE, accesa ? "si" : "no"); } catch (e) {}
      scene.forEach(function (s) { s.spegni(!accesa); });
      aggiornaBtn();
    });
  }

  aggiornaBtn();
})();
