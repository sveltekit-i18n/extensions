import type { Component } from 'svelte';

import Formats from './Formats.svelte';
import type { Takes } from './match.js';

/**
 * Where a `T` lists the formats it renders with, so that a format another
 * copy of a format extension adds composes with it. The version is a contract
 * between those copies: it changes whenever `Format` does.
 */
const FORMATS = Symbol.for('sveltekit-i18n.extension.T@1');

/**
 * A format of a `T`: its name, whether it renders a message, and the
 * component that does, handed the instance and `options` on top of `<T>`'s
 * props. It holds no instance, so another instance's `T` can list it.
 */
export type Format = { readonly name: string; readonly takes: Takes; readonly render: Component<any>; readonly options: unknown };

const isFormat = (value: unknown) => typeof value === 'object' && value !== null
  && typeof (value as Partial<Format>).name === 'string'
  && typeof (value as Partial<Format>).takes === 'function'
  && typeof (value as Partial<Format>).render === 'function';

/** The formats `T` renders with, or `undefined` for a `T` no copy of a format extension made. */
const formatsOf = (T: unknown): readonly Format[] | undefined => {
  const formats: unknown = typeof T === 'function' ? (T as { [FORMATS]?: unknown })[FORMATS] : undefined;

  return Array.isArray(formats) && Object.isFrozen(formats) && formats.length > 0 && formats.every(isFormat) ? formats as Format[] : undefined;
};

/**
 * `render` with `i18n` and `name` as `value` on top of the props it is given.
 * A component is a function of the render's internals and its props; `T`
 * hands the internals through untouched. A proxy rather than a spread: a
 * spread would read every prop once and lose its reactivity.
 */
const wrap = (render: Component<any>, i18n: object, name: 'options' | 'formats', value: unknown) => (
  (internals: unknown, props: Record<PropertyKey, unknown>) => (render as (...args: unknown[]) => unknown)(internals, new Proxy(props, {
    get: (target, key) => (key === 'i18n' ? i18n : key === name ? value : Reflect.get(target, key)),
    has: (target, key) => key === 'i18n' || key === name || Reflect.has(target, key),
  }))
);

/**
 * `i18n` with a `T` that renders with the formats of the `T` it has, if any,
 * and this one: a format of the same name is replaced where it stands,
 * otherwise this one is added last. One format renders with `render` itself;
 * more ask the formats from the last to the first which takes the message,
 * and the first renders one none takes. A format without `takes` takes every
 * message, so it throws anywhere but first, where it would leave the formats
 * before it none. A `T` no copy of a format extension made throws, as the two
 * would render one message two ways.
 */
export const withT = <I extends object, P extends Record<string, any>>(name: string, i18n: I, render: Component<any>, options: unknown, takes: Takes | undefined) => {
  const current: unknown = (i18n as { T?: unknown }).T;
  const prior = current === undefined ? [] : formatsOf(current);

  if (prior === undefined) {
    throw new TypeError(`${name}() adds \`T\` to an instance whose \`T\` it cannot render with: another extension added it, or a format extension at a version that does not compose. Update the format extensions to versions that compose.`);
  }

  const at = prior.findIndex((entry) => entry.name === name);

  if (takes === undefined && at !== 0 && prior.length > 0) {
    throw new TypeError(`${name}() without \`match\` takes every message, so the formats before it would render none: put it first in the pipe, or give it a \`match\`.`);
  }

  const format: Format = Object.freeze({ name, takes: takes ?? (() => true), render, options });
  const formats = Object.freeze(at === -1 ? [...prior, format] : prior.map((entry, index) => (index === at ? format : entry)));
  const T = (formats.length === 1 ? wrap(render, i18n, 'options', options) : wrap(Formats, i18n, 'formats', formats)) as Component<P>;

  Object.defineProperty(T, FORMATS, { value: formats });

  return Object.assign(i18n, { T });
};
