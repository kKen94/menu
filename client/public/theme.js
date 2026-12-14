// Sets the theme chosen in the header, Light or Dark, before the first paint, so the page does not show the system's
// theme while Angular starts. With Auto, or no choice yet, nothing is set and the page follows the system. ThemeService
// saves the choice under the same key (CONSTANTS.THEME_STORAGE_KEY) and keeps the page in step afterwards.
try {
  const mode = localStorage.getItem('menu.theme');
  if (mode === 'light' || mode === 'dark') document.documentElement.dataset.theme = mode;
} catch {
  // The browser can refuse its storage (a private window, cookies off): then the page follows the system.
}
