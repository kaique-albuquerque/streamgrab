/**
 * panels.js — Orquestrador de painéis da UI.
 *
 * Coordena as views (videos/queue/history/settings) e delega a renderização
 * para módulos dedicados:
 *  - panel-queue.js      → fila de downloads
 *  - panel-history.js    → histórico e filtros
 *  - panel-settings.js   → configurações
 *  - panel-constants.js  → constantes compartilhadas
 */

import { initializeTheme } from './shared.js';
import { VIEWS } from './panel-constants.js';
import { createQueuePanel } from './panel-queue.js';
import { createHistoryPanel } from './panel-history.js';
import { createSettingsPanel } from './panel-settings.js';
import { createTranscribePanel } from './panel-transcribe.js';
import { createFilesPanel } from './panel-files.js';

const VIEW_BUTTONS = {
  videos: 'viewVideosBtn',
  files: 'viewFilesBtn',
  queue: 'viewQueueBtn',
  history: 'viewHistoryBtn',
  transcribe: 'viewTranscribeBtn',
  settings: 'viewSettingsBtn',
};

export function createPanelsController({ dom, tabsController }) {
  const queuePanel = createQueuePanel({ tabsController });
  const historyPanel = createHistoryPanel({
    onRefreshBoth: () => {
      queuePanel.refreshQueuePanel();
      historyPanel.refreshHistoryPanel();
    },
  });
  const settingsPanel = createSettingsPanel({
    dom,
    onRefreshQueue: () => queuePanel.refreshQueuePanel(),
    onQualityChange: (quality) => tabsController.setDefaultQuality?.(quality),
    onContainerChange: (container) => tabsController.setVideoContainer?.(container),
  });
  const transcribePanel = createTranscribePanel();
  const filesPanel = createFilesPanel();

  function switchView(name) {
    if (!VIEWS.includes(name)) return;
    for (const viewName of VIEWS) {
      const view = document.getElementById(`view-${viewName}`);
      const btn = document.getElementById(VIEW_BUTTONS[viewName]);
      if (view) view.hidden = viewName !== name;
      if (btn) btn.classList.toggle('active', viewName === name);
    }
    if (name === 'queue') queuePanel.refreshQueuePanel();
    if (name === 'history') historyPanel.refreshHistoryPanel();
    if (name === 'transcribe') transcribePanel.refreshTranscribePanel();
    if (name === 'settings') settingsPanel.renderSettingsPanel();
  }

  function initializePanels() {
    const wire = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    wire('viewVideosBtn', () => switchView('videos'));
    wire('viewFilesBtn', () => switchView('files'));
    wire('viewQueueBtn', () => switchView('queue'));
    wire('viewHistoryBtn', () => switchView('history'));
    wire('viewTranscribeBtn', () => switchView('transcribe'));
    wire('viewSettingsBtn', () => switchView('settings'));

    wire('queueRefreshBtn', () => queuePanel.refreshQueuePanel());
    wire('queueTogglePauseBtn', async () => {
      // Não compara o texto do botão (traduzido): lê o estado atual da fila.
      let paused = false;
      try {
        paused = Boolean((await window.api.queueList())?.paused);
      } catch { /* mantém o padrão */ }
      await window.api.queueSetPaused(!paused);
      queuePanel.refreshQueuePanel();
    });

    wire('historyRefreshBtn', () => historyPanel.refreshHistoryPanel());
    wire('historyClearBtn', async () => {
      await window.api.historyClear();
      historyPanel.refreshHistoryPanel();
    });

    wire('settingsSaveBtn', () => settingsPanel.saveSettings());
    wire('settingsResetBtn', () => settingsPanel.resetSettings());
    wire('settingsPickDirBtn', () => settingsPanel.pickDir());

    queuePanel.refreshQueuePanel();
    historyPanel.refreshHistoryPanel();
    settingsPanel.renderSettingsPanel();
    filesPanel.initializeFilesPanel();

    // Troca imediata de idioma: re-renderiza os painéis a partir do estado
    // já carregado (sem perder itens nem duplicar listas).
    document.addEventListener('streamgrab:language-changed', () => {
      queuePanel.refreshQueuePanel();
      historyPanel.refreshHistoryPanel();
      transcribePanel.refreshTranscribePanel();
      settingsPanel.renderSettingsPanel();
    });
  }

  return {
    initializeTheme() {
      initializeTheme(dom.themeToggle, dom.themeLabel);
    },
    initializePanels,
    refreshQueuePanel: () => queuePanel.refreshQueuePanel(),
    refreshHistoryPanel: () => historyPanel.refreshHistoryPanel(),
    refreshTranscribePanel: () => transcribePanel.refreshTranscribePanel(),
    bindToolsTabs: () => transcribePanel.bindToolsTabs?.(),
    handleQueueEvent: (event, payload) => queuePanel.handleQueueEvent(event, payload),
    handleTranscribeEvent: (channel, data) => transcribePanel.handleTranscribeEvent(channel, data),
    handleConvertEvent: (type, data) => transcribePanel.handleConvertEvent(type, data),
    handleTranslateEvent: (type, data) => transcribePanel.handleTranslateEvent(type, data),
    handleFileEvent: (data) => filesPanel.handleFileEvent(data),
  };
}
