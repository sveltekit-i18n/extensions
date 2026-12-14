import type { Entry } from './shared/types.js';
import { field, isNode } from './structured/shapes.js';
import type { Node } from './structured/types.js';
import type { Marks, Nodes } from './types.js';

const LEVELS = [1, 2, 3, 4, 5, 6];

/** An attribute of a node or a mark: an own field of its own `attrs`. */
export const attr = (node: Node, name: string): unknown => {
  const attrs = field(node, 'attrs');

  return isNode(attrs) ? field(attrs, name) : undefined;
};

/** A count a document states, left out where it is the one an element has without it. */
const unlessOne = (value: unknown) => (value === 1 ? undefined : value);

/**
 * The node types the defaults read, Tiptap's and the `snake_case` spellings
 * Storyblok stores; any other type is the app's own.
 */
export const NODES = [
  'paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList', 'listItem', 'codeBlock', 'horizontalRule',
  'hardBreak', 'image', 'table', 'tableRow', 'tableCell', 'tableHeader',
  'bullet_list', 'ordered_list', 'list_item', 'code_block', 'horizontal_rule', 'hard_break',
];

/** The marks the defaults read; any other is the app's own. */
export const MARKS = ['bold', 'italic', 'underline', 'strike', 'code', 'link', 'subscript', 'superscript'];

/** The node type the rows of a table render inside, which no document states. */
export const TABLE_BODY = 'tableBody';

const cell = (name: string) => (node: Node) => ({ name, props: { colspan: unlessOne(attr(node, 'colspan')), rowspan: unlessOne(attr(node, 'rowspan')) } });

/** The node types whose name or props depend on their attributes, or that Storyblok spells apart. */
export const DEFAULT_NODES: Nodes = {
  heading: (node) => (LEVELS.includes(attr(node, 'level') as number) ? `heading${attr(node, 'level') as number}` : 'heading'),
  orderedList: (node) => ({ name: 'orderedList', props: { start: unlessOne(attr(node, 'start')) } }),
  ordered_list: (node) => ({ name: 'orderedList', props: { start: unlessOne(attr(node, 'order')) } }),
  bullet_list: 'bulletList',
  list_item: 'listItem',
  code_block: 'codeBlock',
  horizontal_rule: 'horizontalRule',
  hard_break: 'hardBreak',
  image: (node) => ({ name: 'image', props: { src: attr(node, 'src'), alt: attr(node, 'alt') ?? '', title: attr(node, 'title') } }),
  tableCell: cell('tableCell'),
  tableHeader: cell('tableHeader'),
};

/**
 * A link's `href`, as Storyblok's own renderer reads it: an email address is
 * stored without its `mailto:`, and a story link's `anchor` apart from it.
 */
const hrefOf = (node: Node) => {
  const href = attr(node, 'href');
  const anchor = attr(node, 'anchor');
  const linktype = attr(node, 'linktype');

  if (linktype === 'story' && typeof anchor === 'string' && anchor !== '') return `${typeof href === 'string' ? href : ''}#${anchor}`;

  return linktype === 'email' && typeof href === 'string' ? `mailto:${href.replace(/^mailto:/, '')}` : href;
};

/** The marks whose props depend on their attributes; any other renders under its own name. */
export const DEFAULT_MARKS: Marks = {
  link: (node) => ({ name: 'link', props: { href: hrefOf(node), target: attr(node, 'target'), rel: attr(node, 'rel') } }),
};

/** What the names of the default vocabulary render as. */
export const DEFAULT_COMPONENTS: Record<string, Entry> = {
  paragraph: 'p',
  heading1: 'h1',
  heading2: 'h2',
  heading3: 'h3',
  heading4: 'h4',
  heading5: 'h5',
  heading6: 'h6',
  blockquote: 'blockquote',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  codeBlock: 'pre',
  horizontalRule: 'hr',
  hardBreak: 'br',
  image: 'img',
  table: 'table',
  [TABLE_BODY]: 'tbody',
  tableRow: 'tr',
  tableCell: 'td',
  tableHeader: 'th',
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
  link: 'a',
  subscript: 'sub',
  superscript: 'sup',
};
