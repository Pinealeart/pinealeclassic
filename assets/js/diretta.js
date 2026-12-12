/* «La luce di sala»: segnala le dirette di «Concerti in streaming» senza aggiornamenti a mano.
   Legge orario d'inizio e durata da #dirette-dati (partials/diretta-dati.njk) e decide da solo:
   - il giorno del concerto, fascia in home «Stasera» / «Oggi» con il conto alla rovescia;
   - negli ultimi 15 minuti «Sta per cominciare» (il video sulla pagina dei concerti è già aperto);
   - durante il concerto «In diretta», con il filo d'oro che segna a che punto è la serata,
     il pallino nel menu e «● In diretta» nel titolo della scheda del browser;
   - a concerto finito (fine stimata dalla durata) tutto sparisce.
   Per provare un orario: ?ora=2026-12-05T19:30 (ora italiana). */
(function () {
  "use strict";
  var datiEl = document.getElementById("dirette-dati");
  if (!datiEl) return;
  var dirette;
  try { dirette = JSON.parse(datiEl.textContent); } catch (_) { return; }
  if (!dirette || !dirette.length) return;

  var MIN = 60000;
  var APERTURA_MIN = 15;   // come in in-onda.js: il lettore apre 15 minuti prima
  var ROMA = "Europe/Rome";

  /* Orario di prova (?ora=…): spostamento fisso rispetto all'orologio vero, così il tempo scorre */
  var scarto = 0;
  var prova = new URLSearchParams(location.search).get("ora");
  if (prova) {
    var t = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(prova) ? prova : prova + "+01:00");
    if (!isNaN(t)) scarto = t - Date.now();
  }
  function adesso() { return Date.now() + scarto; }

  /* Città fuori dal fuso italiano: l'ora locale della sala si mostra solo se è diversa dalla nostra */
  var FUSI = {
    "Londra": "Europe/London", "Dublino": "Europe/Dublin", "Lisbona": "Europe/Lisbon",
    "Helsinki": "Europe/Helsinki", "Tallinn": "Europe/Tallinn", "Riga": "Europe/Riga",
    "Atene": "Europe/Athens", "Mosca": "Europe/Moscow", "New York": "America/New_York",
    "Chicago": "America/Chicago", "Los Angeles": "America/Los_Angeles", "Tokyo": "Asia/Tokyo"
  };
  function citta(c) { var p = (c.luogo || "").split(","); return p[p.length - 1].trim(); }
  function ora(ms, tz) {
    return new Date(ms).toLocaleTimeString("it-IT", { timeZone: tz || ROMA, hour: "2-digit", minute: "2-digit" });
  }
  function giorno(ms) { return new Date(ms).toLocaleDateString("en-CA", { timeZone: ROMA }); }
  function oraSala(c, ms) {
    var tz = FUSI[citta(c)];
    if (!tz) return null;
    var la = ora(ms, tz);
    return la === ora(ms) ? null : la;
  }
  function fra(ms) {
    var m = Math.max(1, Math.round(ms / MIN));
    var h = Math.floor(m / 60), r = m % 60;
    var oreTxt = h === 1 ? "1 ora" : h + " ore";
    var minTxt = r === 1 ? "1 minuto" : r + " minuti";
    if (!h) return "fra " + minTxt;
    return "fra " + oreTxt + (r ? " e " + minTxt : "");
  }

  function stato(c, now) {
    var inizio = Date.parse(c.inizio);
    if (isNaN(inizio)) return null;
    var fine = inizio + (+c.durata || 120) * MIN;
    var s = { c: c, inizio: inizio, fine: fine };
    if (now >= fine) return null;
    if (now >= inizio) { s.fase = "live"; s.peso = 0; }
    else if (now >= inizio - APERTURA_MIN * MIN) { s.fase = "pre"; s.peso = 1; }
    else if (giorno(inizio) === giorno(now)) { s.fase = "oggi"; s.peso = 2; }
    else return null;
    return s;
  }
  function attive(now) {
    return dirette.map(function (c) { return stato(c, now); })
      .filter(Boolean)
      .sort(function (a, b) { return a.peso - b.peso || a.inizio - b.inizio; });
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; });
  }
  function link(c) { return "/concerti-in-streaming/#" + encodeURIComponent(c.id); }

  /* ── Fascia in home ─────────────────────────────────────────────────── */
  var sala = document.querySelector("[data-sala]");
  var firmaSala = "";

  function testoFascia(s, now) {
    var c = s.c, h = ora(s.inizio), la = oraSala(c, s.inizio);
    var k, meta, cta;
    if (s.fase === "oggi") {
      var sera = +new Date(s.inizio).toLocaleTimeString("en-GB", { timeZone: ROMA, hour: "2-digit", hourCycle: "h23" }) >= 18;
      k = sera ? "Stasera" : "Oggi";
      meta = "Comincia alle " + h + (la ? " (alle " + la + " a " + citta(c) + ")" : "") + ", " + fra(s.inizio - now);
      cta = "Leggi la guida prima";
    } else if (s.fase === "pre") {
      k = "Sta per cominciare";
      meta = "Alle " + h + ", " + fra(s.inizio - now) + ". Il collegamento è già aperto";
      cta = "Guarda con la guida";
    } else {
      k = "In diretta";
      var laOra = oraSala(c, now);
      meta = "Cominciato alle " + h + ", fine prevista verso le " + ora(s.fine) +
        (laOra ? " · a " + citta(c) + " sono le " + laOra : "");
      cta = "Guarda con la guida";
    }
    return { k: k, meta: meta, cta: cta };
  }

  function disegnaFascia(lista, now) {
    if (!sala) return;
    if (!lista.length) {
      if (!sala.hidden) { sala.hidden = true; sala.innerHTML = ""; firmaSala = ""; }
      return;
    }
    var s = lista[0], t = testoFascia(s, now);
    var altri = lista.slice(1, 3);
    var firma = s.c.id + "|" + s.fase + "|" + t.meta + "|" + altri.map(function (a) { return a.c.id + a.fase; }).join();
    var avanz = s.fase === "live" ? Math.min(100, Math.max(0, (now - s.inizio) / (s.fine - s.inizio) * 100)) : 0;

    if (firma !== firmaSala) {
      firmaSala = firma;
      var altriHtml = altri.length ? '<p class="sala-altri">' + altri.map(function (a) {
        var pref = a.fase === "live" ? "In diretta anche" : a.inizio === s.inizio ? "Alla stessa ora" : "Più tardi, alle " + ora(a.inizio);
        return pref + ': <a href="' + link(a.c) + '" data-umami-event="Luce di sala: altro">' + a.c.titolo + "</a>";
      }).join("<br>") + "</p>" : "";

      sala.className = "sala sala--" + s.fase;
      sala.innerHTML =
        '<div class="sala-inner wrap">' +
          '<p class="sala-kicker"><span class="sala-luce" aria-hidden="true"></span>' + esc(t.k) +
            '<span class="sala-sep" aria-hidden="true">·</span><span class="sala-luogo">' + esc(s.c.luogo || "") + "</span></p>" +
          '<a class="sala-link" href="' + link(s.c) + '" data-umami-event="Luce di sala" data-umami-event-fase="' + s.fase + '">' +
            '<span class="sala-autori">' + esc(s.c.autori || "") + "</span>" +
            '<span class="sala-titolo">' + s.c.titolo + "</span>" +
            '<span class="sala-meta">' + esc(t.meta) + "</span>" +
            '<span class="sala-cta">' + esc(t.cta) + '<span aria-hidden="true"> →</span></span>' +
          "</a>" +
          altriHtml +
        "</div>" +
        (s.fase === "live" ? '<div class="sala-filo" aria-hidden="true"><i></i></div>' : "");
      sala.hidden = false;
    }
    var filo = sala.querySelector(".sala-filo i");
    if (filo) filo.style.width = avanz.toFixed(2) + "%";
  }

  /* ── Pallino nel menu e titolo della scheda ─────────────────────────── */
  var navLink = document.querySelector('a.nav-prog[href="/concerti-in-streaming/"]');
  var navBadge = navLink && navLink.querySelector(".nav-nuovo");
  var badgeOrig = navBadge ? navBadge.textContent : "";
  var titoloOrig = document.title;
  var PREF = "● In diretta · ";

  function segnala(lista) {
    var live = lista.some(function (s) { return s.fase === "live"; });
    if (navLink) {
      navLink.classList.toggle("is-diretta", live);
      if (navBadge) navBadge.textContent = live ? "In diretta" : badgeOrig;
      else if (live && !navLink.querySelector(".nav-diretta")) {
        var b = document.createElement("span");
        b.className = "nav-nuovo nav-diretta";
        b.textContent = "In diretta";
        navLink.querySelector(".nav-prog-main").appendChild(b);
      } else if (!live) {
        var x = navLink.querySelector(".nav-diretta");
        if (x) x.remove();
      }
    }
    var base = document.title.indexOf(PREF) === 0 ? document.title.slice(PREF.length) : document.title;
    if (base !== titoloOrig.replace(PREF, "")) titoloOrig = base;
    document.title = live ? PREF + base : base;
  }

  function aggiorna() {
    var now = adesso();
    var lista = attive(now);
    disegnaFascia(lista, now);
    segnala(lista);
  }

  aggiorna();
  setInterval(aggiorna, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) aggiorna(); });
})();
