/// <reference types="vite/client" />
import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';

import portableText from '../../src';
import { ARTICLE, CONFIG } from '../data';
import { formatsOf } from '../format';
import { render } from '../render';

type Format = (options: { onReport: null; match?: readonly (string | RegExp)[] }) => (i18n: I18n) => unknown;

// Read through a glob, which the type checker does not follow: a program
// that held the siblings' sources would hold their installs of `svelte` and
// the core beside this package's.
const sources = import.meta.glob<Format>('../../../extension-{html,markdown,slate}/src/index.ts', { eager: true, import: 'default' });
const sibling = (name: string) => sources[`../../../${name}/src/index.ts`];

const html = sibling('extension-html');
const markdown = sibling('extension-markdown');
const slate = sibling('extension-slate');

const SLATE = [{ type: 'paragraph', children: [{ type: 'text', text: 'Slate for {name}', bold: true }] }];
const SLATE_ARTICLE = '<p><strong>Slate for Ann</strong></p>';

// The four packages as they stand in this repository, each with its own copy
// of the shared modules: one `T` renders a key by the format that takes it.
describe('one `T` of html, markdown, slate and portableText', () => {
  const translations = {
    en: {
      ...CONFIG.translations.en,
      'html.greeting': 'Hi <b>{name}</b>',
      'md.greeting': 'Hi **{name}**',
      'md.article': CONFIG.translations.en.article,
      'slate': SLATE,
      // An element of Slate that merely carries `_type` is Slate's.
      'typed': [{ _type: 'block', ...SLATE[0] }],
    },
    cs: { article: SLATE, slate: CONFIG.translations.en.article },
  };

  const pipe = (extensions: unknown[]) => new I18n({ ...CONFIG, fallbackLocale: 'en', translations, extensions: extensions as never }) as unknown as I18n & { T: Component<any> };

  const shown = (i18n: { T: Component<any> }, key: string, locale?: string) => {
    const page = render(i18n, () => ({ key, locale, params: { name: 'Ann' } }));
    const markup = page.html();

    page.destroy();

    return markup;
  };

  const orders = {
    'portableText last': () => [html({ onReport: null }), markdown({ onReport: null, match: [/^md\./] }), slate({ onReport: null }), portableText({ onReport: null })],
    'portableText before slate': () => [html({ onReport: null }), portableText({ onReport: null }), slate({ onReport: null }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
    'portableText first': () => [portableText({ onReport: null }), html({ onReport: null, match: [/^html\./, 'plain'] }), slate({ onReport: null }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
  };

  it.each(Object.entries(orders))('renders each key with its format: %s', (_, extensions) => {
    const i18n = pipe(extensions());

    expect(formatsOf(i18n)?.map(({ name }) => name).sort()).toEqual(['html', 'markdown', 'portableText', 'slate']);
    expect(shown(i18n, 'html.greeting')).toBe('Hi <b>Ann</b>');
    expect(shown(i18n, 'md.greeting')).toBe('Hi <strong>Ann</strong>');
    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe(ARTICLE);
    expect(shown(i18n, 'slate')).toBe(SLATE_ARTICLE);
    expect(shown(i18n, 'typed')).toBe(SLATE_ARTICLE);
    expect(shown(i18n, 'plain')).toBe('Hello!');
  });

  it.each(Object.entries(orders))('renders a key by the format of the document its locale holds: %s', (_, extensions) => {
    const i18n = pipe(extensions());

    expect(shown(i18n, 'article', 'cs')).toBe(SLATE_ARTICLE);
    expect(shown(i18n, 'slate', 'cs')).toBe(ARTICLE);
  });

  it.each(Object.entries(orders))('goes on to the fallback locale past a value too deep for either format: %s', (_, extensions) => {
    const deep = (levels: number): unknown => (levels === 0 ? { text: 'deep' } : { type: 'quote', children: [deep(levels - 1)] });
    const marked = [{ _type: 'block', children: [{ _type: 'span', text: 'x', marks: Array.from({ length: 33 }, (__, index) => `m${index}`) }] }];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { a: SLATE, b: CONFIG.translations.en.article, c: SLATE, d: CONFIG.translations.en.article },
        cs: { a: marked, b: marked, c: [deep(33)], d: [deep(33)] },
      },
      extensions: extensions() as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(['a', 'b', 'c', 'd'].map((key) => shown(i18n, key, 'cs'))).toEqual([SLATE_ARTICLE, ARTICLE, SLATE_ARTICLE, ARTICLE]);
  });

  it('never takes a document of the other structured format, alone on its `T` either', () => {
    const portable = pipe([portableText({ onReport: null })]);
    const nested = pipe([slate({ onReport: null })]);

    expect(shown(portable, 'slate')).toBe('slate');
    expect(shown(portable, 'article', 'cs')).toBe('article');
    expect(shown(portable, 'slate', 'cs')).toBe(ARTICLE);
    expect(shown(nested, 'article')).toBe('article');
    expect(shown(nested, 'slate', 'cs')).toBe('slate');
    expect(shown(nested, 'article', 'cs')).toBe(SLATE_ARTICLE);
  });

  it('leaves a document to a format applied after it whose `match` takes its key', () => {
    const i18n = pipe([html({ onReport: null }), portableText({ onReport: null }), markdown({ onReport: null, match: [/^md\./] })]);

    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe('md.article');
  });
});
