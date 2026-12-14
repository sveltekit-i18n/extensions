import type { Entry, Layer, Match } from '../shared/types.js';

/** An element or a leaf of a document, as the catalogue holds it. */
export type Node = { readonly [field: string]: unknown };

/** What an element renders as: its name in the component map, and the props read off its fields. */
export type Part = { name: string; props?: Record<string, unknown> };

/**
 * How an element type is read: the name it renders under, or a function of
 * the node that gives the name, or a `Part` with the props picked off the
 * node's fields, or `null` to render its children alone. It must be pure.
 */
export type Mapping = string | ((node: Node) => Part | string | null);

/** A layer of mappings, by the type of an element or of a mark. */
export type Mappings = { [type: string]: Mapping | null | undefined };

export type Report = {
  code: 'node-unmapped' | 'attribute-dropped' | 'url-blocked' | 'nesting-invalid' | 'text-raw' | 'document-missing';
  key: string;
  /** The locale the document was read in, or the one asked for when there is none. */
  locale: string;
  /** The element's `type`, or the name it or a mark renders under. */
  node?: string;
  /** The prop dropped, for `attribute-dropped` and `url-blocked`. */
  attribute?: string;
  message: string;
};

type Typed = {
  /** What the mapping layers are read by; an element without one is reported. */
  type: string | undefined;
  /** What a mapping function receives. */
  node: Node;
  /**
   * A type of the app's own: only the app's layers map it and name what it
   * renders as, never a default.
   */
  custom?: boolean;
  /** The props it renders with under a name no mapping function gave. */
  props?: Record<string, unknown>;
  /**
   * For a type of the app's own: a name of the defaults it renders as where
   * nothing names it, reported still, in place of its content alone.
   */
  instead?: string;
};

/**
 * A mark of a text leaf, an object of its own each time a leaf names it, or
 * one a format hands every leaf whose mark it knows for the same. In a
 * structure that merges, two marks of adjacent leaves are one when they
 * render alike: under the same name of the same layers, with props of the
 * same names, each the same value, where a string, a number or a boolean is
 * the same by its value and anything else only as the very same object.
 * Props of `undefined` and `null` are none.
 */
export type Mark = Typed & { type: string };

/**
 * A document as a structure reads it: an element with its children, or a text
 * leaf with its path in the document and its marks, the first outermost.
 */
export type Piece = (Typed & { children: Piece[] }) | { path: string; text: string; marks: Mark[] };

/** The options of a format as the core reads them. */
export type Settings = {
  onReport: ((report: Report) => void) | null;
  components?: Layer | undefined;
  elements?: Mappings | undefined;
  marks?: Mappings | undefined;
  match?: readonly Match[] | undefined;
};

/** A structured format: how its documents are told, read and rendered by default. */
export type Structure = {
  /** The extension's name, and the format's in `T`. */
  name: string;
  /**
   * The paths of the text leaves of a document, relative to it and joined by
   * dots, or `null` for a value that is none. It bounds the work and the
   * depth of everything `read` and a render do after it.
   */
  leavesOf: (value: unknown) => string[] | null;
  /** A document `leavesOf` takes, as pieces made for this call. */
  read: (tree: unknown, settings: Settings) => Piece[];
  /** The default mappings of the element types and of the marks. */
  elements: Mappings;
  marks: Mappings;
  /** What the names of the default vocabulary render as. */
  components: Record<string, Entry>;
  /** Whether leaves next to each other render inside one element of the marks of theirs that render alike. */
  merges: boolean;
};

export type DocumentsOptions = {
  /** The keys that hold a document; without it, every value of a document's shape is one. */
  keys?: readonly string[];
};
