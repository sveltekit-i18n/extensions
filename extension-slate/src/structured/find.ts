import type { I18n } from '@sveltekit-i18n/base';

import { isStructured } from './shapes.js';
import type { Structure } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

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

export type Found = { locale: string; tree: object };

export type Find = (i18n: AnyI18n, key: unknown, locale: string | undefined) => Found | undefined;

/**
 * How a format finds the document `key` names, whole from one locale:
 * `locale`, or the active one, and then each of its fallback locales, up to
 * the first that holds a message or a document a structured format renders
 * under the key. A message ends the search as it ends `t`'s, and so does
 * another format's document: the locale has its own content. Any other value
 * ends nothing, one of a document's shape beyond its format's bounds
 * included: no format renders it, so the locale holds no content of its own.
 */
export const finderOf = (structure: Structure): Find => {
  // A table is replaced whole when it changes, so a tree is read once for as
  // long as the instance holds it.
  const read = new WeakMap<object, 'own' | 'other' | undefined>();

  const kindOf = (value: object) => {
    if (read.has(value)) return read.get(value);

    const kind = structure.leavesOf(value) !== null ? 'own' : isStructured(value) ? 'other' : undefined;

    read.set(value, kind);

    return kind;
  };

  return (i18n, key, locale) => {
    const wanted: unknown = locale ?? i18n.locale;
    const tables: unknown = i18n.rawTranslations;

    if (typeof key !== 'string' || typeof wanted !== 'string' || typeof tables !== 'object' || tables === null) return undefined;

    for (const asked of [wanted, ...fallbacksOf(i18n, wanted)]) {
      const candidate = spelled(tables, asked);

      if (candidate === undefined) continue;

      const value = valueAt(own(tables, candidate), key);

      if (typeof value === 'string') return undefined;
      if (typeof value !== 'object' || value === null) continue;

      const kind = kindOf(value);

      if (kind === 'own') return { locale: candidate, tree: value };
      if (kind === 'other') return undefined;
    }

    return undefined;
  };
};
