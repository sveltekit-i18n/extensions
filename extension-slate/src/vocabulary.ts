import type { Entry } from './shared/types.js';
import { field, isNode } from './structured/shapes.js';
import type { Elements, Marks } from './types.js';

const LEVELS = [1, 2, 3, 4, 5, 6];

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
    const of = (name: string) => (isNode(image) ? field(image, name) : undefined);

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
