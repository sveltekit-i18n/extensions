import type { Extension, I18n } from '@sveltekit-i18n/base';

type AnyI18n = I18n<any, any, any, any>;

/** An element or a leaf of a document, as the catalogue holds it. */
export type Node = { readonly [field: string]: unknown };

// The element levels of a document, far below the 512 at which a browser stops
// nesting. A render recurses per level, and an app's component adds levels of
// its own, which no bound here can count.
const MAX_DEPTH = 32;

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A node's own field: a document is consumer data, so `constructor` is no field of it. */
export const field = (node: Node, name: string): unknown => (Object.hasOwn(node, name) ? node[name] : undefined);

/** The children of an element, or `undefined` for a leaf and anything else. */
export const childrenOf = (node: Node): readonly unknown[] | undefined => {
  const children = field(node, 'children');

  return Array.isArray(children) ? children : undefined;
};

/**
 * The paths of the text leaves of a Slate document, relative to it and joined
 * by dots, or `null` for a value that is none: a document is a list of at
 * least one element, an element an object with a list of `children`, each an
 * element or a leaf, and a leaf an object with a string `text`, at most 32
 * elements deep, each object met once, so a shared or cyclic one is no
 * document and the work is bounded by the objects. Walked by a stack of its
 * own, since a catalogue is consumer data.
 */
export const leavesOf = (value: unknown): string[] | null => {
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

// A table is replaced whole when it changes, so a tree is read once for as
// long as the instance holds it.
const documents = new WeakMap<object, boolean>();

const isDocument = (value: unknown) => {
  if (typeof value !== 'object' || value === null) return false;

  const known = documents.get(value);

  if (known !== undefined) return known;

  const read = leavesOf(value) !== null;

  documents.set(value, read);

  return read;
};

export type DocumentsOptions = {
  /** The keys that hold a document; without it, every value of a document's shape is one. */
  keys?: readonly string[];
};

/**
 * The build-time half of the extension: tells a schema generator which values
 * of a catalogue are documents, by the shape the extension renders by, and
 * among the keys of `options.keys` alone when it is given.
 */
export const documentsFactory: Extension.DocumentsFactory<DocumentsOptions> = (options) => {
  const keys = Array.isArray(options?.keys) ? new Set<unknown>(options.keys) : undefined;

  return (value, context) => (keys === undefined || keys.has(context?.key) ? leavesOf(value) : null);
};

export const own = (value: unknown, name: string): unknown => (typeof value === 'object' && value !== null && Object.hasOwn(value, name)
  ? (value as Record<string, unknown>)[name]
  : undefined);

/**
 * The value `key` names in a table of `rawTranslations`, however a catalogue
 * splits its segments between flat names and levels: at each level the rest
 * of the key as one name, or else any run of its segments, longest first, to
 * go on from. Each object is searched from each segment once, so a table that
 * reaches one object by many splits costs no more than one that reaches it
 * once.
 */
const valueAt = (table: unknown, key: string): unknown => {
  const starts = [0];

  for (let dot = key.indexOf('.'); dot !== -1; dot = key.indexOf('.', dot + 1)) starts.push(dot + 1);

  const last = starts.length - 1;
  const name = (from: number, to: number) => key.slice(starts[from], to === last ? key.length : starts[to + 1] - 1);
  const searched = new Map<unknown, Set<number>>();
  const stack: [unknown, number][] = [[table, 0]];

  for (let entry = stack.pop(); entry; entry = stack.pop()) {
    const [value, from] = entry;
    const seen = searched.get(value) ?? new Set<number>();

    if (seen.has(from)) continue;

    searched.set(value, seen.add(from));

    const whole = own(value, name(from, last));

    if (whole !== undefined) return whole;

    for (let to = from; to < last; to += 1) {
      const next = own(value, name(from, to));

      if (typeof next === 'object' && next !== null) stack.push([next, to + 1]);
    }
  }

  return undefined;
};

// The tables are keyed by the locale as the instance spells it, which the
// instance does not hand out for a locale it is given.
const spelled = (tables: object, locale: string) => {
  if (Object.hasOwn(tables, locale)) return locale;

  const lower = locale.toLowerCase();

  return Object.keys(tables).find((name) => name.toLowerCase() === lower);
};

const fallbacksOf = (i18n: AnyI18n, locale: string): string[] => {
  try {
    const locales: unknown = (i18n as { fallbackLocales?: (locale: string) => unknown }).fallbackLocales?.(locale);

    return Array.isArray(locales) ? locales.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
};

export type Found = { locale: string; tree: readonly Node[] };

/**
 * The document `key` names, whole from one locale: `locale`, or the active
 * one, and then each of its fallback locales, up to the first that holds a
 * document or a message under the key. A message ends the search as it ends
 * `t`'s: the locale has its own text.
 */
export const find = (i18n: AnyI18n, key: unknown, locale: string | undefined): Found | undefined => {
  const wanted: unknown = locale ?? i18n.locale;
  const tables: unknown = i18n.rawTranslations;

  if (typeof key !== 'string' || typeof wanted !== 'string' || typeof tables !== 'object' || tables === null) return undefined;

  for (const asked of [wanted, ...fallbacksOf(i18n, wanted)]) {
    const candidate = spelled(tables, asked);

    if (candidate === undefined) continue;

    const value = valueAt(own(tables, candidate), key);

    if (isDocument(value)) return { locale: candidate, tree: value as Node[] };
    if (typeof value === 'string') return undefined;
  }

  return undefined;
};
