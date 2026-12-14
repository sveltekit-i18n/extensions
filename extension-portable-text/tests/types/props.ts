import { I18n } from '@sveltekit-i18n/base';
import type { Extension, Parser } from '@sveltekit-i18n/base';
import type { ComponentProps } from 'svelte';

import portableText, { documentsFactory } from '../../src';
import type { Components, Marks, Props, Types } from '../../src';
import { other } from './format';

// The props `<T>` must reject, asserted by compiling. Never run.

type Schema = { plain: void; greeting: { name: string }; hint: { n?: number }; loose: any };

const parser: Parser.T<[payload?: Record<string, unknown>, options?: { strict: boolean }]> = { parse: (text) => String(text) };

export const typed = new I18n({ initLocale: 'en', parser, schema: {} as Schema, extensions: [portableText({ onReport: null })] });

export const unmapped = portableText({ onReport: null, components: { b: undefined } });

type Typed = ComponentProps<typeof typed.T>;

export const accepted: Typed[] = [
  { key: 'greeting', params: { name: 'Ann' } },
  { key: 'hint' },
  { key: 'plain', locale: 'en', components: { b: 'strong' } },
  { key: 'plain', components: { b: 'strong', i: undefined } },
  { key: 'loose', params: { x: 1 } },
];

export const rejected: Typed[] = [
  // @ts-expect-error -- a key outside the schema
  { key: 'nope' },
  // @ts-expect-error -- a required payload left out
  { key: 'greeting' },
  // @ts-expect-error -- a payload of the wrong shape
  { key: 'greeting', params: { nome: 'Ann' } },
  // @ts-expect-error -- a key that takes no payload
  { key: 'plain', params: { name: 'Ann' } },
  // @ts-expect-error -- a trailing param of the wrong shape
  { key: 'hint', args: [{ strict: 'yes' }] },
];

const strict: Parser.T<[payload: Record<string, unknown>, options: { strict: boolean }]> = { parse: (text) => String(text) };

export const required = new I18n({ initLocale: 'en', parser: strict, schema: {} as Schema, extensions: [portableText({ onReport: null })] });

export const trailing: ComponentProps<typeof required.T>[] = [
  { key: 'plain', params: undefined, args: [{ strict: true }] },
  { key: 'greeting', params: { name: 'Ann' }, args: [{ strict: true }] },
  // @ts-expect-error -- a required trailing param left out
  { key: 'plain', params: undefined },
];

const replaced = new I18n({ parser, extensions: [(i18n: I18n) => ({ instance: i18n }), portableText({ onReport: null })] });

// @ts-expect-error -- an extension that replaced the instance leaves no `T`
export const missing = replaced.T;

// The vocabulary of the app's own: types, marks and the names they render under.
export const types: Types = {
  lead: 'callout',
  image: (node) => (node.alt === undefined ? 'figure' : { name: 'image', props: { alt: node.alt } }),
  wrapper: null,
  // @ts-expect-error -- a mapping gives a name, a part or `null`
  broken: () => 5,
};

export const marks: Marks = {
  highlight: 'mark',
  em: null,
  internalLink: (node) => ({ name: 'link', props: { href: `/${String(node.slug)}` } }),
  // @ts-expect-error -- a mark renders under a name
  strong: true,
};

export const named: Components = { normal: 'div', callout: 'aside', strong: null, 'list-item': undefined };

export const vocabulary = portableText({ onReport: null, types, marks, components: named });

// @ts-expect-error -- the mappings of the blocks are `types`
portableText({ onReport: null, elements: types });

// The detector is the one a schema generator loads from the entry.
export const detector: Extension.Documents = documentsFactory({ keys: ['article'] });
export const shaped: Extension.DocumentsFactory<{ keys?: readonly string[] }> = documentsFactory;

// @ts-expect-error -- `keys` is a list of keys
documentsFactory({ keys: 'article' });

// A `T` of two formats takes one flat map of both, in either order.
export const composed = [
  new I18n({ initLocale: 'en', parser, schema: {} as Schema, extensions: [portableText({ onReport: null, match: [/^g/] }), other] }),
  new I18n({ initLocale: 'en', parser, schema: {} as Schema, extensions: [other, portableText({ onReport: null, match: ['greeting'] })] }),
] as const;

type Composed = ComponentProps<(typeof composed)[0]['T']> | ComponentProps<(typeof composed)[1]['T']>;

export const composedAccepted: [Composed[], Composed[]] = [
  [{ key: 'plain', components: { strong: 'b', other: 'em' } }, { key: 'greeting', params: { name: 'Ann' } }],
  [{ key: 'plain', components: { strong: 'b', other: 'em' } }, { key: 'greeting', params: { name: 'Ann' } }],
];

export const composedRejected: Composed[] = [
  // @ts-expect-error -- a key outside the schema
  { key: 'nope' },
  // @ts-expect-error -- a required payload left out
  { key: 'greeting' },
  // @ts-expect-error -- an entry of no format's map
  { key: 'plain', components: { other: 5 } },
];

// The exported `Props` of a composed instance takes what its `T` takes.
export const exported: [Props<(typeof composed)[0]>, Props<(typeof composed)[1]>] = [
  { key: 'plain', components: { strong: 'b', other: 'em' } },
  { key: 'plain', components: { strong: 'b', other: 'em' } },
];

// @ts-expect-error -- `t` still narrows
composed[0].t('nope');
// @ts-expect-error -- `t` still narrows
composed[1].t('nope');

export const match: Parameters<typeof portableText>[0]['match'] = ['key', /^ns\./, (key, message) => key === message, (_, message) => message.includes('x')];
