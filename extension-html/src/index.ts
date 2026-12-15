import type { Extension, I18n } from '@sveltekit-i18n/base';

import { escapePayload } from './parse.js';
import Rich from './Rich.svelte';
import { withT } from './shared/component.js';
import { takesOf } from './shared/match.js';
import type { Options, Props, WithHtml, WithT } from './types.js';

export { BLOCK_ELEMENTS } from './elements.js';
export type { Components, Entry, Layer, Match, Options, Props, Report, WithHtml, WithT } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * Renders the markup a translation carries as elements and components:
 * `<i18n.T key="intro" params={{ name }} />`. The extension adds `T` to the
 * instance it receives and returns that instance, so it goes before any
 * extension whose output is no instance, such as `extension-stores`. On a
 * `T` `extension-markdown` added, it adds itself as a format of that `T`,
 * which `match` routes a message to.
 */
const html = (options: Options) => {
  if (typeof options !== 'object' || options === null || typeof (options as Partial<AnyI18n>).loadTranslations === 'function') {
    throw new TypeError('html is a factory of the options: put `html({ onReport })` in `extensions`.');
  }

  const applied = new WeakSet<object>();
  const takes = takesOf('html', options.match, escapePayload);

  const extension = <I extends AnyI18n>(i18n: I): WithT<I> => {
    if (applied.has(i18n)) return i18n as WithT<I>;

    if (typeof i18n?.t !== 'function' || typeof i18n.l !== 'function') {
      throw new TypeError('html() needs the instance itself: put it before any extension whose output is no instance, such as `stores`.');
    }

    const augmented = withT<I, Props<I>>('html', i18n, Rich, options, takes);

    applied.add(i18n);

    return augmented;
  };

  return extension as typeof extension & Extension.Generic<WithHtml>;
};

export default html;
