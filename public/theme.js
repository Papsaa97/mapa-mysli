// Nastaví režim ještě před vykreslením, aby stránka neproblikla.
(function () {
  var stored = null;
  try {
    stored = window.localStorage.getItem('mapa-mysli:v1:theme');
  } catch (_error) {
    stored = null;
  }
  var prefersDark = false;
  try {
    var media =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    prefersDark = Boolean(media && media.matches);
  } catch (_error) {
    prefersDark = false;
  }
  var isDark = stored === 'dark' || (stored !== 'light' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
})();
