/// <reference types="vite/client" />
import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';

import prosemirror from '../../src';
import { ARTICLE, CONFIG, STORYBLOK, TIPTAP } from '../data';
import { formatsOf } from '../format';
import { render } from '../render';

type Format = (options: { onReport: null; match?: readonly (string | RegExp)[] }) => (i18n: I18n) => unknown;

// Read through a glob, which the type checker does not follow: a program
// that held the siblings' sources would hold their installs of `svelte` and
// the core beside this package's.
const sources = import.meta.glob<Format>('../../../extension-{html,markdown,slate,portable-text}/src/index.ts', { eager: true, import: 'default' });
const sibling = (name: string) => sources[`../../../${name}/src/index.ts`];

const html = sibling('extension-html');
const markdown = sibling('extension-markdown');
const slate = sibling('extension-slate');
const portableText = sibling('extension-portable-text');

const SLATE = [{ type: 'paragraph', children: [{ type: 'text', text: 'Slate for {name}', bold: true }] }];
const SLATE_ARTICLE = '<p><strong>Slate for Ann</strong></p>';
const PORTABLE = [{ _type: 'block', style: 'normal', markDefs: [], children: [{ _type: 'span', text: 'Portable Text for {name}', marks: ['em'] }] }];
const PORTABLE_ARTICLE = '<p><em>Portable Text for Ann</em></p>';

// The five packages as they stand in this repository, each with its own copy
// of the shared modules: one `T` renders a key by the format that takes it.
describe('one `T` of html, markdown, slate, portableText and prosemirror', () => {
  const translations = {
    en: {
      ...CONFIG.translations.en,
      'html.greeting': 'Hi <b>{name}</b>',
      'md.greeting': 'Hi **{name}**',
      'md.article': CONFIG.translations.en.article,
      'slate': SLATE,
      'portable': PORTABLE,
    },
    cs: { article: SLATE, slate: PORTABLE, portable: CONFIG.translations.en.article },
  };

  const pipe = (extensions: unknown[]) => new I18n({ ...CONFIG, fallbackLocale: 'en', translations, extensions: extensions as never }) as unknown as I18n & { T: Component<any> };

  const shown = (i18n: { T: Component<any> }, key: string, locale?: string) => {
    const page = render(i18n, () => ({ key, locale, params: { name: 'Ann' } }));
    const markup = page.html();

    page.destroy();

    return markup;
  };

  const orders = {
    'prosemirror last': () => [html({ onReport: null }), markdown({ onReport: null, match: [/^md\./] }), slate({ onReport: null }), portableText({ onReport: null }), prosemirror({ onReport: null })],
    'prosemirror between the structured formats': () => [html({ onReport: null }), slate({ onReport: null }), prosemirror({ onReport: null }), portableText({ onReport: null }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
    'prosemirror first': () => [prosemirror({ onReport: null }), html({ onReport: null, match: [/^html\./, 'plain'] }), portableText({ onReport: null }), slate({ onReport: null }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
  };

  it.each(Object.entries(orders))('renders each key with its format: %s', (_, extensions) => {
    const i18n = pipe(extensions());

    expect(formatsOf(i18n)?.map(({ name }) => name).sort()).toEqual(['html', 'markdown', 'portableText', 'prosemirror', 'slate']);
    expect(shown(i18n, 'html.greeting')).toBe('Hi <b>Ann</b>');
    expect(shown(i18n, 'md.greeting')).toBe('Hi <strong>Ann</strong>');
    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe(ARTICLE);
    expect(shown(i18n, 'slate')).toBe(SLATE_ARTICLE);
    expect(shown(i18n, 'portable')).toBe(PORTABLE_ARTICLE);
    expect(shown(i18n, 'plain')).toBe('Hello!');
  });

  it.each(Object.entries(orders))('renders a key by the format of the document its locale holds: %s', (_, extensions) => {
    const i18n = pipe(extensions());

    expect(shown(i18n, 'article', 'cs')).toBe(SLATE_ARTICLE);
    expect(shown(i18n, 'slate', 'cs')).toBe(PORTABLE_ARTICLE);
    expect(shown(i18n, 'portable', 'cs')).toBe(ARTICLE);
  });

  it.each(Object.entries(orders))('goes on to the fallback locale past a value too deep for any format: %s', (_, extensions) => {
    const nested = (levels: number): unknown => (levels === 0 ? { text: 'deep' } : { type: 'quote', children: [nested(levels - 1)] });
    const quoted = (levels: number): unknown => (levels === 0
      ? { type: 'paragraph', content: [{ type: 'text', text: 'deep' }] }
      : { type: 'blockquote', content: [quoted(levels - 1)] });
    const marked = [{ _type: 'block', children: [{ _type: 'span', text: 'x', marks: Array.from({ length: 33 }, (__, index) => `m${index}`) }] }];
    const deep = { slate: [nested(33)], portable: marked, article: { type: 'doc', content: [quoted(32)] } };
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: { en: translations.en, cs: { ...translations.cs, ...deep } },
      extensions: extensions() as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(['slate', 'portable', 'article'].map((key) => shown(i18n, key, 'cs'))).toEqual([SLATE_ARTICLE, PORTABLE_ARTICLE, ARTICLE]);
  });

  it('leaves a document to a format applied after it whose `match` takes its key', () => {
    const i18n = pipe([html({ onReport: null }), prosemirror({ onReport: null }), markdown({ onReport: null, match: [/^md\./] })]);

    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe('md.article');
  });
});

// Each structured format alone on its `T`, handed the documents of every
// format: it renders its own, and every other one as the key, never as its own.
describe('the shapes of the structured formats', () => {
  const formats = { slate, portableText, prosemirror: prosemirror as unknown as Format };
  const documents = {
    slate: [SLATE, [{ type: 'heading', level: 2, children: [{ type: 'text', text: 'a' }] }], [{ type: 'link', url: '/a', children: [{ text: 'a' }] }]],
    portableText: [PORTABLE, [{ _type: 'block', children: [{ _type: 'span', text: 'a' }] }], [{ _type: 'block', style: 'h1', children: [], markDefs: [] }, { _type: 'image' }]],
    prosemirror: [CONFIG.translations.en.article, TIPTAP, STORYBLOK, { type: 'doc' }, { type: 'doc', content: [] }],
  };
  const keyed = Object.entries(documents).flatMap(([format, list]) => list.map((value, index) => [`${format}.${index}`, format, value] as const));

  it.each(Object.keys(formats) as (keyof typeof formats)[])('renders as %s only the documents of its own shape', (name) => {
    const i18n = new I18n({
      ...CONFIG,
      preprocess: 'full',
      translations: { en: Object.fromEntries(keyed.map(([key, , value]) => [key, value])) },
      extensions: [formats[name]({ onReport: null })] as never,
    }) as unknown as I18n & { T: Component<any> };

    keyed.forEach(([key, format]) => {
      const page = render(i18n, () => ({ key, params: { name: 'Ann' } }));
      const markup = page.html();

      page.destroy();

      if (format === name) expect(markup, key).not.toBe(key);
      else expect(markup, key).toBe(key);
    });
  });
});
