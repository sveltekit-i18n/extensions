/// <reference types="vite/client" />
import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { describe, expect, it } from 'vitest';

import slate from '../../src';
import { ARTICLE, CONFIG } from '../data';
import { formatsOf } from '../format';
import { render } from '../render';

type Format = (options: { onReport: null; match?: readonly (string | RegExp)[] }) => (i18n: I18n) => unknown;

// Read through a glob, which the type checker does not follow: a program
// that held the siblings' sources would hold their installs of `svelte` and
// the core beside this package's.
const sources = import.meta.glob<Format>('../../../extension-{html,markdown}/src/index.ts', { eager: true, import: 'default' });
const sibling = (name: string) => sources[`../../../${name}/src/index.ts`];

const html = sibling('extension-html');
const markdown = sibling('extension-markdown');

// The three packages as they stand in this repository, each with its own copy
// of the shared modules: one `T` renders a key by the format that takes it.
describe('one `T` of html, markdown and slate', () => {
  const translations = {
    en: {
      ...CONFIG.translations.en,
      'html.greeting': 'Hi <b>{name}</b>',
      'md.greeting': 'Hi **{name}**',
      'md.article': CONFIG.translations.en.article,
    },
  };

  const pipe = (extensions: unknown[]) => new I18n({ ...CONFIG, translations, extensions: extensions as never }) as unknown as I18n & { T: Component<any> };

  const shown = (i18n: { T: Component<any> }, key: string) => {
    const page = render(i18n, () => ({ key, params: { name: 'Ann' } }));
    const markup = page.html();

    page.destroy();

    return markup;
  };

  const orders = {
    'slate last': () => [html({ onReport: null }), markdown({ onReport: null, match: [/^md\./] }), slate({ onReport: null })],
    'slate between': () => [html({ onReport: null }), slate({ onReport: null }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
    'slate first': () => [slate({ onReport: null }), html({ onReport: null, match: [/^html\./, 'plain'] }), markdown({ onReport: null, match: [/^md\.greeting$/] })],
  };

  it.each(Object.entries(orders))('renders each key with its format: %s', (_, extensions) => {
    const i18n = pipe(extensions());

    expect(formatsOf(i18n)?.map(({ name }) => name).sort()).toEqual(['html', 'markdown', 'slate']);
    expect(shown(i18n, 'html.greeting')).toBe('Hi <b>Ann</b>');
    expect(shown(i18n, 'md.greeting')).toBe('Hi <strong>Ann</strong>');
    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe(ARTICLE);
    expect(shown(i18n, 'plain')).toBe('Hello!');
  });

  it('leaves a document to a format applied after it whose `match` takes its key', () => {
    const i18n = pipe([html({ onReport: null }), slate({ onReport: null }), markdown({ onReport: null, match: [/^md\./] })]);

    expect(shown(i18n, 'article')).toBe(ARTICLE);
    expect(shown(i18n, 'md.article')).toBe('md.article');
  });
});
