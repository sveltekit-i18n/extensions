import type { Extension, I18n } from '@sveltekit-i18n/base';

import { find } from './document.js';
import Rich from './Rich.svelte';
import { withT } from './shared/component.js';
import { takesOf } from './shared/match.js';
import type { Takes } from './shared/match.js';
import type { Options, Props, WithSlate, WithT } from './types.js';

export { documentsFactory } from './document.js';
export type { DocumentsOptions } from './document.js';
export type { Components, Elements, Entry, Mapping, Marks, Match, Node, Options, Part, Props, Report, WithSlate, WithT } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

const holdsDocument: Takes = (i18n, { key, locale }) => find(i18n, key, locale) !== undefined;

/**
 * Renders the Slate document a key holds as elements and components:
 * `<i18n.T key="article" params={{ name }} />`. The extension adds `T` to the
 * instance it receives and returns that instance, so it goes before any
 * extension whose output is no instance, such as `extension-stores`. On a
 * `T` `extension-html` or `extension-markdown` added, it adds itself as a
 * format of that `T`, which renders the keys that hold a document, or those
 * `match` takes.
 */
const slate = (options: Options) => {
  if (typeof options !== 'object' || options === null || typeof (options as Partial<AnyI18n>).loadTranslations === 'function') {
    throw new TypeError('slate is a factory of the options: put `slate({ onReport })` in `extensions`.');
  }

  const applied = new WeakSet<object>();
  const routed = takesOf('slate', options.match, (value) => value);
  const settings = { stated: options, routed };

  const extension = <I extends AnyI18n>(i18n: I): WithT<I> => {
    if (applied.has(i18n)) return i18n as WithT<I>;

    if (typeof i18n?.t !== 'function' || typeof i18n.l !== 'function') {
      throw new TypeError('slate() needs the instance itself: put it before any extension whose output is no instance, such as `stores`.');
    }

    const augmented = withT<I, Props<I>>('slate', i18n, Rich, settings, routed ?? holdsDocument);

    applied.add(i18n);

    return augmented;
  };

  return extension as typeof extension & Extension.Generic<WithSlate>;
};

export default slate;
