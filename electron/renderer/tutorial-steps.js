/**
 * Tutorial — Definições dos passos do tour (resolvidos via t()).
 */

import { t } from './i18n/index.js';

export function getSteps() {
  return [
    {
      target: '[data-field="url"]',
      position: 'bottom',
      title: t('tutorial.stepOf', { current: 1, total: 4 }),
      text: `${t('tutorial.step1Title')}\n\n${t('tutorial.step1Text')}`,
    },
    {
      target: '[data-action="analyze"]',
      position: 'top',
      title: t('tutorial.stepOf', { current: 2, total: 4 }),
      text: `${t('tutorial.step2Title')}\n\n${t('tutorial.step2Text')}`,
    },
    {
      target: '[data-field="qualities"]',
      position: 'bottom',
      title: t('tutorial.stepOf', { current: 3, total: 4 }),
      text: `${t('tutorial.step3Title')}\n\n${t('tutorial.step3Text')}`,
    },
    {
      target: '[data-action="download"]',
      position: 'top',
      title: t('tutorial.stepOf', { current: 4, total: 4 }),
      text: `${t('tutorial.step4Title')}\n\n${t('tutorial.step4Text')}`,
    },
  ];
}
