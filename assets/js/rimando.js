// Pagine di condivisione dei brani di «Programma di sala»: chi le apre va subito al brano dentro il programma.
// (Le anteprime di WhatsApp, Facebook, Telegram… non eseguono script: leggono solo i meta della pagina.)
(function () {
  var s = document.currentScript, d = s && s.getAttribute("data-destinazione");
  if (d && d.charAt(0) === "/") location.replace(d);
})();
