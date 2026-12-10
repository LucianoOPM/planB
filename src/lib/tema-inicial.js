// Va en línea en el <head> (layouts/Base.astro), antes de pintar, para que no parpadee el tema.
// «Sistema» no necesita nada: lo resuelve el CSS con prefers-color-scheme, también cuando el sistema cambia.
try {
  var tema = localStorage.getItem("tema");
  if (tema === "claro" || tema === "oscuro") document.documentElement.dataset.tema = tema;
} catch {}
