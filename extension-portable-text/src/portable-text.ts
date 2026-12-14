import { childrenOf, field, isNode, isSpan, marksOf, placesOf, portableLeaves, styleOf } from './structured/shapes.js';
import type { Mark, Node, Piece, Structure } from './structured/types.js';
import { DECORATORS, DEFAULT_COMPONENTS, DEFAULT_MARKS, LINK, LIST_ITEM, LISTS, STYLES } from './vocabulary.js';

type Element = Extract<Piece, { children: Piece[] }>;

const NONE: Node = Object.freeze({});

// Svelte hands a component its content as `children`, so a field of that name is no prop.
const NO_PROPS = ['_type', '_key', 'children'];

/** The fields of a custom type as its props: all but the ones that place it in the document, and `children`. */
const fieldsOf = (node: Node) => Object.fromEntries(Object.entries(node).filter(([name]) => !NO_PROPS.includes(name)));

const ranked = (name: string) => DECORATORS.indexOf(name);

/**
 * The marks of a span in the order `@portabletext/toolkit` nests those that
 * run equally far: annotations and the app's own decorators outermost, by
 * name, then the decorators in the order of the vocabulary. Names compare by
 * code unit, so the server and the browser agree.
 */
const orderedMarksOf = (span: Node) => marksOf(span).sort((a, b) => ranked(a) - ranked(b) || (a < b ? -1 : Number(a > b)));

const custom = (node: Node): Element => ({ type: field(node, '_type') as string, node, children: [], custom: true, props: fieldsOf(node) });

/** The spans of a text block as leaves, and its inline objects as elements without children. */
const contentOf = (block: Node, path: string): Piece[] => {
  const defs = new Map<string, Node>();
  const marks = new Map<string, Mark>();
  const stated = field(block, 'markDefs');

  for (const def of Array.isArray(stated) ? stated as unknown[] : []) {
    const key = isNode(def) ? field(def, '_key') : undefined;

    if (typeof key === 'string' && !defs.has(key)) defs.set(key, def as Node);
  }

  const markOf = (name: string): Mark => {
    const def = defs.get(name);

    if (def === undefined) return { type: name, node: NONE, custom: !DECORATORS.includes(name) };

    const type = field(def, '_type');

    return typeof type === 'string' && type === LINK
      ? { type, node: def }
      : { type: typeof type === 'string' ? type : name, node: def, custom: true, props: fieldsOf(def) };
  };

  return (childrenOf(block) as Node[]).map((child, index) => {
    if (!isSpan(child)) return custom(child);

    return {
      path: `${path}.children.${index}.text`,
      text: field(child, 'text') as string,
      marks: orderedMarksOf(child).map((name) => {
        const mark = marks.get(name) ?? markOf(name);

        marks.set(name, mark);

        return mark;
      }),
    };
  });
};

const read = (tree: unknown): Piece[] => {
  const blocks = tree as Node[];
  const places = placesOf(blocks);
  const root: Piece[] = [];
  // The open lists, the outermost first, and the last item of each.
  const lists: Element[] = [];
  const items: Element[] = [];

  blocks.forEach((block, index) => {
    const { text, lists: depth, starts, kind } = places[index];

    if (!text) {
      lists.length = 0;
      root.push(custom(block));

      return;
    }

    const style = styleOf(block);
    const content = contentOf(block, `${index}`);
    const styled: Element = { type: style, node: block, children: content, custom: !STYLES.includes(style) };

    if (depth === 0) {
      lists.length = 0;
      root.push(styled);

      return;
    }

    if (starts) {
      const list: Element = LISTS.includes(kind) ? { type: kind, node: block, children: [] } : { type: kind, node: block, children: [], custom: true, instead: LISTS[0] };

      (depth > 1 ? items[depth - 2].children : root).push(list);
      lists[depth - 1] = list;
    }

    const item: Element = { type: LIST_ITEM, node: block, children: style === 'normal' ? content : [styled] };

    lists.length = depth;
    lists[depth - 1].children.push(item);
    items[depth - 1] = item;
  });

  return root;
};

/**
 * A Portable Text document: a list of blocks, of which a text block holds
 * spans, names its element by `style`, is an item of a list by `listItem`
 * and `level`, and holds in `markDefs` the annotations its spans name by
 * `_key`; anything of another `_type` is the app's own.
 */
export const portableText: Structure = {
  name: 'portableText',
  leavesOf: portableLeaves,
  read,
  elements: {},
  marks: DEFAULT_MARKS,
  components: DEFAULT_COMPONENTS,
  merges: true,
};
