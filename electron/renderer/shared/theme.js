/** Aplicação e persistência do tema claro/escuro. */

import { t } from '../i18n/index.js';

export function applyTheme(theme, themeLabel) {
  document.body.dataset.theme = theme;
  if (themeLabel) {
    themeLabel.textContent = theme === 'light' ? t('theme.light') : t('theme.dark');
  }
}

export function initializeTheme(themeToggle, themeLabel) {
  const savedTheme = localStorage.getItem('vd-theme') || 'dark';
  applyTheme(savedTheme, themeLabel);
  themeToggle.checked = savedTheme === 'light';
  themeToggle.addEventListener('change', () => {
    const nextTheme = themeToggle.checked ? 'light' : 'dark';
    applyTheme(nextTheme, themeLabel);
    localStorage.setItem('vd-theme', nextTheme);
  });
}
