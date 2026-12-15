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

/** The items whose start ends an open item of the kinds listed, past the elements of `ITEM_SEARCH_PASSES` alone. */
export const ENDS_ITEM: Record<string, string[]> = {
  li: ['li'],
  dd: ['dd', 'dt'],
  dt: ['dd', 'dt'],
};

/**
 * The flow elements an item's start looks past for an open item to end. The
 * parser looks past every element outside its special category and past
 * `address`, `div` and `p`; an item inside any of those that is not a flow
 * element is refused as a block in inline content before this is read.
 */
export const ITEM_SEARCH_PASSES = ['dialog', 'div'];
