import type { I18n } from '@sveltekit-i18n/base';

import { withT } from '../shared/component.js';
import { takesOf } from '../shared/match.js';
import type { Takes } from '../shared/match.js';
import { finderOf } from './find.js';
import Rich from './Rich.svelte';
import type { Settings, Structure } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * The extension factory of a structured format: `options`, read as
 * `settingsOf` gives them, make an extension that adds `T` to the instance it
 * receives and returns that instance. On a `T` another format added, it adds
 * itself as a format of that `T`, which renders the keys that hold a document
 * of the structure, or those `match` takes.
 */
export const structured = <O extends object>(structure: Structure, settingsOf: (options: O) => Settings) => {
  const { name } = structure;
  const find = finderOf(structure);
  const holdsDocument: Takes = (i18n, { key, locale }) => find(i18n, key, locale) !== undefined;

  return (options: O) => {
    if (typeof options !== 'object' || options === null || typeof (options as Partial<AnyI18n>).loadTranslations === 'function') {
      throw new TypeError(`${name} is a factory of the options: put \`${name}({ onReport })\` in \`extensions\`.`);
    }

    const applied = new WeakSet<object>();
    const stated = settingsOf(options);
    const routed = takesOf(name, stated.match, (value) => value);
    const settings = { stated, routed, structure, find };

    return <I extends AnyI18n>(i18n: I): I => {
      if (applied.has(i18n)) return i18n;

      if (typeof i18n?.t !== 'function' || typeof i18n.l !== 'function') {
        throw new TypeError(`${name}() needs the instance itself: put it before any extension whose output is no instance, such as \`stores\`.`);
      }

      const augmented = withT(name, i18n, Rich, settings, routed ?? holdsDocument);

      applied.add(i18n);

      return augmented;
    };
  };
};
