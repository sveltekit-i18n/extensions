import { I18n } from '@sveltekit-i18n/base';
import type { Config } from '@sveltekit-i18n/base';
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';

import stores from '../../dist/index.js';

const CONFIG: Config.T = {
  initLocale: 'en',
  parser: {
    parse: (text, _params, _locale, key) => text ?? key,
  },
  log: {
    level: 'error',
  },
  translations: {
    en: { common: { hi: 'Hello!' } },
    cs: { common: { hi: 'Ahoj!' } },
  },
};

// The stores track the instance from the microtask after the extension ran.
const tracking = () => new Promise<void>((done) => { queueMicrotask(done); });

// The published `dist/`, its `#subscribe` resolved through the package's own
// `imports` map as a browser build resolves it.
describe('published artifact, in the browser', () => {
  it('notifies the subscribers of a store', async () => {
    const i18n = new I18n({ ...CONFIG, extensions: [stores] });
    const locales: (string | undefined)[] = [];
    const texts: string[] = [];
    const unsubscribe = [
      i18n.locale.subscribe((locale) => { locales.push(locale); }),
      i18n.t.subscribe((t) => { texts.push(t('common.hi')); }),
    ];

    await tracking();
    await i18n.setLocale('cs');
    flushSync();

    expect(locales).toEqual(['en', 'cs']);
    expect(texts).toEqual(['Hello!', 'Ahoj!']);

    for (const stop of unsubscribe) stop();
  });
});
