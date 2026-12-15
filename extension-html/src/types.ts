import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Entry, Layer, Match, Prior, Props as PropsOf, WithT as WithTOf } from './shared/types.js';

export type { Entry, Layer, Match };

type AnyI18n = I18n<any, any, any, any>;

/**
 * Entries by the tag a translation names, lower-case: a native element by
 * name (`'strong'` for `<b>`), a component, either of them with props of the
 * app's own, or `null`, which unmaps a tag a lower layer maps. An entry of
 * `undefined` is none, so a lower layer's entry applies.
 */
export type Components = Layer;

export type Report = {
  code: 'tag-unmapped' | 'tag-dropped' | 'attribute-dropped' | 'url-blocked' | 'nesting-invalid';
  key: string;
  locale: string;
  /** The tag as the translation names it; absent for `nesting-invalid`. */
  tag?: string;
  /** The attribute dropped, for `attribute-dropped` and `url-blocked`. */
  attribute?: string;
  message: string;
};

export type Options = {
  /** Where the reports go; `null` discards them. */
  onReport: ((report: Report) => void) | null;
  /** The app's layer of the component map, over the defaults. */
  components?: Components;
  /**
   * The messages this format renders when `T` has more than one. Without
   * `match` it renders every message no format applied after it takes, and
   * goes first in the pipe. A string takes a key exactly, a `RegExp` a key it
   * matches from its start (`g` changes nothing, `y` anchors it), and a
   * predicate takes one when it returns `true`, given the key and the message `t` returns
   * with the payload escaped, and must be pure.
   */
  match?: readonly Match[];
};

/** `<T>`'s props: see `PropsOf` in `shared/types.ts`, with the maps of every format on `I`'s `T`. */
export type Props<I> = PropsOf<I, Prior<I> & Components>;

export type WithT<I> = WithTOf<I, Components>;

/**
 * An input that is no instance — a pipe that put an extension whose output is
 * no instance first — gets no `T`, so the mistake surfaces where `T` is used.
 */
export interface WithHtml extends Extension.Operator {
  readonly output: this['input'] extends AnyI18n ? WithT<this['input']> : this['input'];
}
