// Nastro del tempo di «Programma di sala»: il brano scelto sta al centro, sotto l'ago; il passato è a sinistra.
// Trascinando il nastro da sinistra a destra si va a ritroso. Lo scorrimento è quello del browser
// (dito, trackpad, aggancio al centro); qui si aggiungono il trascinamento col mouse, l'anno che scorre,
// le frecce e l'accordo con il lettore (evento «pc-brano», da programma.js).
// Sotto il nastro si vede una scheda sola, quella del brano al centro; senza JavaScript restano tutte in colonna.
// L'elenco è in direction: rtl, quindi il primo brano (il più recente) è a destra e scrollLeft va da 0 in negativo.
(() => {
  const fermo = matchMedia("(prefers-reduced-motion: reduce)");
  for (const nav of document.querySelectorAll("[data-nastro]")) {
    const $ = (s) => nav.querySelector(s);
    const lista = $("[data-nastro-lista]"), anno = $("[data-nastro-anno]"), opera = $("[data-nastro-opera]");
    const operaTxt = $("[data-nastro-opera-txt]"), prima = $("[data-nastro-prima]"), dopo = $("[data-nastro-dopo]");
    const voci = [...lista.children], ultimo = voci.length - 1;
    if (ultimo < 1) continue;
    const testi = voci.map((li) => li.dataset.anno);
    const numeri = testi.map((t) => +(/\d{4}/.exec(t) || [NaN])[0]);
    const passo = () => voci[0].getBoundingClientRect().width || 1;
    const punto = () => Math.min(ultimo, Math.max(0, -lista.scrollLeft / passo()));
    const limita = (i) => Math.min(ultimo, Math.max(0, i));
    let scelto = -1, raf = 0, timer = 0;

    /* La scheda del brano al centro */
    const corpo = document.querySelector(".prog-lista"), schede = corpo ? [...corpo.children] : [];
    const nome = (k) => `${testi[k]} · ${voci[k].querySelector("b").textContent}`;
    let mostrata = -1, quiete = 0, passi = null;
    const mostra = (i) => {
      clearTimeout(quiete); quiete = 0;
      if (i === mostrata || !schede[i]) return;
      // il passato entra da sinistra, il presente da destra, come sul nastro
      if (mostrata >= 0) corpo.style.setProperty("--da", i > mostrata ? "-36px" : "36px");
      corpo.classList.toggle("is-cambio", mostrata >= 0);
      mostrata = i;
      schede.forEach((li, k) => li.classList.toggle("is-mostrata", k === i));
      for (const b of passi.children) {
        const k = i + +b.dataset.passo;
        b.hidden = !voci[k];
        if (voci[k]) b.querySelector("span").textContent = nome(k);
      }
    };
    if (corpo) {
      // in fondo alla scheda: il brano più antico a sinistra, il più recente a destra
      passi = document.createElement("nav");
      passi.className = "prog-passi"; passi.setAttribute("aria-label", "Altri brani del programma");
      passi.innerHTML = '<button type="button" data-passo="1"><small>← A ritroso</small><span></span></button><button type="button" data-passo="-1"><small>Più recente →</small><span></span></button>';
      corpo.after(passi);
      passi.addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        const i = limita(mostrata + +b.dataset.passo);
        mostra(i); vai(i);
        nav.scrollIntoView({ behavior: fermo.matches ? "auto" : "smooth", block: "start" });
      });
      corpo.classList.add("is-sfoglia");
    }

    const disegna = () => {
      raf = 0;
      const p = punto(), i = Math.round(p);
      voci.forEach((li, k) => li.style.setProperty("--d", Math.min(1, Math.abs(k - p)).toFixed(3)));
      // tra un brano e l'altro l'anno scorre; fermo sul brano si legge la data esatta («c. 1738»)
      const a = Math.floor(p), b = Math.min(ultimo, a + 1);
      anno.textContent = Math.abs(p - i) < 0.03 || isNaN(numeri[a]) || isNaN(numeri[b])
        ? testi[i] : String(Math.round(numeri[a] + (numeri[b] - numeri[a]) * (p - a)));
      if (p > 0.25) nav.classList.add("is-mosso");
      if (i === scelto) return;
      scelto = i;
      voci.forEach((li, k) => li.classList.toggle("is-centro", k === i));
      operaTxt.textContent = voci[i].dataset.opera;
      opera.href = `#brano-${i + 1}`;
      prima.disabled = i === ultimo;
      dopo.disabled = i === 0;
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(disegna); };
    // Movimento guidato (clic, frecce, lettore, rilascio del mouse): animazione propria con l'aggancio del browser sospeso,
    // così arriva sempre esattamente sul brano chiesto. verso = brano di arrivo; -1 se il nastro lo muove la mano.
    let verso = -1, anim = 0;
    const lascia = () => { cancelAnimationFrame(anim); verso = -1; nav.classList.remove("is-guidato"); };
    const vai = (i, subito) => {
      cancelAnimationFrame(anim);
      verso = limita(i);
      const da = punto(), via = verso - da, t0 = performance.now();
      const dura = subito || fermo.matches ? 0 : Math.min(950, 380 + 75 * Math.abs(via));
      nav.classList.add("is-guidato");
      const quadro = (ora) => {
        const x = dura ? Math.min(1, Math.max(0, (ora - t0) / dura)) : 1;
        lista.scrollLeft = -(da + via * (1 - (1 - x) ** 3)) * passo();
        if (x < 1) { anim = requestAnimationFrame(quadro); return; }
        const i = verso;
        lascia(); mostra(i); chiedi();
      };
      if (dura) anim = requestAnimationFrame(quadro); else quadro(t0);
    };
    for (const t of ["pointerdown", "touchstart", "wheel", "keydown"]) lista.addEventListener(t, lascia, { passive: true });

    lista.addEventListener("scroll", () => {
      chiedi();
      clearTimeout(quiete); if (verso < 0) quiete = setTimeout(() => mostra(Math.round(punto())), 140); // quando il nastro si ferma
    }, { passive: true });
    addEventListener("resize", chiedi);
    let meta = 0; // più clic di fila sulle frecce: si conta dal brano già chiesto
    const freccia = (dir) => {
      const da = timer ? meta : scelto;
      meta = limita(da + dir); vai(meta);
      clearTimeout(timer); timer = setTimeout(() => (timer = 0), 500);
    };
    prima.addEventListener("click", () => freccia(1));
    dopo.addEventListener("click", () => freccia(-1));

    /* Trascinamento con il mouse (il dito usa lo scorrimento nativo) */
    let mosso = false, sceltoAlTocco = 0;
    lista.addEventListener("dragstart", (e) => e.preventDefault());
    lista.addEventListener("pointerdown", (e) => {
      mosso = false; sceltoAlTocco = scelto;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const x0 = e.clientX, s0 = lista.scrollLeft;
      let x = x0, t = e.timeStamp, v = 0;
      const muovi = (ev) => {
        if (!mosso && Math.abs(ev.clientX - x0) < 5) return;
        if (!mosso) { mosso = true; nav.classList.add("is-trascinato"); }
        const dt = ev.timeStamp - t;
        if (dt > 0) v = 0.7 * ((ev.clientX - x) / dt) + 0.3 * v;
        x = ev.clientX; t = ev.timeStamp;
        lista.scrollLeft = s0 - (ev.clientX - x0);
      };
      const fine = (ev) => {
        removeEventListener("pointermove", muovi); removeEventListener("pointerup", fine); removeEventListener("pointercancel", fine);
        if (!mosso) return;
        if (ev.timeStamp - t > 80) v = 0;
        vai(Math.round(punto() + Math.max(-2, Math.min(2, (v * 180) / passo())))); // un po' di slancio (al massimo due brani), poi si ferma
        nav.classList.remove("is-trascinato");
        setTimeout(() => (mosso = false), 0);
      };
      addEventListener("pointermove", muovi); addEventListener("pointerup", fine); addEventListener("pointercancel", fine);
    });
    // Clic su un brano laterale: va al centro. Clic su quello al centro (o Invio): si scende alla sua scheda.
    lista.addEventListener("click", (e) => {
      const li = e.target.closest("li");
      if (mosso) { e.preventDefault(); e.stopPropagation(); return; }
      if (!li || !e.detail || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const i = voci.indexOf(li);
      if (i !== sceltoAlTocco) { e.preventDefault(); vai(i); } else mostra(i);
    }, true);
    lista.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) vai(voci.indexOf(e.target.closest("li"))); });

    // Il brano in ascolto si porta al centro
    // (se intanto si sta leggendo la scheda di un altro brano, non la si cambia sotto gli occhi)
    let inAscolto = -1;
    document.addEventListener("pc-brano", (e) => {
      const i = e.detail - 1, segui = inAscolto < 0 || mostrata === inAscolto;
      inAscolto = i;
      if (segui) { mostra(i); vai(i); }
    });
    // Richiesta esplicita (elenco del lettore, «Inizia l'ascolto», «Riprendi»)
    document.addEventListener("pc-mostra", (e) => { mostra(e.detail - 1); vai(e.detail - 1); });
    // Link diretto a un brano: #brano-4, #ascolta-4
    const daLink = () => { const m = /^#(?:brano|ascolta)-(\d+)$/.exec(location.hash); return m && voci[m[1] - 1] ? m[1] - 1 : -1; };
    addEventListener("hashchange", () => { const i = daLink(); if (i >= 0) { mostra(i); vai(i); } });

    nav.classList.add("is-viva");
    disegna();
    const primo = daLink();
    mostra(Math.max(0, primo));
    if (primo >= 0) { vai(primo, true); requestAnimationFrame(() => nav.scrollIntoView({ block: "start" })); }
  }
})();
