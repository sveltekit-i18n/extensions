import { I18n } from '@sveltekit-i18n/base';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';

import portableText from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_BODY, ARTICLE_CS, CONFIG } from '../data';
import { other } from '../format';

// Svelte's hydration anchors are comments; what is asserted is the markup around them.
const bodyOf = (i18n: unknown, props: Record<string, unknown>) => render(Page, { props: { i18n: i18n as { T: Component<any> }, props } }).body.replace(/<!--[^>]*-->/g, '');

const span = (text: string, marks: string[] = []) => ({ _type: 'span', text, marks });
const block = (...children: unknown[]) => ({ _type: 'block', style: 'normal', children });

const ssr = (props: Record<string, unknown>, options: Partial<Options> = {}, translations: Record<string, unknown> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    ...CONFIG,
    fallbackLocale: 'en',
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    extensions: [portableText({ onReport: (report) => reports.push(report), ...options })],
  });

  return { body: bodyOf(i18n, props), reports };
};

describe('<T> on the server', () => {
  it('renders a document, each text leaf through the parser', () => {
    const { body, reports } = ssr({ key: 'article', params: { name: '<i>Ann</i>' } });

    expect(body).toBe(ARTICLE.replace('Ann', '&lt;i>Ann&lt;/i>'));
    expect(reports).toEqual([]);
  });

  it('renders the markup the client spec hydrates', () => {
    const i18n = new I18n({ ...CONFIG, extensions: [portableText({ onReport: null })] });

    expect(render(Page, { props: { i18n, props: { key: 'article', params: { name: 'Ann' } } } }).body).toBe(ARTICLE_BODY);
  });

  it('renders in the locale it is given, and in its fallback locale', () => {
    const only = { only: [block(span('English'))] };

    expect(ssr({ key: 'article', params: { name: 'Ann' }, locale: 'cs' }).body).toBe(ARTICLE_CS);
    expect(ssr({ key: 'only', locale: 'cs' }, {}, only).body).toBe('<p>English</p>');
  });

  it('renders the entries of the map', () => {
    const { body } = ssr({ key: 'article', params: { name: 'Ann' } }, { components: { link: { component: Link, props: { rel: 'noopener' } }, strong: null } });

    expect(body).toBe('<h2>Hi Ann</h2><p>Read <a data-link="" href="/docs" rel="noopener">the docs</a>.</p>');
  });

  it('reports on the server too', () => {
    const { body, reports } = ssr({ key: 'k' }, {}, {
      k: [
        { _type: 'x' },
        { ...block(span('b', ['l'])), markDefs: [{ _type: 'link', _key: 'l', href: 'javascript:x' }] },
      ],
    });

    expect(body).toBe('<p><a>b</a></p>');
    expect(reports.map(({ code }) => code)).toEqual(['node-unmapped', 'url-blocked']);
  });

  it('renders as text a document that would not hydrate', () => {
    const { body, reports } = ssr({ key: 'k' }, { components: { 'list-item': 'p', 'bullet': 'p' } }, {
      k: [{ ...block(span('a')), listItem: 'bullet' }],
    });

    expect(body).toBe('a');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });

  it('renders with the format a `T` of several formats chooses', () => {
    const i18n = new I18n({ ...CONFIG, extensions: [other(), portableText({ onReport: null })] as never });

    expect(bodyOf(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(bodyOf(i18n, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
  });
});

describe('a document of hostile size on the server', () => {
  const count = (body: string, tag: string) => body.split(tag).length - 1;

  it('renders 10,000 items of one level, whatever it states, as one list', () => {
    const { body } = ssr({ key: 'k' }, { onReport: null }, { k: Array.from({ length: 10_000 }, () => ({ ...block(span('x')), listItem: 'bullet', level: 1e9 })) });

    expect([count(body, '<ul>'), count(body, '<li>x</li>')]).toEqual([1, 10_000]);
  });

  it('renders 10,000 spans that share a mark inside one element of it', () => {
    const { body } = ssr({ key: 'k' }, { onReport: null }, { k: [block(...Array.from({ length: 10_000 }, (_, index) => span('x', index % 2 === 0 ? ['strong'] : ['strong', 'em'])))] });

    expect([count(body, '<strong>'), count(body, '<em>x</em>')]).toEqual([1, 5_000]);
  });

  it('takes 10,000 items of rising level, or a span of 10,000 marks, for no document', () => {
    const rising = Array.from({ length: 10_000 }, (_, index) => ({ ...block(span('x')), listItem: 'bullet', level: index + 1 }));
    const marked = [block(span('x', Array.from({ length: 10_000 }, (_, index) => `m${index}`)))];

    expect(ssr({ key: 'k' }, { onReport: null }, { k: rising }).body).toBe('k');
    expect(ssr({ key: 'k' }, { onReport: null }, { k: marked }).body).toBe('k');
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
