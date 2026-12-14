import type { Entry } from './shared/types.js';
import { field } from './structured/shapes.js';
import type { Marks } from './types.js';

/** The styles of a text block that render by default; any other is the app's own. */
export const STYLES = ['normal', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'];

/** The kinds of list that render by default. */
export const LISTS = ['bullet', 'number'];

/** The decorators that render by default. */
export const DECORATORS = ['strong', 'em', 'code', 'underline', 'strike-through'];

/** The annotation that renders by default. */
export const LINK = 'link';

/** The name every item of a list renders under. */
export const LIST_ITEM = 'list-item';

/** The marks whose props depend on their fields; any other renders under its own name. */
export const DEFAULT_MARKS: Marks = {
  [LINK]: (node) => ({ name: LINK, props: { href: field(node, 'href') } }),
};

/** What the names of the default vocabulary render as. */
export const DEFAULT_COMPONENTS: Record<string, Entry> = {
  'normal': 'p',
  'h1': 'h1',
  'h2': 'h2',
  'h3': 'h3',
  'h4': 'h4',
  'h5': 'h5',
  'h6': 'h6',
  'blockquote': 'blockquote',
  'bullet': 'ul',
  'number': 'ol',
  [LIST_ITEM]: 'li',
  'strong': 'strong',
  'em': 'em',
  'code': 'code',
  'underline': 'u',
  'strike-through': 's',
  [LINK]: 'a',
};
