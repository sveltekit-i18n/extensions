import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import slate from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_CS, CONFIG } from '../data';
import { other } from '../format';
import { BLOCKS, MARKUP } from '../strapi';

// Svelte's hydration anchors are comments; what is asserted is the markup around them.
const bodyOf = (i18n: unknown, props: Record<string, unknown>) => render(Page, { props: { i18n: i18n as { T: Component<any> }, props } }).body.replace(/<!--[^>]*-->/g, '');

const ssr = (props: Record<string, unknown>, options: Partial<Options> = {}, translations: Record<string, unknown> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    ...CONFIG,
    fallbackLocale: 'en',
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    extensions: [slate({ onReport: (report) => reports.push(report), ...options })],
  });

  return { body: bodyOf(i18n, props), reports };
};

describe('<T> on the server', () => {
  it('renders a document, each text leaf through the parser', () => {
    const { body, reports } = ssr({ key: 'article', params: { name: '<i>Ann</i>' } });

    expect(body).toBe(ARTICLE.replace('Ann', '&lt;i>Ann&lt;/i>'));
    expect(reports).toEqual([]);
  });

  it('renders in the locale it is given, and in its fallback locale', () => {
    const only = { only: [{ type: 'paragraph', children: [{ type: 'text', text: 'English' }] }] };

    expect(ssr({ key: 'article', params: { name: 'Ann' }, locale: 'cs' }).body).toBe(ARTICLE_CS);
    expect(ssr({ key: 'only', locale: 'cs' }, {}, only).body).toBe('<p>English</p>');
  });

  it('renders the entries of the map', () => {
    const { body } = ssr({ key: 'article', params: { name: 'Ann' } }, { components: { link: { component: Link, props: { rel: 'noopener' } }, bold: null } });

    expect(body).toBe('<h2>Hi Ann</h2><p>Read <a data-link="" href="/docs" rel="noopener">the docs</a>.</p>');
  });

  it('reports on the server too', () => {
    const { body, reports } = ssr({ key: 'k' }, {}, {
      k: [
        { type: 'x', children: [{ type: 'text', text: 'a' }] },
        { type: 'paragraph', children: [{ type: 'link', url: 'javascript:x', children: [{ type: 'text', text: 'b' }] }] },
      ],
    });

    expect(body).toBe('a<p><a>b</a></p>');
    expect(reports.map(({ code }) => code)).toEqual(['node-unmapped', 'url-blocked']);
  });

  it('renders as text a document that would not hydrate', () => {
    const { body, reports } = ssr({ key: 'k' }, {}, {
      k: [{ type: 'paragraph', children: [{ type: 'quote', children: [{ type: 'text', text: 'a' }] }] }],
    });

    expect(body).toBe('a');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });

  it('renders with the format a `T` of several formats chooses', () => {
    const i18n = new I18n({ ...CONFIG, extensions: [other(), slate({ onReport: null })] as never });

    expect(bodyOf(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(bodyOf(i18n, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
  });
  it('renders a Strapi Blocks field as the browser does, without a report', () => {
    const { body, reports } = ssr({ key: 'page' }, {}, { page: Object.values(BLOCKS).flat() });

    expect(body).toBe(Object.values(MARKUP).join(''));
    expect(reports).toEqual([]);
  });
});

describe('the built entry', () => {
  it('loads on a server that compiles Svelte, with the detector beside the extension', async () => {
    const path = '../../dist/index.js';
    const entry = await import(/* @vite-ignore */ path) as typeof import('../../src');
    const i18n = entry.default({ onReport: null })(new I18n(CONFIG));

    expect(entry.documentsFactory()(CONFIG.translations.en.article, { key: 'article', locale: 'en' })).toHaveLength(4);
    expect(bodyOf(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
  });
});
