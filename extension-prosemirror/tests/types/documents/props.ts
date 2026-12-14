/// <reference path="./register.d.ts" />
import { I18n } from '@sveltekit-i18n/base';
import type { Parser } from '@sveltekit-i18n/base';
import type { ComponentProps } from 'svelte';

import prosemirror from '../../../src';

// The keys `<T>` takes beside the schema's once the app registers its
// documents. A program of its own, which `tests/specs/documents.spec.ts`
// compiles: a registration types every instance without a schema. Never run.

const parser: Parser.T<[payload?: Record<string, unknown>]> = { parse: (text) => String(text) };

export const registered = new I18n({ initLocale: 'en', parser, extensions: [prosemirror({ onReport: null })] });

declare const bare: 'intro.title' | 'intro.terms';

export const accepted: ComponentProps<typeof registered.T>[] = [
  { key: 'intro.title' },
  { key: 'intro.greeting', params: { name: 'Ann' } },
  { key: 'intro.welcome', params: { name: 'Ann' } },
  { key: 'intro.welcome.content.0.content.0.text', params: { name: 'Ann' } },
  { key: 'intro.terms', locale: 'en' },
  { key: bare },
];

export const rejected: ComponentProps<typeof registered.T>[] = [
  // @ts-expect-error -- a key neither the schema nor the documents hold
  { key: 'intro.nope' },
  // @ts-expect-error -- a document's payload left out
  { key: 'intro.welcome' },
  // @ts-expect-error -- a document's payload of the wrong shape
  { key: 'intro.welcome', params: { nome: 'Ann' } },
  // @ts-expect-error -- a document that takes no payload
  { key: 'intro.terms', params: { name: 'Ann' } },
];

// A document is a key of `<T>` alone.
registered.t('intro.welcome.content.0.content.0.text', { name: 'Ann' });
// @ts-expect-error -- no key of `t`
registered.t('intro.welcome', { name: 'Ann' });

// The registered documents belong to the registered schema: an instance that
// states another takes none of them.
type Own = { title: void; 'intro.title': void };

export const stated = new I18n({ initLocale: 'en', parser, schema: {} as Own, extensions: [prosemirror({ onReport: null })] });

export const own: ComponentProps<typeof stated.T>[] = [
  { key: 'title' },
  // @ts-expect-error -- a document of another schema
  { key: 'intro.terms' },
];
