import type { I18n } from '@sveltekit-i18n/base';

import { withT } from '../src/shared/component';
import { takesOf } from '../src/shared/match';
import type { Match } from '../src/shared/types';
import Other from './components/Other.svelte';

export const FORMATS = Symbol.for('sveltekit-i18n.extension.T@1');

type Format = { name: string; takes: (i18n: I18n<any, any, any, any>, props: { key: string }) => boolean; render: unknown; options: unknown };

/** The formats a `T` lists. */
export const formatsOf = (i18n: { T?: unknown }) => (i18n.T as { [FORMATS]?: readonly Format[] } | undefined)?.[FORMATS];

/**
 * A format this copy of the shared modules adds, as the other package does:
 * `Other` renders the message as text, with the payload as it is.
 */
export const other = (match?: readonly Match[], name = 'other') => <I extends I18n<any, any, any, any>>(i18n: I) => withT(name, i18n, Other, { name }, takesOf(name, match, (value) => value));

/**
 * The `T` another copy of either package adds, built by hand: a list of
 * formats under the registry's symbol, which renders nothing on its own.
 */
export const foreign = (formats: Format[]) => <I extends I18n<any, any, any, any>>(i18n: I) => Object.assign(i18n, {
  T: Object.defineProperty(() => undefined, FORMATS, { value: Object.freeze(formats) }),
});

/** A format of a hand-built `T`, which renders with `Other`. */
export const entry = (name: string, takes: Format['takes'] = () => true): Format => ({ name, takes, render: Other, options: { name } });
