import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import contentful from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_BODY, ARTICLE_CS, CONFIG, TABLE, TABLE_BODY } from '../data';
import { other } from '../format';

// Svelte's hydration anchors are comments; what is asserted is the markup around them.
const bodyOf = (i18n: unknown, props: Record<string, unknown>) => render(Page, { props: { i18n: i18n as { T: Component<any> }, props } }).body.replace(/<!--[^>]*-->/g, '');

const text = (value: string, marks: unknown[] = []) => ({ nodeType: 'text', value, marks, data: {} });
const node = (nodeType: string, ...content: unknown[]) => ({ nodeType, data: {}, content });
const doc = (...content: unknown[]) => ({ nodeType: 'document', data: {}, content });
const p = (...content: unknown[]) => node('paragraph', ...content);

const ssr = (props: Record<string, unknown>, options: Partial<Options> = {}, translations: Record<string, unknown> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    ...CONFIG,
    fallbackLocale: 'en',
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    extensions: [contentful({ onReport: (report) => reports.push(report), ...options })],
  });

  return { body: bodyOf(i18n, props), reports };
};

describe('<T> on the server', () => {
  it('renders a document, each text leaf through the parser', () => {
    const { body, reports } = ssr({ key: 'article', params: { name: '<i>Ann</i>' } });

    expect(body).toBe(ARTICLE.replace('Ann', '&lt;i>Ann&lt;/i>'));
    expect(reports).toEqual([]);
  });

  it('renders the markup the client spec hydrates, the rows of a table inside a body', () => {
    const i18n = new I18n({ ...CONFIG, extensions: [contentful({ onReport: null })] });

    expect(render(Page, { props: { i18n, props: { key: 'article', params: { name: 'Ann' } } } }).body).toBe(ARTICLE_BODY);
    expect(render(Page, { props: { i18n, props: { key: 'table', params: { name: 'Ann' } } } }).body).toBe(TABLE_BODY);
    expect(bodyOf(i18n, { key: 'table', params: { name: 'Ann' } })).toBe(TABLE);
  });

  it('renders in the locale it is given, and in its fallback locale', () => {
    const only = { only: doc(p(text('English'))) };

    expect(ssr({ key: 'article', params: { name: 'Ann' }, locale: 'cs' }).body).toBe(ARTICLE_CS);
    expect(ssr({ key: 'only', locale: 'cs' }, {}, only).body).toBe('<p>English</p>');
  });

  it('renders the entries of the map', () => {
    const { body } = ssr({ key: 'article', params: { name: 'Ann' } }, { components: { hyperlink: { component: Link, props: { rel: 'noopener' } }, bold: null } });

    expect(body).toBe('<h2>Hi Ann</h2><p>Read <a data-link="" href="/docs" rel="noopener">the docs</a>.</p>');
  });

  it('reports on the server too', () => {
    const { body, reports } = ssr({ key: 'k' }, {}, {
      k: doc(node('x'), p({ nodeType: 'hyperlink', data: { uri: 'javascript:x' }, content: [text('b')] })),
    });

    expect(body).toBe('<p><a>b</a></p>');
    expect(reports.map(({ code }) => code)).toEqual(['node-unmapped', 'url-blocked']);
  });

  it('renders as text a document that would not hydrate', () => {
    const { body, reports } = ssr({ key: 'k' }, { components: { 'list-item': 'p', 'unordered-list': 'p' } }, {
      k: doc(node('unordered-list', node('list-item', text('a')))),
    });

    expect(body).toBe('a');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });

  it('renders with the format a `T` of several formats chooses', () => {
    const i18n = new I18n({ ...CONFIG, extensions: [other(), contentful({ onReport: null })] as never });

    expect(bodyOf(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(bodyOf(i18n, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
  });
});

describe('a document of hostile size on the server', () => {
  const count = (body: string, tag: string) => body.split(tag).length - 1;
  const bold = { type: 'bold' };
  const italic = { type: 'italic' };

  it('renders 10,000 text nodes that share a mark inside one element of it', () => {
    const { body } = ssr({ key: 'k' }, { onReport: null }, { k: doc({ nodeType: 'paragraph', data: {}, content: Array.from({ length: 10_000 }, (_, index) => text('x', index % 2 === 0 ? [bold] : [{ type: 'bold' }, italic])) }) });

    expect([count(body, '<strong>'), count(body, '<em>x</em>')]).toEqual([1, 5_000]);
  });

  it('renders 10,000 list items of one list', () => {
    const { body } = ssr({ key: 'k' }, { onReport: null }, { k: doc({ nodeType: 'unordered-list', data: {}, content: Array.from({ length: 10_000 }, () => node('list-item', p(text('x')))) }) });

    expect([count(body, '<ul>'), count(body, '<li><p>x</p></li>')]).toEqual([1, 10_000]);
  });

  it('takes a text node of 10,000 marks, or a document nested past 32 levels, for no document', () => {
    let nested: unknown = p(text('x'));

    for (let index = 0; index < 33; index += 1) nested = node('blockquote', nested);

    expect(ssr({ key: 'k' }, { onReport: null }, { k: doc(p(text('x', Array.from({ length: 10_000 }, (_, index) => ({ type: `m${index}` }))))) }).body).toBe('k');
    expect(ssr({ key: 'k' }, { onReport: null }, { k: doc(nested) }).body).toBe('k');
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
