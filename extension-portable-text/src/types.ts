import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Entry, Match, Prior, Props as PropsOf, WithT as WithTOf } from './shared/types.js';
import type { Mapping, Report } from './structured/types.js';

export type { Entry, Match } from './shared/types.js';
export type { DocumentsOptions, Mapping, Node, Part, Report } from './structured/types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * Entries by the name a block, a list, a mark or a custom type of a document
 * renders under: a native element by name, a component, either of them with
 * props of the app's own, or `null`, which unmaps a name a lower layer maps.
 * A style, a list kind, a mark and a custom `_type` render under their own
 * names unless `types` or `marks` say otherwise, so an entry under a `_type`
 * of the app's own is all that type needs.
 */
export type Components = {
  [name: string]: Entry | undefined;
  /** A text block of the style `normal`, or of none; `'p'` by default. */
  normal?: Entry | undefined;
  /** The styles `h1` to `h6`; the elements of their names by default. */
  h1?: Entry | undefined;
  h2?: Entry | undefined;
  h3?: Entry | undefined;
  h4?: Entry | undefined;
  h5?: Entry | undefined;
  h6?: Entry | undefined;
  /** `'blockquote'` by default. */
  blockquote?: Entry | undefined;
  /** The list of the items whose `listItem` is `bullet`; `'ul'` by default. */
  bullet?: Entry | undefined;
  /** The list of the items whose `listItem` is `number`; `'ol'` by default. */
  number?: Entry | undefined;
  /** An item of any list; `'li'` by default. */
  'list-item'?: Entry | undefined;
  /** The decorator `strong`; `'strong'` by default. */
  strong?: Entry | undefined;
  /** The decorator `em`; `'em'` by default. */
  em?: Entry | undefined;
  /** The decorator `code`; `'code'` by default. */
  code?: Entry | undefined;
  /** The decorator `underline`; `'u'` by default. */
  underline?: Entry | undefined;
  /** The decorator `strike-through`; `'s'` by default. */
  'strike-through'?: Entry | undefined;
  /** The annotation `link`; `'a'` by default, with its `href`. */
  link?: Entry | undefined;
};

/**
 * Mappings by what a block renders by: the `style` of a text block, the
 * `listItem` of a list, `list-item` for an item, or the `_type` of a custom
 * block or inline object. `null` renders the content of that type alone.
 */
export type Types = { [type: string]: Mapping | null | undefined };

/**
 * Mappings by the mark of a span: the name of a decorator, or the `_type` of
 * the `markDefs` entry an annotation names, which a mapping function
 * receives. `null` drops a mark. Two marks are one when their mappings render
 * them alike, under one name and with the same props, so a function decides
 * that by what it returns.
 */
export type Marks = { [mark: string]: Mapping | null | undefined };

export type Options = {
  /** Where the reports go; `null` discards them. */
  onReport: ((report: Report) => void) | null;
  /** The app's layer of the component map, over the defaults. */
  components?: Components;
  /** The app's mappings of styles, lists and custom types. */
  types?: Types;
  /** The app's mappings of decorators and annotations, over the defaults. */
  marks?: Marks;
  /**
   * The messages this format renders when `T` has more than one. Without
   * `match` it renders every key whose value is a document, so it may stand
   * anywhere in the pipe. A string takes a key exactly, a `RegExp` a key it
   * matches from its start (`g` changes nothing, `y` anchors it), and a
   * predicate takes one when it returns `true`, given the key and what `t`
   * returns for it, and must be pure.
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
export interface WithPortableText extends Extension.Operator {
  readonly output: this['input'] extends AnyI18n ? WithT<this['input']> : this['input'];
}
