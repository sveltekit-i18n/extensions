import type { Entry } from './shared/types.js';
import { field, isNode } from './structured/shapes.js';
import type { Node } from './structured/types.js';
import type { Marks, Nodes } from './types.js';

/** A field of a node's own `data`. */
export const datum = (node: Node, name: string): unknown => {
  const data = field(node, 'data');

  return isNode(data) ? field(data, name) : undefined;
};

/**
 * A cell's span, a whole number above one; any other is left out, as
 * Contentful's own renderer leaves out one that is no positive whole number,
 * and 1 is what a cell spans without it.
 */
const spanOf = (value: unknown) => (Number.isInteger(value) && (value as number) > 1 ? value : undefined);

/**
 * The node types the defaults render; any other type, the references to an
 * entry, an asset or a resource included, is the app's own.
 */
export const NODES = [
  'paragraph', 'heading-1', 'heading-2', 'heading-3', 'heading-4', 'heading-5', 'heading-6', 'ordered-list',
  'unordered-list', 'list-item', 'blockquote', 'hr', 'table', 'table-row', 'table-cell', 'table-header-cell',
  'hyperlink',
];

/** The marks the defaults read; any other is the app's own. */
export const MARKS = ['bold', 'italic', 'underline', 'code', 'superscript', 'subscript', 'strikethrough'];

/** The node type the rows of a table render inside, which no document states. */
export const TABLE_BODY = 'table-body';

const cell = (name: string) => (node: Node) => ({ name, props: { colspan: spanOf(datum(node, 'colspan')), rowspan: spanOf(datum(node, 'rowspan')) } });

/** The node types whose props depend on their `data`; any other renders under its own name. */
export const DEFAULT_NODES: Nodes = {
  'hyperlink': (node) => ({ name: 'hyperlink', props: { href: datum(node, 'uri') } }),
  'table-cell': cell('table-cell'),
  'table-header-cell': cell('table-header-cell'),
};

/** No mark of the defaults reads a field: each renders under its own name. */
export const DEFAULT_MARKS: Marks = {};

/** What the names of the default vocabulary render as. */
export const DEFAULT_COMPONENTS: Record<string, Entry> = {
  'paragraph': 'p',
  'heading-1': 'h1',
  'heading-2': 'h2',
  'heading-3': 'h3',
  'heading-4': 'h4',
  'heading-5': 'h5',
  'heading-6': 'h6',
  'ordered-list': 'ol',
  'unordered-list': 'ul',
  'list-item': 'li',
  'blockquote': 'blockquote',
  'hr': 'hr',
  'table': 'table',
  [TABLE_BODY]: 'tbody',
  'table-row': 'tr',
  'table-cell': 'td',
  'table-header-cell': 'th',
  'hyperlink': 'a',
  'bold': 'strong',
  'italic': 'em',
  'underline': 'u',
  'code': 'code',
  'superscript': 'sup',
  'subscript': 'sub',
  'strikethrough': 's',
};
