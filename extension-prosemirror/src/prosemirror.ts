import { contentOf, field, isNode, isText, proseMirrorLeaves, proseMirrorMarks } from './structured/shapes.js';
import type { Mark, Node, Piece, Structure } from './structured/types.js';
import { DEFAULT_COMPONENTS, DEFAULT_MARKS, DEFAULT_NODES, MARKS, NODES, TABLE_BODY } from './vocabulary.js';

type Element = Extract<Piece, { children: Piece[] }>;

/** The text, the type and the content of a node `isProseMirror` took. */
const textOf = (node: Node) => field(node, 'text') as string;
const typeOf = (node: Node) => field(node, 'type') as string;
const childrenOf = (node: Node) => (contentOf(node) ?? []) as Node[];

/**
 * The attributes of a node or a mark of the app's own, as its props, all but
 * `children`: Svelte hands a component its content under that name.
 */
const attrsOf = (node: Node) => {
  const attrs = field(node, 'attrs');

  return isNode(attrs) ? Object.fromEntries(Object.entries(attrs).filter(([name]) => name !== 'children')) : {};
};

const pieceOf = (mark: Node): Mark => {
  const type = typeOf(mark);

  return MARKS.includes(type) ? { type, node: mark } : { type, node: mark, custom: true, props: attrsOf(mark) };
};

/** The nodes of one `content` as pieces, a text node with each mark it names. */
const list = (nodes: readonly Node[], prefix: string): Piece[] => nodes.map((node, index) => {
  const path = `${prefix}content.${index}`;

  if (isText(node)) return { path: `${path}.text`, text: textOf(node), marks: proseMirrorMarks(node).map(pieceOf) };

  const type = typeOf(node);
  const children = list(childrenOf(node), `${path}.`);

  if (!NODES.includes(type)) return { type, node, children, custom: true, props: attrsOf(node) };

  // A browser parses the rows of a table into a body of its own, which the
  // markup then has to hold for hydration to take it over.
  return { type, node, children: type === 'table' ? [{ type: TABLE_BODY, node, children } satisfies Element] : children };
});

/**
 * A ProseMirror document, as Tiptap and Storyblok store it: a `doc` whose
 * `content` nests nodes by their own `content`, down to text nodes that hold
 * a string `text` and a list of `marks`, each with a `type` and its `attrs`.
 * A node type or a mark the defaults do not read is the app's own.
 */
export const prosemirror: Structure = {
  name: 'prosemirror',
  leavesOf: proseMirrorLeaves,
  read: (tree) => list(childrenOf(tree as Node), ''),
  elements: DEFAULT_NODES,
  marks: DEFAULT_MARKS,
  components: DEFAULT_COMPONENTS,
  merges: true,
};
