import { isAllowedUrl, VOID_ELEMENTS, withoutBidi } from '../shared/markup.js';
import type { Resolved } from '../shared/resolve.js';
import type { Entry, Rendered } from '../shared/types.js';
import type { Mapping, Mappings, Mark, Part, Piece, Report } from './types.js';
import { BLOCK_ELEMENTS, ENDS_ITEM, FLOW_ELEMENTS, isAllowedAttribute, ITEM_SEARCH_PASSES, NOT_NESTED, URL_PROPS, URL_SCHEMES } from './vocabulary.js';

type Dropped = Pick<Report, 'code' | 'node' | 'attribute'>;

type Element = Exclude<Rendered, string>;

type Leaf = Extract<Piece, { path: string }>;

/** A name of the defaults a name of the app's own renders as where nothing names it, and what that name renders as, by its mapping. */
export type Instead = { name: string; lookup: () => Resolved | undefined };

export type Reading = {
  /** The layers of element mappings and of mark mappings, the defaults first. */
  elements: readonly (Mappings | undefined)[];
  marks: readonly (Mappings | undefined)[];
  /** Whether leaves next to each other render inside one element of a mark they share, as `arrange` left it. */
  merges: boolean;
  /**
   * What a name renders as, in the app's layers alone for a `custom` one, or
   * `undefined` for one the map leaves out. Where nothing names it, what
   * `instead` renders as, by its mapping, stands in its place.
   */
  lookup: (name: string, custom: boolean, instead?: Instead) => Resolved | undefined;
  /** The text a leaf renders, by its path in the document. */
  text: (path: string, raw: string) => string;
  drop: (dropped: Dropped) => void;
};

const mappingOf = (layers: readonly (Mappings | undefined)[], type: string): Mapping | null | undefined => {
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];

    if (layer !== undefined && Object.hasOwn(layer, type) && layer[type] !== undefined) return layer[type];
  }

  return undefined;
};

type Named = Required<Part> & { own: boolean };

/** What an element or a mark renders as, or `null` for one that leaves its content in its place. */
const partOf = ({ type, node, custom = false, props: read = {} }: Mark | Exclude<Piece, Leaf>, layers: readonly (Mappings | undefined)[], drop: Reading['drop']): Named | null => {
  if (typeof type !== 'string') {
    drop({ code: 'node-unmapped' });

    return null;
  }

  const mapping = mappingOf(custom ? layers.slice(1) : layers, type);

  if (mapping === null) return null;
  if (mapping === undefined) return { name: type, props: read, own: custom };
  if (typeof mapping === 'string') return { name: mapping, props: read, own: false };

  let mapped: unknown;

  try {
    mapped = mapping(node);
  } catch {
    mapped = undefined;
  }

  if (mapped === null) return null;
  if (typeof mapped === 'string') return { name: mapped, props: {}, own: false };

  const { name, props } = (typeof mapped === 'object' ? mapped : {}) as Partial<Part>;

  if (typeof name === 'string') return { name, props: typeof props === 'object' && props !== null ? props : {}, own: false };

  drop({ code: 'node-unmapped', node: type });

  return null;
};

/** A prop as two marks compare it: a primitive by its type and value, anything else as the very object it is. */
const valueKey = (value: unknown, ids: Map<unknown, number>) => {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return `${typeof value}:${value}`;

  const id = ids.get(value) ?? ids.size;

  ids.set(value, id);

  return `#${id}`;
};

const unreported = () => undefined;

/**
 * What two marks that render alike share: the name the mappings of `layers`
 * give it, whether only the app's layers render that name, and its props,
 * those of `undefined` and `null` left out as a render leaves them out. It
 * reads the props a render reads and nothing below them. A mark that leaves
 * its text in its place has its type alone.
 */
const markKey = (mark: Mark, layers: readonly (Mappings | undefined)[], ids: Map<unknown, number>) => {
  const part = partOf(mark, layers, unreported);

  if (part === null) return JSON.stringify(mark.type);

  const props: string[] = [];

  for (const [name, value] of Object.entries(part.props)) {
    if (value !== undefined && value !== null) props.push(`${JSON.stringify(name)}:${valueKey(value, ids)}`);
  }

  return `${part.own ? 'own' : 'any'}:${JSON.stringify(part.name)}:${props.sort().join()}`;
};

/**
 * `pieces` with the marks of each leaf as they merge. Marks of the leaves of
 * one list that render alike by the mappings of `layers` become one object,
 * the first of them, and a leaf holds it once. Then the mark that the most
 * leaves after it go on sharing is outermost, the others as they were; a leaf
 * without text renders nothing, so it neither ends a run nor counts in one.
 */
export const arrange = (pieces: Piece[], layers: readonly (Mappings | undefined)[]): Piece[] => {
  const ids = new Map<unknown, number>();
  const stack = [pieces];

  for (let list = stack.pop(); list; list = stack.pop()) {
    const shared = new Map<string, Mark>();
    const known = new Map<Mark, Mark>();

    for (const piece of list) {
      if ('children' in piece) {
        stack.push(piece.children);
      } else if (piece.marks.length > 0) {
        const marks: Mark[] = [];

        for (const mark of piece.marks) {
          let one = known.get(mark);

          if (one === undefined) {
            const key = markKey(mark, layers, ids);

            one = shared.get(key) ?? mark;
            shared.set(key, one);
            known.set(mark, one);
          }

          if (!marks.includes(one)) marks.push(one);
        }

        piece.marks = marks;
      }
    }

    let runs = new Map<Mark, number>();

    for (let index = list.length - 1; index >= 0; index -= 1) {
      const piece = list[index];

      if ('children' in piece) {
        runs = new Map();
      } else if (piece.text !== '') {
        const next = runs;

        runs = new Map(piece.marks.map((mark) => [mark, (next.get(mark) ?? 0) + 1]));
        piece.marks.sort((a, b) => (runs.get(b) ?? 0) - (runs.get(a) ?? 0));
      }
    }
  }

  return pieces;
};

const isPrimitive = (value: unknown) => typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value));

/** The props an element takes of those read off its node: a URL by its scheme, and on a native element by its allowlist. */
const propsOf = (render: Resolved['render'], { name: node, props }: Named, drop: Reading['drop']) => Object.fromEntries(Object.entries(props).flatMap(([name, value]): [string, unknown][] => {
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

// What renders under a name only the app's layers gave: the nesting check
// reads it as no element, whatever the defaults render that name as.
const apart = new WeakSet<Element>();

/**
 * A document as it renders: each element under the name its mapping gives,
 * as the map renders that name, each leaf as its text inside its marks. An
 * element or a mark that is not mapped leaves its content in its place, but
 * one of the app's own that names a fallback (`instead`), which renders as
 * that name of the defaults does, by its mapping too.
 */
export const build = (pieces: readonly Piece[], reading: Reading): Rendered[] => {
  const { elements, marks, merges, text, drop } = reading;

  const made = (piece: Mark | Exclude<Piece, Leaf>, layers: readonly (Mappings | undefined)[]): Element | undefined => {
    const part = partOf(piece, layers, drop);

    if (part === null) return undefined;

    let shown = part;
    const fallback = piece.instead;
    const instead = part.own && fallback !== undefined
      ? {
        name: fallback,
        lookup: () => {
          const replaced = partOf({ ...piece, type: fallback, custom: false }, layers, drop);
          const found = replaced === null ? undefined : reading.lookup(replaced.name, replaced.own);

          if (replaced !== null && found !== undefined) shown = replaced;

          return found;
        },
      }
      : undefined;
    const resolved = reading.lookup(part.name, part.own, instead);

    if (resolved === undefined) return undefined;

    // A tag is read once here, as the browser reads it, for every check after.
    const render = typeof resolved.render === 'string' ? resolved.render.toLowerCase() : resolved.render;
    const element: Element = { render, tag: shown.name, props: { ...propsOf(render, shown, drop), ...resolved.props }, children: [] };

    if (shown.own) apart.add(element);

    return element;
  };

  const list = (nodes: readonly Piece[]): Rendered[] => {
    const rendered: Rendered[] = [];
    // The marks the last leaf rendered inside, the outermost first, each with
    // the children a leaf inside it joins, and its marks that rendered nothing:
    // no element, so they end none and are made once for the leaves they span.
    let open: { mark: Mark; into: Rendered[] }[] = [];
    let gone: Mark[] = [];

    for (const piece of nodes) {
      if ('children' in piece) {
        const element = made(piece, elements);

        open = [];
        gone = [];

        if (element === undefined) {
          for (const node of list(piece.children)) rendered.push(node);
        } else {
          if (typeof element.render !== 'string' || !VOID_ELEMENTS.includes(element.render)) element.children = list(piece.children);

          rendered.push(element);
        }

        continue;
      }

      const content = piece.text === '' ? '' : text(piece.path, piece.text);

      if (content === '') continue;

      let kept = 0;

      while (merges && kept < open.length && piece.marks.includes(open[kept].mark)) kept += 1;

      if (open.length > kept) open.length = kept;

      const passed = gone.filter((mark) => merges && piece.marks.includes(mark));
      let into = kept === 0 ? rendered : open[kept - 1].into;

      if (piece.marks.length > kept + passed.length) {
        const added = kept + passed.length === 0 ? piece.marks : piece.marks.filter((mark) => !passed.includes(mark) && !open.some((frame) => frame.mark === mark));
        // Made from the innermost out, which is the order their reports come in.
        const wraps: (Element | undefined)[] = [];

        for (let index = added.length - 1; index >= 0; index -= 1) wraps[index] = made(added[index], marks);

        for (let index = 0; index < added.length; index += 1) {
          const wrap = wraps[index];

          if (wrap === undefined) {
            passed.push(added[index]);
          } else {
            into.push(wrap);
            into = wrap.children;
            open.push({ mark: added[index], into });
          }
        }
      }

      gone = passed;

      into.push(content);
    }

    return rendered;
  };

  return list(pieces);
};

// A component is the app's own markup: it stands in the tree as the element
// its name renders as by default, and one of a name of the app's own as none.
const elementOf = (node: Element, defaults: Record<string, Entry>) => {
  const { render, tag } = node;

  if (typeof render === 'string') return render;

  const entry = !apart.has(node) && Object.hasOwn(defaults, tag) ? defaults[tag] : undefined;

  return typeof entry === 'string' ? entry : undefined;
};

const isBlock = (node: Rendered, defaults: Record<string, Entry>) => {
  const element = typeof node === 'string' ? undefined : elementOf(node, defaults);

  return element !== undefined && BLOCK_ELEMENTS.includes(element);
};

/** The text of what renders, without its elements: a block on a line of its own. */
export const textOf = (nodes: Rendered[], defaults: Record<string, Entry>): string => nodes
  .map((node, index) => `${index > 0 && (isBlock(node, defaults) || isBlock(nodes[index - 1], defaults)) ? '\n' : ''}${typeof node === 'string' ? node : textOf(node.children, defaults)}`)
  .join('');

/**
 * Whether the markup the server renders of `nodes` parses back into them, as
 * hydration needs, by a rule of the package's own: no block element inside a
 * `<p>` or an inline element, no link, button or form inside one of its own
 * kind, and no list item or description item inside one it would end, with
 * nothing between them that bounds the parser's search for an open item.
 */
export const nests = (nodes: Rendered[], defaults: Record<string, Entry>, inline = false, within: readonly string[] = [], open: readonly string[] = []): boolean => nodes.every((node) => {
  if (typeof node === 'string') return true;

  const element = elementOf(node, defaults);

  // The app's own markup stands between the element around it and its children.
  if (element === undefined) return nests(node.children, defaults, inline, within);
  if (inline && BLOCK_ELEMENTS.includes(element)) return false;
  if (within.includes(element)) return false;
  if (Object.hasOwn(ENDS_ITEM, element) && ENDS_ITEM[element].some((item) => open.includes(item))) return false;

  const items = ITEM_SEARCH_PASSES.includes(element) ? open : Object.hasOwn(ENDS_ITEM, element) ? [element] : [];

  return nests(node.children, defaults, inline || !FLOW_ELEMENTS.includes(element), NOT_NESTED.includes(element) ? [...within, element] : within, items);
});
