import { contentfulLeaves, contentfulMarks, contentOf, field, isNode } from './structured/shapes.js';
import type { Mark, Node, Piece, Structure } from './structured/types.js';
import { DEFAULT_COMPONENTS, DEFAULT_MARKS, DEFAULT_NODES, MARKS, NODES, TABLE_BODY } from './vocabulary.js';

type Element = Extract<Piece, { children: Piece[] }>;

/** The value, the type and the content of a node `isContentful` took. */
const valueOf = (node: Node) => field(node, 'value') as string;
const typeOf = (node: Node) => field(node, 'nodeType') as string;
const childrenOf = (node: Node) => (contentOf(node) ?? []) as Node[];

/**
 * What a node of the app's own hands its component: its `data`, where the
 * link of a reference is, unless it is empty, as Contentful states it on
 * every node.
 */
const dataOf = (node: Node) => {
  const data = field(node, 'data');

  return isNode(data) && Object.keys(data).length > 0 ? { data } : {};
};

/** A mark `contentfulMarks` gave, one of the app's own unless the defaults name its `type`. */
const markOf = (mark: Node): Mark => {
  const type = field(mark, 'type') as string;

  return MARKS.includes(type) ? { type, node: mark } : { type, node: mark, custom: true, props: {} };
};

/** The nodes of one `content` as pieces, a text node with a mark per `type` it names. */
const list = (nodes: readonly Node[], prefix: string): Piece[] => nodes.map((node, index) => {
  const path = `${prefix}content.${index}`;
  const type = typeOf(node);

  if (type === 'text') return { path: `${path}.value`, text: valueOf(node), marks: contentfulMarks(node).map(markOf) };

  const children = list(childrenOf(node), `${path}.`);

  if (!NODES.includes(type)) return { type, node, children, custom: true, props: dataOf(node) };

  // A browser parses the rows of a table into a body of its own, which the
  // markup then has to hold for hydration to take it over.
  return { type, node, children: type === 'table' ? [{ type: TABLE_BODY, node, children } satisfies Element] : children };
});

/**
 * A Contentful rich text document: a `document` whose `content` nests nodes
 * by their own `content`, down to text nodes that hold a string `value` and a
 * list of `marks`, each with a `type`. A node type without a default, such as
 * a reference to an entry or an asset, or a mark outside the defaults, is the
 * app's own.
 */
export const contentful: Structure = {
  name: 'contentful',
  leavesOf: contentfulLeaves,
  read: (tree) => list(childrenOf(tree as Node), ''),
  elements: DEFAULT_NODES,
  marks: DEFAULT_MARKS,
  components: DEFAULT_COMPONENTS,
  merges: true,
};
