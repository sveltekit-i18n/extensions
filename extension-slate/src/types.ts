import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Node } from './document.js';
import type { Entry, Match, Prior, Props as PropsOf, WithT as WithTOf } from './shared/types.js';

export type { Entry, Match } from './shared/types.js';
export type { Node } from './document.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * Entries by the name an element or a mark of a document renders under: a
 * native element by name, a component, either of them with props of the
 * app's own, or `null`, which unmaps a name a lower layer maps. An element
 * renders under its `type` unless `elements` says otherwise, so an entry
 * under a type of the app's own is all that type needs.
 */
export type Components = {
  [name: string]: Entry | undefined;
  /** `'p'` by default. */
  paragraph?: Entry | undefined;
  /** A `heading` of `level` 1 to 6; `'h1'` to `'h6'` by default. */
  heading1?: Entry | undefined;
  heading2?: Entry | undefined;
  heading3?: Entry | undefined;
  heading4?: Entry | undefined;
  heading5?: Entry | undefined;
  heading6?: Entry | undefined;
  /** A `list` of `format: 'ordered'`; `'ol'` by default. */
  'list-ordered'?: Entry | undefined;
  /** Any other `list`; `'ul'` by default. */
  'list-unordered'?: Entry | undefined;
  /** `'li'` by default. */
  'list-item'?: Entry | undefined;
  /** `'a'` by default, with the node's `url` as `href`. */
  link?: Entry | undefined;
  /** `'blockquote'` by default. */
  quote?: Entry | undefined;
  /** An element of type `code`; `'pre'` by default. */
  'code-block'?: Entry | undefined;
  /** `'img'` by default, with `src`, `alt`, `width` and `height` of the node's `image`. */
  image?: Entry | undefined;
  /** The mark `bold`; `'strong'` by default. */
  bold?: Entry | undefined;
  /** The mark `italic`; `'em'` by default. */
  italic?: Entry | undefined;
  /** The mark `underline`; `'u'` by default. */
  underline?: Entry | undefined;
  /** The mark `strikethrough`; `'s'` by default. */
  strikethrough?: Entry | undefined;
  /** The mark `code`; `'code'` by default. */
  code?: Entry | undefined;
};

/** What an element renders as: its name in the component map, and the props read off its fields. */
export type Part = { name: string; props?: Record<string, unknown> };

/**
 * How an element type is read: the name it renders under, or a function of
 * the node that gives the name, or a `Part` with the props picked off the
 * node's fields, or `null` to render its children alone. It must be pure.
 */
export type Mapping = string | ((node: Node) => Part | string | null);

/** Mappings by the `type` of an element; `null` renders the children of that type alone. */
export type Elements = { [type: string]: Mapping | null | undefined };

/**
 * The name in the component map by the field of a leaf that, when `true`,
 * marks its text; `null` drops a mark. Several marks of one leaf nest in the
 * order of the map, the first outermost.
 */
export type Marks = { [field: string]: string | null | undefined };

export type Report = {
  code: 'node-unmapped' | 'attribute-dropped' | 'url-blocked' | 'nesting-invalid' | 'text-raw' | 'document-missing';
  key: string;
  /** The locale the document was read in, or the one asked for when there is none. */
  locale: string;
  /** The element's `type`, or the name it or a mark renders under. */
  node?: string;
  /** The prop dropped, for `attribute-dropped` and `url-blocked`. */
  attribute?: string;
  message: string;
};

export type Options = {
  /** Where the reports go; `null` discards them. */
  onReport: ((report: Report) => void) | null;
  /** The app's layer of the component map, over the defaults. */
  components?: Components;
  /** The app's element types, over the defaults. */
  elements?: Elements;
  /** The app's marks, over and after the defaults. */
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
export interface WithSlate extends Extension.Operator {
  readonly output: this['input'] extends AnyI18n ? WithT<this['input']> : this['input'];
}
