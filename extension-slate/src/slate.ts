import { childrenOf, field, isPortableText, nestedLeaves } from './structured/shapes.js';
import type { Node, Piece, Settings, Structure } from './structured/types.js';
import type { Marks } from './types.js';
import { DEFAULT_COMPONENTS, DEFAULT_ELEMENTS, DEFAULT_MARKS } from './vocabulary.js';

/** The marks of `layers` as entries, a later layer's over and after an earlier one's. */
const marksOf = (layers: readonly (Marks | undefined)[]) => Object.entries(Object.assign({}, ...layers) as Marks)
  .filter((entry): entry is [string, string] => typeof entry[1] === 'string');

const read = (tree: unknown, { marks }: Settings): Piece[] => {
  const fields = marksOf([DEFAULT_MARKS, marks as Marks | undefined]).map(([name]) => name);

  const list = (nodes: readonly unknown[], prefix: string): Piece[] => nodes.map((value, index) => {
    const node = value as Node;
    const path = `${prefix}${index}`;
    const children = childrenOf(node);

    if (children === undefined) {
      return { path: `${path}.text`, text: field(node, 'text') as string, marks: fields.filter((name) => field(node, name) === true).map((type) => ({ type, node })) };
    }

    const type = field(node, 'type');

    return { type: typeof type === 'string' ? type : undefined, node, children: list(children, `${path}.children.`) };
  });

  return list(tree as unknown[], '');
};

/**
 * A Slate document: a list of elements nested by `children`, down to leaves
 * that hold a string `text` and a boolean field per mark. A value Portable
 * Text reads is left to that format.
 */
export const slate: Structure = {
  name: 'slate',
  leavesOf: (value) => (isPortableText(value) ? null : nestedLeaves(value)),
  read,
  elements: DEFAULT_ELEMENTS,
  marks: DEFAULT_MARKS,
  components: DEFAULT_COMPONENTS,
  merges: false,
};
