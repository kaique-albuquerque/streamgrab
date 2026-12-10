/**
 * Painel de configurações — formulário de settings, salvar/restaurar.
 */

import { applyTheme } from './shared.js';
import { t, setLanguage } from './i18n/index.js';
import { enhanceNumberInput } from './custom-number.js';
import { enhanceToggle } from './custom-toggle.js';
import { showToast } from './toast.js';

export function createSettingsPanel({ dom, onRefreshQueue, onQualityChange, onContainerChange }) {
  async function renderSettingsPanel() {
    const form = document.getElementById('settingsForm');
    if (!form) return;
    let settings;
    try {
      settings = await window.api.settingsGet();
    } catch {
      return;
    }
    for (const input of form.querySelectorAll('[data-setting]')) {
      const key = input.dataset.setting;
      const value = settings[key];
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
        enhanceToggle(input)?.sync?.();
      }
      else if (input.type === 'number') {
        input.value = value == null ? '' : String(value);
        // Slider/chip customizados acompanham o valor carregado.
        enhanceNumberInput(input)?.sync?.();
      }
      else if (key === 'defaultQuality') {
        // Arquivos antigos podem ter '' (campo livre): o menu assume 'best'.
        const valid = ['best', '1080p', '720p', '480p', '360p', 'lowest'];
        input.value = valid.includes(value) ? value : 'best';
        input._customSelectHandle?.sync?.();
      }
      else input.value = value == null ? '' : String(value);
    }
  }

  function collectSettingsForm() {
    const form = document.getElementById('settingsForm');
    const partial = {};
    for (const input of form.querySelectorAll('[data-setting]')) {
      const key = input.dataset.setting;
      if (input.type === 'checkbox') partial[key] = input.checked;
      else if (input.type === 'number') {
        const n = Number(input.value);
        partial[key] = Number.isFinite(n) ? n : null;
      } else {
        partial[key] = input.value.trim();
      }
    }
    return partial;
  }

  function settingsStatus(text, ok = true) {
    const el = document.querySelector('[data-field="settingsStatus"]');
    if (el) {
      el.textContent = text;
      el.style.color = ok ? 'var(--accent)' : 'var(--danger)';
    }
  }

  async function saveSettings() {
    const partial = collectSettingsForm();
    const res = await window.api.settingsUpdate(partial);
    if (res?.ok) {
      // Troca imediata do idioma (sem reiniciar): reaplica data-i18n e
      // dispara streamgrab:language-changed para os painéis re-renderizarem.
      if (partial.language) await setLanguage(partial.language);
      if (partial.defaultQuality) onQualityChange?.(partial.defaultQuality);
      if (partial.videoContainer) onContainerChange?.(partial.videoContainer);
      settingsStatus(t('settings.saved'));
      showToast(t('settings.saved'), { kind: 'success' });
      if (partial.theme === 'light' || partial.theme === 'dark') {
        localStorage.setItem('vd-theme', partial.theme);
        applyTheme(partial.theme, dom.themeLabel);
      }
      onRefreshQueue?.();
    } else {
      const message = res?.error || t('settings.saveFailed');
      settingsStatus(message, false);
      showToast(message, { kind: 'error' });
    }
  }

  async function resetSettings() {
    await window.api.settingsReset();
    await renderSettingsPanel();
    settingsStatus(t('settings.resetDone'));
    showToast(t('settings.resetDone'), { kind: 'success' });
  }

  async function pickDir() {
    const picked = await window.api.pickOutputDir();
    if (picked) {
      const input = document.querySelector('[data-setting="defaultDir"]');
      if (input) input.value = picked;
    }
  }

  return { renderSettingsPanel, saveSettings, resetSettings, pickDir };
}
