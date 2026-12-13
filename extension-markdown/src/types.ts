import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Entry, Match, Prior, Props as PropsOf, WithT as WithTOf } from './shared/types.js';

export type { Entry, Match } from './shared/types.js';

type AnyI18n = I18n<any, any, any, any>;

/** Entries by the node of a message they render. */
export type Components = {
  /** A paragraph, once a blank line splits the message; unmapped by default. */
  paragraph?: Entry | undefined;
  /** `*text*`; `'em'` by default. */
  emphasis?: Entry | undefined;
  /** `**text**`; `'strong'` by default. */
  strong?: Entry | undefined;
  /** `` `text` ``; `'code'` by default. */
  code?: Entry | undefined;
  /** `[text](href "title")` and `<https://…>`; `'a'` by default. */
  link?: Entry | undefined;
  /** `![alt](src "title")`; unmapped by default, so its description renders. */
  image?: Entry | undefined;
  /** Two spaces or a backslash before a line ending; `'br'` by default. */
  break?: Entry | undefined;
};

export type Report = {
  code: 'node-unmapped' | 'url-blocked' | 'nesting-invalid';
  key: string;
  locale: string;
  /** The node as the map names it: the one unmapped or blocked, or the link held in a link. */
  node?: keyof Components;
  /** The attribute dropped, for `url-blocked`. */
  attribute?: 'href' | 'src';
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
   * with the payload made inert, and must be pure.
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
export interface WithMarkdown extends Extension.Operator {
  readonly output: this['input'] extends AnyI18n ? WithT<this['input']> : this['input'];
}
