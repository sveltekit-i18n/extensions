import type { Node } from './types.js';

// The element levels of a document, far below the 512 at which a browser stops
// nesting. A render recurses per level, and an app's component adds levels of
// its own, which no bound here can count.
export const MAX_DEPTH = 32;

export const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A node's own field: a document is consumer data, so `constructor` is no field of it. */
export const field = (node: Node, name: string): unknown => (Object.hasOwn(node, name) ? node[name] : undefined);

/** The children of an element, or `undefined` for a leaf and anything else. */
export const childrenOf = (node: Node): readonly unknown[] | undefined => {
  const children = field(node, 'children');

  return Array.isArray(children) ? children : undefined;
};

/**
 * The paths of the text leaves of a document nested by `children`, relative
 * to it and joined by dots, or `null` for a value that is none: a document is
 * a list of at least one element, an element an object with a list of
 * `children`, each an element or a leaf, and a leaf an object with a string
 * `text`, at most 32 elements deep, each object met once, so a shared or
 * cyclic one is no document and the work is bounded by the objects. Walked by
 * a stack of its own, since a catalogue is consumer data.
 */
export const nestedLeaves = (value: unknown): string[] | null => {
  if (!Array.isArray(value) || value.length === 0) return null;

  const leaves: string[] = [];
  const met = new Set<Node>();
  const stack: [unknown, string, number][] = [];

  for (let index = value.length - 1; index >= 0; index -= 1) stack.push([value[index], `${index}`, 1]);

  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [node, path, depth] = entry;

    if (!isNode(node) || met.has(node)) return null;

    met.add(node);

    const children = childrenOf(node);

    if (children === undefined) {
      // The root holds elements only.
      if (depth === 1 || typeof field(node, 'text') !== 'string') return null;

      leaves.push(`${path}.text`);
    } else {
      if (depth > MAX_DEPTH) return null;

      for (let index = children.length - 1; index >= 0; index -= 1) stack.push([children[index], `${path}.children.${index}`, depth + 1]);
    }
  }

  return leaves;
};

const isTextBlock = (node: Node) => field(node, '_type') === 'block';

export const isSpan = (node: Node) => field(node, '_type') === 'span';

/**
 * Whether a value has the shape of a Portable Text document: a list of
 * objects that each carry a string `_type`, at least one of them a text
 * block, whose `_type` is `block` and which holds a list of `children`. The
 * `children` of a text block are such objects too, a `span` among them with a
 * string `text`, and each member and each child of a text block is met once.
 * What a member of another `_type` holds is its own, a `children` field
 * included. A document of text blocks alone is nested by `children` as well,
 * so the format that reads that shape leaves this one out.
 */
export const isPortableText = (value: unknown): boolean => {
  if (!Array.isArray(value) || value.length === 0) return false;

  const met = new Set<Node>();
  let blocks = 0;

  for (const member of value as unknown[]) {
    if (!isNode(member) || met.has(member) || typeof field(member, '_type') !== 'string') return false;

    met.add(member);

    if (!isTextBlock(member)) continue;

    const children = childrenOf(member);

    if (children === undefined) return false;

    blocks += 1;

    for (const child of children) {
      if (!isNode(child) || met.has(child)) return false;

      met.add(child);

      const type = field(child, '_type');

      if (typeof type !== 'string' || (type === 'span' && typeof field(child, 'text') !== 'string')) return false;
    }
  }

  return blocks > 0;
};

export const styleOf = (block: Node) => {
  const style = field(block, 'style');

  return typeof style === 'string' ? style : 'normal';
};

/** The names of a span's marks, each once: a mark named twice is one mark. */
export const marksOf = (span: Node) => {
  const marks = field(span, 'marks');

  return Array.isArray(marks) ? [...new Set(marks.filter((mark): mark is string => typeof mark === 'string'))] : [];
};

/**
 * Where each member of a Portable Text document stands among the lists: how
 * many it is inside, none for one that is no item, and whether it starts the
 * innermost. Consecutive items of one `listItem` and `level` share a list. A
 * deeper item nests inside the item before it, by one list however far its
 * `level` goes, so the depth follows the count of the items, never a number
 * the document states.
 */
export const placesOf = (blocks: readonly Node[]) => {
  const open: { kind: string; level: number }[] = [];

  return blocks.map((block) => {
    const kind = isTextBlock(block) ? field(block, 'listItem') : undefined;

    if (typeof kind !== 'string') {
      open.length = 0;

      return { text: isTextBlock(block), lists: 0, starts: false, kind: '' };
    }

    const stated = field(block, 'level');
    const level = typeof stated === 'number' && stated >= 1 ? stated : 1;

    while (open.length > 0 && open[open.length - 1].level > level) open.pop();

    const top = open.at(-1);
    const starts = top === undefined || top.level !== level || top.kind !== kind;

    if (starts) {
      if (top?.level === level) open.pop();

      open.push({ kind, level });
    }

    return { text: true, lists: open.length, starts, kind };
  });
};

/**
 * The paths of the spans of a Portable Text document, relative to it and
 * joined by dots, or `null` for a value that has no such shape or renders
 * more than 32 elements deep: a list and its item, the element of a style and
 * each mark of a span are a level each.
 */
export const portableLeaves = (value: unknown): string[] | null => {
  if (!isPortableText(value)) return null;

  const blocks = value as Node[];
  const places = placesOf(blocks);
  const leaves: string[] = [];

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const { text, lists } = places[index];

    if (!text) continue;

    const depth = lists === 0 ? 1 : 2 * lists + (styleOf(block) === 'normal' ? 0 : 1);
    const children = childrenOf(block) as Node[];

    if (depth > MAX_DEPTH) return null;

    for (let child = 0; child < children.length; child += 1) {
      const span = children[child];

      if (depth + (isSpan(span) ? marksOf(span).length : 1) > MAX_DEPTH) return null;
      if (isSpan(span)) leaves.push(`${index}.children.${child}.text`);
    }
  }

  return leaves;
};

/** The `content` of a ProseMirror node: a list, `undefined` for a node without one, or `null` for anything else. */
export const contentOf = (node: Node): readonly unknown[] | null | undefined => {
  const content = field(node, 'content');

  if (content === undefined) return undefined;

  return Array.isArray(content) ? content : null;
};

/**
 * Whether the nodes under `root` are nested by their own `content`, each an
 * object with a string `type` field and a list of `content` or none, down to
 * the nodes of the type `text`, which hold a string `text` field. Each object
 * is met once, and the walk has a stack of its own, since a catalogue is
 * consumer data.
 */
const isNested = (root: Node, type: string, text: string): boolean => {
  const met = new Set<Node>([root]);
  const stack: (readonly unknown[] | null | undefined)[] = [contentOf(root)];

  while (stack.length > 0) {
    const content = stack.pop();

    if (content === null) return false;

    for (const node of content ?? []) {
      if (!isNode(node) || met.has(node)) return false;

      met.add(node);

      const named = field(node, type);

      if (typeof named !== 'string' || (named === 'text' && typeof field(node, text) !== 'string')) return false;

      stack.push(contentOf(node));
    }
  }

  return true;
};

/**
 * Whether a value has the shape of a ProseMirror document, as Tiptap and
 * Storyblok store it: an object of the `type` `doc` whose `content`, when it
 * has one, is a list of nodes, each an object with a string `type` and a list
 * of `content` or none, down to the nodes of the `type` `text`, which hold a
 * string `text`.
 */
export const isProseMirror = (value: unknown): boolean => isNode(value) && field(value, 'type') === 'doc' && isNested(value, 'type', 'text');

/**
 * Whether a value has the shape of a Contentful rich text document: an object
 * of the `nodeType` `document` whose `content`, when it has one, is a list of
 * nodes, each an object with a string `nodeType` and a list of `content` or
 * none, down to the nodes of the `nodeType` `text`, which hold a string
 * `value`. A value of ProseMirror's shape is none, so no value is a document
 * of both.
 */
export const isContentful = (value: unknown): boolean => isNode(value) && field(value, 'nodeType') === 'document'
  && !isProseMirror(value) && isNested(value, 'nodeType', 'value');

export const isText = (node: Node) => field(node, 'type') === 'text';

/**
 * The marks of a ProseMirror text node: the members of its `marks` that have
 * a string `type`, each as often as the node names it. Which of them are one
 * mark is for the render to say, by its mappings, so the depth counts them
 * all, which is never fewer than render. It reads no `attrs`.
 */
export const proseMirrorMarks = (node: Node): Node[] => {
  const marks = field(node, 'marks');

  return (Array.isArray(marks) ? marks as unknown[] : []).filter((mark): mark is Node => isNode(mark) && typeof field(mark, 'type') === 'string');
};

/**
 * The paths of the text under `root`, a document `isNested` took, relative to
 * it and joined by dots, or `null` for one that renders more than 32 elements
 * deep: each node, the body the rows of a table render inside and each mark
 * of a text, as `count` gives them, are a level each.
 */
const nestedTexts = (root: Node, type: string, text: string, count: (node: Node) => number): string[] | null => {
  const leaves: string[] = [];
  const stack: [Node, string, number][] = [];
  const push = (node: Node, path: string, depth: number) => {
    const content = (contentOf(node) ?? []) as Node[];

    for (let index = content.length - 1; index >= 0; index -= 1) stack.push([content[index], `${path}content.${index}`, depth]);
  };

  push(root, '', 1);

  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [node, path, depth] = entry;
    const named = field(node, type);

    if (named === 'text') {
      if (depth - 1 + count(node) > MAX_DEPTH) return null;

      leaves.push(`${path}.${text}`);
    } else {
      if (depth > MAX_DEPTH) return null;

      push(node, `${path}.`, named === 'table' ? depth + 2 : depth + 1);
    }
  }

  return leaves;
};

/**
 * The paths of the text of a ProseMirror document, relative to it and joined
 * by dots, or `null` for a value that has no such shape or renders more than
 * 32 elements deep.
 */
export const proseMirrorLeaves = (value: unknown): string[] | null => (isProseMirror(value) ? nestedTexts(value as Node, 'type', 'text', (node) => proseMirrorMarks(node).length) : null);

/** The marks of a Contentful text node that have a string `type`, the first of each type: a mark named twice is one mark. */
export const contentfulMarks = (node: Node): Node[] => {
  const marks = field(node, 'marks');
  const types = new Map<string, Node>();

  for (const mark of Array.isArray(marks) ? marks as unknown[] : []) {
    const type = isNode(mark) ? field(mark, 'type') : undefined;

    if (typeof type === 'string' && !types.has(type)) types.set(type, mark as Node);
  }

  return [...types.values()];
};

/**
 * The paths of the text of a Contentful rich text document, relative to it
 * and joined by dots, or `null` for a value that has no such shape or renders
 * more than 32 elements deep.
 */
export const contentfulLeaves = (value: unknown): string[] | null => (isContentful(value)
  ? nestedTexts(value as Node, 'nodeType', 'value', (node) => contentfulMarks(node).length)
  : null);

/**
 * Whether a value is a document a structured format renders: one of Portable
 * Text's, ProseMirror's or Contentful's shape by that format's bounds, any
 * other by those of a document nested by `children`. A value of any of these
 * shapes beyond its bounds is a document of no format.
 */
export const isStructured = (value: unknown) => {
  if (isPortableText(value)) return portableLeaves(value) !== null;
  if (isProseMirror(value)) return proseMirrorLeaves(value) !== null;
  if (isContentful(value)) return contentfulLeaves(value) !== null;

  return nestedLeaves(value) !== null;
};
