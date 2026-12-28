/* Aplica o tema salvo antes da primeira pintura (sem flash claro/escuro). */
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) { /* localStorage indisponível: segue o padrão do CSS */ }
})();
