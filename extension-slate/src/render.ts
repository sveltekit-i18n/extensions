import { childrenOf, field } from './document.js';
import type { Node } from './document.js';
import { isAllowedUrl, VOID_ELEMENTS, withoutBidi } from './shared/markup.js';
import type { Resolved } from './shared/resolve.js';
import type { Rendered } from './shared/types.js';
import type { Elements, Mapping, Marks, Part, Report } from './types.js';
import { BLOCK_ELEMENTS, DEFAULT_COMPONENTS, ENDS_PARENT, FLOW_ELEMENTS, isAllowedAttribute, NOT_NESTED, URL_PROPS, URL_SCHEMES } from './vocabulary.js';

type Dropped = Pick<Report, 'code' | 'node' | 'attribute'>;

export type Reading = {
  /** The layers of element mappings, lowest first. */
  elements: readonly (Elements | undefined)[];
  /** The marks in the order they nest, the first outermost. */
  marks: readonly (readonly [field: string, name: string])[];
  /** What a name renders as, or `undefined` for one the map leaves out. */
  lookup: (name: string) => Resolved | undefined;
  /** The text a leaf renders, by its path in the document. */
  text: (path: string, raw: string) => string;
  drop: (dropped: Dropped) => void;
};

/** The marks of `layers` as entries, a later layer's over and after an earlier one's. */
export const marksOf = (layers: readonly (Marks | undefined)[]) => Object.entries(Object.assign({}, ...layers) as Marks)
  .filter((entry): entry is [string, string] => typeof entry[1] === 'string');

const mappingOf = (layers: readonly (Elements | undefined)[], type: string): Mapping | null | undefined => {
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];

    if (layer !== undefined && Object.hasOwn(layer, type) && layer[type] !== undefined) return layer[type];
  }

  return undefined;
};

/** What an element renders as, or `null` for one that leaves its children in its place. */
const partOf = (node: Node, { elements, drop }: Reading): Required<Part> | null => {
  const type = field(node, 'type');

  if (typeof type !== 'string') {
    drop({ code: 'node-unmapped' });

    return null;
  }

  const mapping = mappingOf(elements, type);
  let mapped: unknown = mapping ?? (mapping === null ? null : type);

  if (typeof mapping === 'function') {
    try {
      mapped = mapping(node);
    } catch {
      mapped = undefined;
    }
  }

  if (mapped === null) return null;
  if (typeof mapped === 'string') return { name: mapped, props: {} };

  const { name, props } = (typeof mapped === 'object' ? mapped : {}) as Partial<Part>;

  if (typeof name === 'string') return { name, props: typeof props === 'object' && props !== null ? props : {} };

  drop({ code: 'node-unmapped', node: type });

  return null;
};

const isPrimitive = (value: unknown) => typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));

/** The props an element takes of those read off its node: a URL by its scheme, and on a native element by its allowlist. */
const propsOf = (render: Resolved['render'], { name: node, props }: Required<Part>, drop: Reading['drop']) => Object.fromEntries(Object.entries(props).flatMap(([name, value]): [string, unknown][] => {
  if (value === undefined || value === null) return [];

  const isUrl = URL_PROPS.includes(name);
  const read: unknown = isUrl && typeof value === 'string' ? withoutBidi(value) : value;

  if (isUrl && (typeof read !== 'string' || !isAllowedUrl(read, URL_SCHEMES))) {
    drop({ code: 'url-blocked', node, attribute: name });

    return [];
  }

  if (typeof render === 'string' && !(isAllowedAttribute(render, name) && isPrimitive(read))) {
    drop({ code: 'attribute-dropped', node, attribute: name });

    return [];
  }

  return [[name, read]];
}));

/**
 * A document as it renders: each element under the name its mapping gives,
 * as the map renders that name, each leaf as its text inside its marks. An
 * element that is not mapped leaves its children in its place.
 */
export const build = (tree: readonly unknown[], reading: Reading): Rendered[] => {
  const { marks, text, drop } = reading;

  // A tag is read once here, as the browser reads it, for every check after.
  const lookup = (name: string): Resolved | undefined => {
    const resolved = reading.lookup(name);

    return typeof resolved?.render === 'string' ? { ...resolved, render: resolved.render.toLowerCase() } : resolved;
  };

  const leaf = (node: Node, path: string): Rendered[] => {
    const raw = field(node, 'text');
    const content = typeof raw === 'string' && raw !== '' ? text(`${path}.text`, raw) : '';

    if (content === '') return [];

    return marks.reduceRight<Rendered[]>((children, [mark, name]) => {
      const resolved = field(node, mark) === true ? lookup(name) : undefined;

      return resolved === undefined ? children : [{ render: resolved.render, tag: name, props: resolved.props, children }];
    }, [content]);
  };

  const list = (nodes: readonly unknown[], prefix: string): Rendered[] => nodes.flatMap((node, index) => {
    if (typeof node !== 'object' || node === null) return [];

    const path = `${prefix}${index}`;
    const children = childrenOf(node as Node);

    if (children === undefined) return leaf(node as Node, path);

    const inner = () => list(children, `${path}.children.`);
    const part = partOf(node as Node, reading);
    const resolved = part === null ? undefined : lookup(part.name);

    if (part === null || resolved === undefined) return inner();

    const { render } = resolved;
    const isVoid = typeof render === 'string' && VOID_ELEMENTS.includes(render);

    return [{ render, tag: part.name, props: { ...propsOf(render, part, drop), ...resolved.props }, children: isVoid ? [] : inner() }];
  });

  return list(tree, '');
};

// A component is the app's own markup: it stands in the tree as the element
// its name renders as by default, and one of a name of the app's own as none.
const elementOf = ({ render, tag }: Exclude<Rendered, string>) => {
  if (typeof render === 'string') return render;

  const entry = Object.hasOwn(DEFAULT_COMPONENTS, tag) ? DEFAULT_COMPONENTS[tag] : undefined;

  return typeof entry === 'string' ? entry : undefined;
};

const isBlock = (node: Rendered) => {
  const element = typeof node === 'string' ? undefined : elementOf(node);

  return element !== undefined && BLOCK_ELEMENTS.includes(element);
};

/** The text of what renders, without its elements: a block on a line of its own. */
export const textOf = (nodes: Rendered[]): string => nodes
  .map((node, index) => `${index > 0 && (isBlock(node) || isBlock(nodes[index - 1])) ? '\n' : ''}${typeof node === 'string' ? node : textOf(node.children)}`)
  .join('');

/**
 * Whether the markup the server renders of `nodes` parses back into them, as
 * hydration needs, by a rule of the package's own: no block element inside a
 * `<p>` or an inline element, no link, button or form inside one of its own
 * kind, and no list item or description item directly inside one it would end.
 */
export const nests = (nodes: Rendered[], inline = false, within: readonly string[] = [], parent?: string): boolean => nodes.every((node) => {
  if (typeof node === 'string') return true;

  const element = elementOf(node);

  if (element === undefined) return nests(node.children, inline, within, parent);
  if (inline && BLOCK_ELEMENTS.includes(element)) return false;
  if (within.includes(element)) return false;
  if (parent !== undefined && Object.hasOwn(ENDS_PARENT, element) && ENDS_PARENT[element].includes(parent)) return false;

  return nests(node.children, inline || !FLOW_ELEMENTS.includes(element), NOT_NESTED.includes(element) ? [...within, element] : within, element);
});
