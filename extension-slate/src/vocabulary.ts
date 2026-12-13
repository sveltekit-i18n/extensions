import { field } from './document.js';
import type { Node } from './document.js';
import type { Entry } from './shared/types.js';
import type { Elements, Marks } from './types.js';

const LEVELS = [1, 2, 3, 4, 5, 6];

const isObject = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The element types of Strapi's blocks whose name or props depend on their
 * fields; any other type renders under its own name.
 */
export const DEFAULT_ELEMENTS: Elements = {
  heading: (node) => (LEVELS.includes(field(node, 'level') as number) ? `heading${field(node, 'level') as number}` : 'heading'),
  list: (node) => (field(node, 'format') === 'ordered' ? 'list-ordered' : 'list-unordered'),
  link: (node) => ({ name: 'link', props: { href: field(node, 'url') } }),
  code: 'code-block',
  image: (node) => {
    const image = field(node, 'image');
    const of = (name: string) => (isObject(image) ? field(image, name) : undefined);

    return { name: 'image', props: { src: of('url'), alt: of('alternativeText') ?? '', width: of('width'), height: of('height') } };
  },
};

/** The marks of Strapi's blocks, the first outermost. */
export const DEFAULT_MARKS: Marks = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strikethrough: 'strikethrough',
  code: 'code',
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
  'list-ordered': 'ol',
  'list-unordered': 'ul',
  'list-item': 'li',
  link: 'a',
  quote: 'blockquote',
  'code-block': 'pre',
  image: 'img',
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strikethrough: 's',
  code: 'code',
};

const GLOBAL_ATTRIBUTES = ['title', 'lang', 'dir'];

/**
 * The attributes a document may set, per native element it renders as.
 * Anything else a mapping reads off a node — an event handler, `class`,
 * `style`, `id` — reaches a component only: the app sets those on an element
 * through an entry's `props`.
 */
const ELEMENT_ATTRIBUTES: Record<string, string[]> = {
  a: ['href', 'hreflang', 'target', 'rel'],
  img: ['src', 'alt', 'width', 'height'],
  ol: ['start', 'reversed', 'type'],
  li: ['value'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan', 'scope'],
};

export const isAllowedAttribute = (element: string, attribute: string) => GLOBAL_ATTRIBUTES.includes(attribute)
  || (Object.hasOwn(ELEMENT_ATTRIBUTES, element) && ELEMENT_ATTRIBUTES[element].includes(attribute));

/** The props checked as a URL, on an element and on a component alike. */
export const URL_PROPS = ['href', 'src'];

/** The schemes a URL a document carries may have. */
export const URL_SCHEMES = ['http', 'https', 'mailto', 'tel'];

/** The elements a `<p>` or an inline element cannot hold. */
export const BLOCK_ELEMENTS = [
  'address', 'article', 'aside', 'blockquote', 'caption', 'dd', 'details', 'dialog', 'div', 'dl', 'dt', 'fieldset',
  'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'li', 'main',
  'menu', 'nav', 'ol', 'p', 'pre', 'search', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead',
  'tr', 'ul',
];

/** The elements that hold a block; any other one is read as inline content alone. */
export const FLOW_ELEMENTS = [
  'article', 'aside', 'blockquote', 'caption', 'dd', 'details', 'dialog', 'div', 'dl', 'fieldset', 'figcaption',
  'figure', 'footer', 'form', 'header', 'li', 'main', 'menu', 'nav', 'ol', 'search', 'section', 'table', 'tbody', 'td',
  'tfoot', 'th', 'thead', 'tr', 'ul',
];

/** The elements a browser never parses inside one of their own kind. */
export const NOT_NESTED = ['a', 'button', 'form'];

/** The elements whose start ends an open parent of the kinds listed. */
export const ENDS_PARENT: Record<string, string[]> = {
  li: ['li'],
  dd: ['dd', 'dt'],
  dt: ['dd', 'dt'],
};
