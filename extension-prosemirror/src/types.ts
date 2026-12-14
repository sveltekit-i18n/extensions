import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Entry, Match, Prior, Props as PropsOf, WithT as WithTOf } from './shared/types.js';
import type { Mapping, Report } from './structured/types.js';

export type { Entry, Match } from './shared/types.js';
export type { DocumentsOptions, Mapping, Node, Part, Report } from './structured/types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * Entries by the name a node or a mark of a document renders under: a native
 * element by name, a component, either of them with props of the app's own,
 * or `null`, which unmaps a name a lower layer maps. A node type or a mark
 * renders under its own name unless `nodes` or `marks` say otherwise, so an
 * entry under a type of the app's own is all that type needs.
 */
export type Components = {
  [name: string]: Entry | undefined;
  /** `'p'` by default. */
  paragraph?: Entry | undefined;
  /** A `heading` of the `level` 1 to 6; `'h1'` to `'h6'` by default. */
  heading1?: Entry | undefined;
  heading2?: Entry | undefined;
  heading3?: Entry | undefined;
  heading4?: Entry | undefined;
  heading5?: Entry | undefined;
  heading6?: Entry | undefined;
  /** `'blockquote'` by default. */
  blockquote?: Entry | undefined;
  /** `bulletList` and `bullet_list`; `'ul'` by default. */
  bulletList?: Entry | undefined;
  /** `orderedList` and `ordered_list`; `'ol'` by default, with its `start`. */
  orderedList?: Entry | undefined;
  /** `listItem` and `list_item`; `'li'` by default. */
  listItem?: Entry | undefined;
  /** `codeBlock` and `code_block`; `'pre'` by default. */
  codeBlock?: Entry | undefined;
  /** `horizontalRule` and `horizontal_rule`; `'hr'` by default. */
  horizontalRule?: Entry | undefined;
  /** `hardBreak` and `hard_break`; `'br'` by default. */
  hardBreak?: Entry | undefined;
  /** `'img'` by default, with its `src`, `alt` and `title`. */
  image?: Entry | undefined;
  /** `'table'` by default. */
  table?: Entry | undefined;
  /** The body the rows of a table render inside, which no document states; `'tbody'` by default. */
  tableBody?: Entry | undefined;
  /** `'tr'` by default. */
  tableRow?: Entry | undefined;
  /** `'td'` by default, with its `colspan` and `rowspan`. */
  tableCell?: Entry | undefined;
  /** `'th'` by default, with its `colspan` and `rowspan`. */
  tableHeader?: Entry | undefined;
  /** The mark `bold`; `'strong'` by default. */
  bold?: Entry | undefined;
  /** The mark `italic`; `'em'` by default. */
  italic?: Entry | undefined;
  /** The mark `underline`; `'u'` by default. */
  underline?: Entry | undefined;
  /** The mark `strike`; `'s'` by default. */
  strike?: Entry | undefined;
  /** The mark `code`; `'code'` by default. */
  code?: Entry | undefined;
  /** The mark `link`; `'a'` by default, with its `href`, `target` and `rel`. */
  link?: Entry | undefined;
  /** The mark `subscript`; `'sub'` by default. */
  subscript?: Entry | undefined;
  /** The mark `superscript`; `'sup'` by default. */
  superscript?: Entry | undefined;
};

/**
 * Mappings by the `type` of a node, which a mapping function receives with
 * its `attrs`. `null` renders the content of that type alone.
 */
export type Nodes = { [type: string]: Mapping | null | undefined };

/**
 * Mappings by the `type` of a mark of a text node, which a mapping function
 * receives with its `attrs`. `null` drops a mark. Two marks are one when
 * their mappings render them alike, under one name and with the same props,
 * so a function decides that by what it returns.
 */
export type Marks = { [mark: string]: Mapping | null | undefined };

export type Options = {
  /** Where the reports go; `null` discards them. */
  onReport: ((report: Report) => void) | null;
  /** The app's layer of the component map, over the defaults. */
  components?: Components;
  /** The app's mappings of node types, over the defaults. */
  nodes?: Nodes;
  /** The app's mappings of marks, over the defaults. */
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
export interface WithProseMirror extends Extension.Operator {
  readonly output: this['input'] extends AnyI18n ? WithT<this['input']> : this['input'];
}
