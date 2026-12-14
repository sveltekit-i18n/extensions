import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { I18n } from '@sveltekit-i18n/base';
import { flushSync, hydrate, unmount } from 'svelte';
import type { Component } from 'svelte';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

import contentful from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Other from '../components/Other.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_BODY, ARTICLE_CS, CONFIG, CONTENTFUL, CONTENTFUL_HTML, TABLE, TABLE_BODY } from '../data';
import { entry, foreign, formatsOf, other } from '../format';
import { render } from '../render';
import { cell } from '../state.svelte';

type Table = Record<string, unknown>;

const setup = (options: Partial<Options> = {}, translations: Table = {}, config: Record<string, unknown> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    ...CONFIG,
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    ...config,
    extensions: [contentful({ onReport: (report) => reports.push(report), ...options })],
  });

  return { i18n, reports };
};

const shown = (i18n: { T: Component<any> }, props: Record<string, unknown>) => {
  const page = render(i18n, () => props);
  const markup = page.html();

  page.destroy();

  return markup;
};

const once = (document: unknown, options: Partial<Options> = {}, props: Record<string, unknown> = {}, config: Record<string, unknown> = {}) => {
  const { i18n, reports } = setup(options, { k: document }, config);

  return { html: shown(i18n, { key: 'k', ...props }), reports };
};

const mark = (type: string, rest: Table = {}) => ({ type, ...rest });
const text = (value: string, marks: unknown[] = []) => ({ nodeType: 'text', value, marks, data: {} });
const node = (nodeType: string, ...content: unknown[]) => ({ nodeType, data: {}, content });
const holding = (nodeType: string, data: Table, ...content: unknown[]) => ({ nodeType, data, content });
const doc = (...content: unknown[]) => ({ nodeType: 'document', data: {}, content });
const p = (...content: unknown[]) => node('paragraph', ...content);
const hyperlink = (uri: unknown, ...content: unknown[]) => holding('hyperlink', { uri }, ...content);
const target = (linkType: string, id: string) => ({ target: { sys: { id, type: 'Link', linkType } } });

const prosemirror = (value: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }] });

// What a component receives of its part: Svelte adds the children.
const fields = (props: Record<string, unknown>) => Object.fromEntries(Object.entries(props).filter(([name]) => name !== 'children' && name !== '$$slots'));

const nodesOf = (reports: Report[]) => reports.map(({ code, node: name }) => [code, name]);

const probe = () => {
  const seen: Record<string, unknown>[] = [];
  const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;

  return { seen, Probe };
};

describe('the extension', () => {
  it('adds `T` to the instance it receives and returns that instance', () => {
    const i18n = new I18n(CONFIG);
    const augmented = contentful({ onReport: null })(i18n);

    expect(augmented).toBe(i18n);
    expect(typeof augmented.T).toBe('function');
  });

  it('is harmless applied twice', () => {
    const extension = contentful({ onReport: null });
    const i18n = extension(new I18n(CONFIG));
    const { T } = i18n;

    expect(extension(i18n).T).toBe(T);
  });

  it('replaces a `T` it made, and refuses one another extension added', () => {
    const i18n = contentful({ onReport: null })(new I18n(CONFIG));

    expect(formatsOf(contentful({ onReport: null })(i18n))?.map(({ name }) => name)).toEqual(['contentful']);
    expect(() => contentful({ onReport: null })(Object.assign(new I18n(CONFIG), { T: Other }))).toThrow(TypeError);
  });

  it('refuses to be used without its options, or after the instance was replaced', () => {
    expect(() => (contentful as unknown as () => unknown)()).toThrow(/factory of the options/);
    expect(() => (contentful as unknown as (i18n: unknown) => unknown)(new I18n(CONFIG))).toThrow(/factory of the options/);
    expect(() => contentful({ onReport: null })({ instance: new I18n(CONFIG) } as never)).toThrow(/needs the instance itself/);
  });

  it('leaves `t` and the tables as they were', () => {
    const { i18n } = setup();

    expect(i18n.t('plain')).toBe('Hello!');
    expect(i18n.t('article.content.0.content.0.value', { name: 'Ann' })).toBe('Hi Ann');
    expect(i18n.rawTranslations.en.article).toBe(CONFIG.translations.en.article);
  });
});

describe('<T>', () => {
  it('renders a document, each text node through the parser', () => {
    const { i18n, reports } = setup();

    expect(shown(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(reports).toEqual([]);
  });

  it('renders a payload as text', () => {
    const { i18n } = setup();
    const page = render(i18n, () => ({ key: 'article', params: { name: '<img src=x onerror=alert(1)>' } }));

    expect(page.target.querySelector('img')).toBeNull();
    expect(page.target.querySelector('h2')?.textContent).toBe('Hi <img src=x onerror=alert(1)>');
    page.destroy();
  });

  it('hands each text node\'s own key and `args` to the parser, in the locale the document was read in', () => {
    const calls: unknown[][] = [];
    const { i18n } = setup({}, {}, {
      parser: { parse: (value: unknown, params: unknown[], locale: string, key: string) => (calls.push([value, params, locale, key]), String(value)) },
    });

    shown(i18n, { key: 'article', params: { name: 'Ann' }, args: [{ strict: true }], locale: 'cs' });

    expect(calls[0]).toEqual(['Ahoj {name}', [{ name: 'Ann' }, { strict: true }], 'cs', 'article.content.0.content.0.value']);
    expect(calls.map(([, , , key]) => key)).toEqual([
      'article.content.0.content.0.value',
      'article.content.1.content.0.value',
      'article.content.1.content.1.content.0.value',
      'article.content.1.content.2.value',
    ]);
  });

  it('renders in the locale it is given, however it is spelled', () => {
    const { i18n } = setup();

    expect(shown(i18n, { key: 'article', params: { name: 'Ann' }, locale: 'cs' })).toBe(ARTICLE_CS);
    expect(shown(i18n, { key: 'article', params: { name: 'Ann' }, locale: 'CS' })).toBe(ARTICLE_CS);
  });

  it('follows its props, the active locale and the loaded translations', async () => {
    const { i18n } = setup();
    const name = cell('Ann');
    const page = render(i18n, () => ({ key: 'article', params: { name: name.value } }));

    name.value = 'Bob';
    flushSync();
    expect(page.target.querySelector('h2')?.textContent).toBe('Hi Bob');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.target.querySelector('h2')?.textContent).toBe('Ahoj Bob');

    i18n.addTranslations({ cs: { article: doc(p(text('Nové {name}'))) } });
    flushSync();
    expect(page.html()).toBe('<p>Nové Bob</p>');
    page.destroy();
  });

  it('reads a document under a nested key and under a flat one', () => {
    const { i18n, reports } = setup({}, {
      page: { intro: doc(p(text('nested {name}'))) },
      'flat.intro': doc(p(text('flat {name}'))),
      mixed: { 'a.b': { c: { 'd.e': doc(p(text('mixed {name}'))) } } },
    });

    expect(shown(i18n, { key: 'page.intro', params: { name: 'Ann' } })).toBe('<p>nested Ann</p>');
    expect(shown(i18n, { key: 'flat.intro', params: { name: 'Ann' } })).toBe('<p>flat Ann</p>');
    expect(shown(i18n, { key: 'mixed.a.b.c.d.e', params: { name: 'Ann' } })).toBe('<p>mixed Ann</p>');
    expect(reports).toEqual([]);
  });

  it('renders a key that holds no document as the text `t` returns', () => {
    const { i18n, reports } = setup({}, { message: 'Hi <b>{name}</b>' });
    const page = render(i18n, () => ({ key: 'message', params: { name: 'Ann' } }));

    expect(page.target.textContent).toBe('Hi <b>Ann</b>');
    expect(page.target.querySelector('b')).toBeNull();
    expect(shown(i18n, { key: 'plain', locale: 'cs' })).toBe('Ahoj!');
    expect(shown(i18n, { key: 'missing' })).toBe('missing');
    expect(reports).toEqual([]);
    page.destroy();
  });

  it('renders nothing for a text node of empty text, and never asks the parser for it', () => {
    const parse = vi.fn((value: unknown) => String(value));
    const { i18n } = setup({}, { k: doc(p(text('', [mark('bold')]), text('a'))) }, { parser: { parse } });

    expect(shown(i18n, { key: 'k' })).toBe('<p>a</p>');
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('renders nothing for a document without content, or with an empty one', () => {
    expect(once({ nodeType: 'document', data: {} })).toEqual({ html: '', reports: [] });
    expect(once(doc())).toEqual({ html: '', reports: [] });
    expect(once(doc(p()))).toEqual({ html: '<p></p>', reports: [] });
  });

  it('takes for a document only the shape of one', () => {
    const not = [
      { nodeType: 'Document', content: [] },
      { nodeType: 'paragraph', content: [text('a')] },
      { nodeType: 'document', content: 'none' },
      { nodeType: 'document', content: null },
      { nodeType: 'document', content: { 0: p(text('a')) } },
      doc('a string'),
      doc({ content: [] }),
      doc({ nodeType: 7 }),
      doc(p(text('a')), null),
      doc(p({ nodeType: 'text' })),
      doc(p({ nodeType: 'text', value: 7 })),
      doc(p({ nodeType: 'paragraph', content: 'none' })),
      [doc(p(text('a')))],
    ];

    not.forEach((value) => expect(once(value).html).toBe('k'));
    expect(once(doc(p({ nodeType: 'text', value: 'bare' })))).toEqual({ html: '<p>bare</p>', reports: [] });
  });

  it('leaves a Slate, a Portable Text or a ProseMirror document to that format', () => {
    const slate = [{ type: 'paragraph', children: [{ type: 'text', text: 'a' }] }];
    const portable = [{ _type: 'block', children: [{ _type: 'span', text: 'a' }] }];

    expect(once(slate)).toEqual({ html: 'k', reports: [] });
    expect(once(portable)).toEqual({ html: 'k', reports: [] });
    expect(once(prosemirror('a'))).toEqual({ html: 'k', reports: [] });
  });

  it('leaves a value of both its own shape and ProseMirror\'s to ProseMirror', () => {
    const both = {
      type: 'doc',
      nodeType: 'document',
      content: [{ type: 'paragraph', nodeType: 'paragraph', content: [{ type: 'text', nodeType: 'text', text: 'ProseMirror', value: 'Contentful' }] }],
    };

    expect(once(both)).toEqual({ html: 'k', reports: [] });
  });

  it('takes no value that holds one node twice for a document, by the default `match` either', () => {
    const shared = text('a');
    const twice = p(text('b'));
    const { i18n, reports } = setup({}, { shared: doc(p(shared, shared)), twice: doc(twice, twice) }, { preprocess: 'none' });
    const composed = new I18n({
      ...CONFIG,
      preprocess: 'none',
      translations: { en: { shared: doc(p(shared, shared)) } },
      extensions: [other(), contentful({ onReport: null })] as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(shown(i18n, { key: 'shared' })).toBe('shared');
    expect(shown(i18n, { key: 'twice' })).toBe('twice');
    expect(shown(composed, { key: 'shared' })).toContain('data-format="other"');
    expect(reports).toEqual([]);
  });

  it('takes a node that refers to itself for no document', () => {
    const looped: { nodeType: string; content: unknown[] } = { nodeType: 'paragraph', content: [] };

    looped.content.push(looped);

    expect(once(doc(looped), { onReport: null }, {}, { preprocess: 'none' }).html).toBe('k');
  });
});

describe('the fallback locale', () => {
  const fallback = (en: Table, cs: Table) => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: { en, cs },
      extensions: [contentful({ onReport: (report) => reports.push(report) })],
    });

    return { i18n, reports };
  };

  it('renders a document the locale lacks, whole and with its own text', () => {
    const { i18n, reports } = setup({}, { only: doc(p(text('English {name}'))) }, { fallbackLocale: 'en' });

    expect(shown(i18n, { key: 'only', params: { name: 'Ann' }, locale: 'cs' })).toBe('<p>English Ann</p>');
    expect(reports).toEqual([]);
  });

  it('never mixes the locales of one document', () => {
    const { i18n, reports } = fallback({ k: doc(p(text('one'), text(' two'))) }, { k: doc(p(text('jedna'))) });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('<p>jedna</p>');
    expect(reports).toEqual([]);
  });

  it('renders the message the locale holds rather than a document of its fallback locale', () => {
    const { i18n, reports } = fallback(
      { k: doc(p(text('English'))), deep: { k: doc(p(text('English'))) } },
      { 'k': 'Jen text', 'deep.k': 'Hluboko' },
    );

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('Jen text');
    expect(shown(i18n, { key: 'deep.k', locale: 'cs' })).toBe('Hluboko');
    expect(shown(i18n, { key: 'k', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('ends the search at a locale that holds a Slate, a Portable Text or a ProseMirror document under the key', () => {
    const english = doc(p(text('English')));
    const { i18n, reports } = fallback(
      { slate: english, portable: english, prosemirror: english, empty: english, none: english },
      {
        slate: [{ type: 'paragraph', children: [{ type: 'text', text: 'Slate' }] }],
        portable: [{ _type: 'block', children: [{ _type: 'span', text: 'Portable Text' }] }],
        prosemirror: prosemirror('ProseMirror'),
        empty: { type: 'doc' },
        none: { nodeType: 'document', content: 'none' },
      },
    );

    expect(shown(i18n, { key: 'slate', locale: 'cs' })).toBe('slate');
    expect(shown(i18n, { key: 'portable', locale: 'cs' })).toBe('portable');
    expect(shown(i18n, { key: 'prosemirror', locale: 'cs' })).toBe('prosemirror');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
    expect(shown(i18n, { key: 'slate', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('goes on past a locale whose value under the key is too deep for any format to render', () => {
    const cited = (levels: number): unknown => (levels === 0 ? p(text('deep')) : node('blockquote', cited(levels - 1)));
    const bold = doc(p(text('x', Array.from({ length: 33 }, (_, index) => mark(`m${index}`)))));
    const span = (marks: number) => ({ _type: 'span', text: 'x', marks: Array.from({ length: marks }, (_, index) => `m${index}`) });
    const marked = [{ _type: 'block', children: [span(33)] }];
    const rising = Array.from({ length: 20 }, (_, index) => ({ _type: 'block', children: [span(0)], listItem: 'bullet', level: index + 1 }));
    const nested = (levels: number): unknown => (levels === 0 ? { text: 'deep' } : { type: 'quote', children: [nested(levels - 1)] });
    const quoted = (levels: number): unknown => (levels === 0
      ? { type: 'paragraph', content: [{ type: 'text', text: 'deep' }] }
      : { type: 'blockquote', content: [quoted(levels - 1)] });
    const strong = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: Array.from({ length: 33 }, (_, index) => ({ type: `m${index}` })) }] }] };
    const keys = ['cited', 'bold', 'marked', 'rising', 'nested', 'quoted', 'strong'];
    const { i18n, reports } = fallback(
      Object.fromEntries(keys.map((key) => [key, doc(p(text('English')))])),
      { cited: doc(cited(32)), bold, marked, rising, nested: [nested(33)], quoted: { type: 'doc', content: [quoted(32)] }, strong },
    );

    keys.forEach((key) => expect(shown(i18n, { key, locale: 'cs' })).toBe('<p>English</p>'));
    expect(reports).toEqual([]);
  });

  it('reads nothing of another locale without one', () => {
    const { i18n } = setup({}, { only: doc(p(text('English'))) });

    expect(shown(i18n, { key: 'only', locale: 'cs' })).toBe('only');
  });

  it('survives a core without `fallbackLocales`', () => {
    const i18n = new I18n({ ...CONFIG, fallbackLocale: 'en' });

    Object.defineProperty(i18n, 'fallbackLocales', { value: undefined });

    const augmented = contentful({ onReport: null })(i18n);

    expect(shown(augmented, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(shown(augmented, { key: 'missing', locale: 'cs' })).toBe('missing');
  });
});

describe('the vocabulary', () => {
  it('renders the blocks, the hyperlink and the marks of Contentful\'s rich text by default', () => {
    const { html, reports } = once(doc(
      ...[1, 2, 3, 4, 5, 6].map((level) => node(`heading-${level}`, text(`h${level}`))),
      p(text('p')),
      node('blockquote', p(text('q'))),
      node('unordered-list', node('list-item', p(text('b')))),
      node('ordered-list', node('list-item', p(text('o')))),
      node('hr'),
      p(
        text('a', [mark('bold')]),
        text('b', [mark('italic')]),
        text('c', [mark('underline')]),
        text('d', [mark('strikethrough')]),
        text('e', [mark('code')]),
        hyperlink('https://example.com', text('f')),
        text('g', [mark('subscript')]),
        text('h', [mark('superscript')]),
      ),
    ));

    expect(html).toBe('<h1>h1</h1><h2>h2</h2><h3>h3</h3><h4>h4</h4><h5>h5</h5><h6>h6</h6><p>p</p><blockquote><p>q</p></blockquote>'
      + '<ul><li><p>b</p></li></ul><ol><li><p>o</p></li></ol><hr>'
      + '<p><strong>a</strong><em>b</em><u>c</u><s>d</s><code>e</code><a href="https://example.com">f</a><sub>g</sub><sup>h</sup></p>');
    expect(reports).toEqual([]);
  });

  it('renders a document as the Content Delivery API returns it, and reports the references no entry renders', () => {
    const { html, reports } = once(CONTENTFUL);

    expect(html).toBe(CONTENTFUL_HTML);
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'entry-hyperlink'], ['node-unmapped', 'embedded-asset-block']]);
  });

  it('renders a heading of another level as the app\'s own', () => {
    const { html, reports } = once(doc(node('heading-7', text('x')), node('heading-0', text('y')), node('heading', text('z'))));
    const mapped = once(doc(node('heading-7', text('x'))), { components: { 'heading-7': 'h6' } });

    expect(html).toBe('xyz');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'heading-7'], ['node-unmapped', 'heading-0'], ['node-unmapped', 'heading']]);
    expect(mapped).toEqual({ html: '<h6>x</h6>', reports: [] });
  });

  it('reads a hyperlink\'s `uri` as its `href`, and leaves the rest of its data unread', () => {
    const { html, reports } = once(doc(
      p(holding('hyperlink', { uri: '/a', title: 'A', target: '_blank' }, text('a'))),
      p(holding('hyperlink', {}, text('b'))),
      p({ nodeType: 'hyperlink', content: [text('c')] }),
    ));

    expect(html).toBe('<p><a href="/a">a</a></p><p><a>b</a></p><p><a>c</a></p>');
    expect(reports).toEqual([]);
  });

  it('renders the rows of a table inside a body, and a cell\'s spans where they are more than one', () => {
    const cellOf = (nodeType: string, data: Table, value: string) => holding(nodeType, data, p(text(value)));
    const { html, reports } = once(doc(node(
      'table',
      node('table-row', cellOf('table-header-cell', { colspan: 2, rowspan: 1 }, 'a')),
      node('table-row', cellOf('table-cell', { colspan: 1, rowspan: 2 }, 'b'), cellOf('table-cell', {}, 'c')),
    )));

    expect(html).toBe('<table><tbody><tr><th colspan="2"><p>a</p></th></tr><tr><td rowspan="2"><p>b</p></td><td><p>c</p></td></tr></tbody></table>');
    expect(reports).toEqual([]);
  });

  it('leaves out a cell\'s span that is no whole number above one, as Contentful\'s renderer leaves out one that is no positive whole number', () => {
    const cellOf = (span: unknown) => holding('table-cell', { colspan: span, rowspan: span }, p(text('a')));
    const { html, reports } = once(doc(node(
      'table',
      node('table-row', ...[0, -2, 1.5, '2', '2 onclick', Infinity, Number.NaN, null, true, 3].map(cellOf)),
    )));

    expect(html).toBe(`<table><tbody><tr>${'<td><p>a</p></td>'.repeat(9)}<td colspan="3" rowspan="3"><p>a</p></td></tr></tbody></table>`);
    expect(reports).toEqual([]);
  });

  it('renders the content of what the defaults leave to the app, the references included, and reports it', () => {
    const { html, reports } = once(doc(
      p(
        text('a', [mark('highlight')]),
        holding('entry-hyperlink', target('Entry', 'e'), text('b')),
        holding('asset-hyperlink', target('Asset', 'a'), text('c')),
        holding('resource-hyperlink', { target: { sys: { type: 'ResourceLink', linkType: 'Contentful:Entry', urn: 'crn:a' } } }, text('d')),
        holding('embedded-entry-inline', target('Entry', 'i')),
        holding('embedded-resource-inline', { target: { sys: { type: 'ResourceLink', linkType: 'Contentful:Entry', urn: 'crn:b' } } }),
      ),
      holding('embedded-entry-block', target('Entry', 'b')),
      holding('embedded-asset-block', target('Asset', 'c')),
      holding('embedded-resource-block', { target: { sys: { type: 'ResourceLink', linkType: 'Contentful:Entry', urn: 'crn:c' } } }),
    ));

    expect(html).toBe('<p>abcd</p>');
    expect(nodesOf(reports)).toEqual([
      'highlight', 'entry-hyperlink', 'asset-hyperlink', 'resource-hyperlink', 'embedded-entry-inline', 'embedded-resource-inline',
      'embedded-entry-block', 'embedded-asset-block', 'embedded-resource-block',
    ].map((name) => ['node-unmapped', name]));
  });

  it('renders a reference under an entry of its name, which receives its `data`, and a mark of the app\'s own', () => {
    const { seen, Probe } = probe();
    const document = doc(
      holding('embedded-entry-block', target('Entry', 'card')),
      p(text('a ', [mark('highlight')]), holding('entry-hyperlink', target('Entry', 'team'), text('b'))),
      node('callout'),
    );
    const { html, reports } = once(document, { components: { 'embedded-entry-block': Probe, 'entry-hyperlink': Probe, 'callout': Probe, 'highlight': 'mark' } });

    expect(html).toBe('<p><mark>a </mark></p>');
    expect(seen.map(fields)).toEqual([{ data: target('Entry', 'card') }, { data: target('Entry', 'team') }, {}]);
    expect(reports).toEqual([]);
  });

  it('reads the app\'s own type by the app\'s layers alone, whatever the defaults render its name as', () => {
    const document = doc(
      node('heading1'),
      node('table-body'),
      node('bold'),
      p(text('a', [mark('paragraph')]), text('b', [mark('table-row')])),
    );
    const { html, reports } = once(document);
    const mapped = once(document, { components: { heading1: 'hr' }, marks: { paragraph: 'italic' } });

    expect(html).toBe('<p>ab</p>');
    expect(nodesOf(reports)).toEqual(['heading1', 'table-body', 'bold', 'paragraph', 'table-row'].map((name) => ['node-unmapped', name]));
    expect(mapped.html).toBe('<hr><p><em>a</em>b</p>');
    expect(mapped.reports.map(({ node: name }) => name)).toEqual(['table-body', 'bold', 'table-row']);
  });

  it('maps a node to a name by its data, and picks its props off it', () => {
    const { html, reports } = once(
      doc(
        p(holding('entry-hyperlink', target('Entry', 'about'), text('a')), text('b', [mark('highlight', { tone: 'warm' })])),
        node('heading-1', text('c')),
      ),
      {
        nodes: {
          'entry-hyperlink': (reference) => ({ name: 'hyperlink', props: { href: `/${String((reference.data as { target: { sys: { id: string } } }).target.sys.id)}` } }),
          'heading-1': 'heading-3',
        },
        marks: { highlight: (highlight) => ({ name: 'code', props: { title: String(highlight.tone) } }) },
      },
    );

    expect(html).toBe('<p><a href="/about">a</a><code title="warm">b</code></p><h3>c</h3>');
    expect(reports).toEqual([]);
  });

  it('maps a node by `nodes` and a mark by `marks`, `null` leaving its content in its place', () => {
    const { html, reports } = once(
      doc(p(text('a', [mark('bold'), mark('italic')])), node('unordered-list', node('list-item', p(text('b'))))),
      { nodes: { 'paragraph': null, 'unordered-list': 'ordered-list', 'list-item': null }, marks: { bold: 'italic', italic: null } },
    );

    expect(html).toBe('<em>a</em><ol>b</ol>');
    expect(reports).toEqual([]);
  });

  it('maps a mark by the marks alone, and a node by the nodes alone', () => {
    const { html, reports } = once(
      doc(p(text('x', [mark('bold')]))),
      { nodes: { bold: 'blockquote' }, marks: { paragraph: 'italic' } },
    );

    expect(html).toBe('<p><strong>x</strong></p>');
    expect(reports).toEqual([]);
  });

  it('reads a mapping that throws or names nothing as none, and reports it', () => {
    const { html, reports } = once(
      doc(node('a'), p(text('b'))),
      { nodes: { a: () => { throw new Error('no'); }, paragraph: (() => ({ props: {} })) as never } },
    );

    expect(html).toBe('b');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'a'], ['node-unmapped', 'paragraph']]);
  });

  it('takes no prototype member for a node, a mark or a field', () => {
    const { html, reports } = once(doc(
      node('constructor'),
      node('__proto__'),
      node('toString', text('a')),
      p(text('b', [mark('constructor'), mark('__proto__'), mark('toString')])),
      p({ nodeType: 'hyperlink', data: Object.create({ uri: '/a' }) as object, content: [text('c')] }),
      p({ nodeType: 'hyperlink', ...Object.create({ data: { uri: '/a' } }) as object, content: [text('d')] }),
      Object.assign(Object.create({ content: [text('inherited')] }) as object, { nodeType: 'paragraph' }),
    ));

    expect(html).toBe('a<p>b</p><p><a>c</a></p><p><a>d</a></p><p></p>');
    expect(reports.map(({ node: name }) => name)).toEqual(['constructor', '__proto__', 'toString', 'toString', '__proto__', 'constructor']);
    expect(Object.prototype).not.toHaveProperty('k');
  });

  it('lets a field of `data` named `__proto__` reach no prototype', () => {
    const { seen, Probe } = probe();
    const document = JSON.parse('{"nodeType":"document","data":{},"content":[{"nodeType":"callout","data":{"__proto__":{"polluted":true},"tone":"info"},"content":[]},{"nodeType":"paragraph","data":{},"content":[]}]}') as unknown;
    // The core dot-notates a table under `'full'`, which is not what is tested here.
    const { i18n } = setup({ components: { callout: Probe } }, { k: document }, { preprocess: 'none' });

    shown(i18n, { key: 'k' });

    expect(seen).toHaveLength(1);
    expect((seen[0].data as Table).tone).toBe('info');
    expect((seen[0].data as Table).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('reads no document under a prototype-named key', () => {
    const { i18n, reports } = setup();

    ['constructor', '__proto__', 'toString', 'article.constructor', 'article.content.constructor', 'constructor.prototype'].forEach((key) => {
      expect(shown(i18n, { key })).toBe(key);
    });
    expect(shown(i18n, { key: 'article', locale: '__proto__' })).toBe('article');
    expect(reports).toEqual([]);
  });
});

describe('marks', () => {
  it('renders the text nodes next to each other that share a mark inside one element of it', () => {
    const { html, reports } = once(doc(p(
      text('Read '),
      text('the ', [mark('bold')]),
      text('whole', [mark('bold'), mark('italic')]),
      text(' guide', [mark('bold')]),
      text('.'),
    )));

    expect(html).toBe('<p>Read <strong>the <em>whole</em> guide</strong>.</p>');
    expect(reports).toEqual([]);
  });

  it('takes two marks of one type for one, whatever else either holds', () => {
    expect(once(doc(p(text('a', [mark('bold')]), text('b', [mark('bold', { tone: 'x' })])))).html).toBe('<p><strong>ab</strong></p>');
    expect(once(doc(p(text('a', [mark('x', { tone: 'warm' })]), text('b', [mark('x')]))), { components: { x: 'mark' } }).html)
      .toBe('<p><mark>ab</mark></p>');
  });

  it('puts outermost the mark the most text nodes go on sharing, in whatever order a node names its marks', () => {
    const [bold, italic, code] = [mark('bold'), mark('italic'), mark('code')];

    expect(once(doc(p(text('a', [bold, italic]), text('b', [italic])))).html).toBe('<p><em><strong>a</strong>b</em></p>');
    expect(once(doc(p(text('a', [italic]), text('b', [bold, italic])))).html).toBe('<p><em>a<strong>b</strong></em></p>');
    expect(once(doc(p(text('a', [italic, bold]), text('b', [bold, italic]), text('c', [bold])))).html).toBe('<p><strong><em>ab</em>c</strong></p>');
    expect(once(doc(p(text('a', [bold, italic]), text('b', [code, italic]), text('c', [code])))).html)
      .toBe('<p><em><strong>a</strong><code>b</code></em><code>c</code></p>');
  });

  it('keeps a mark open while it continues, outside the marks a node opens inside it', () => {
    const [bold, italic] = [mark('bold'), mark('italic')];

    expect(once(doc(p(text('A', [bold]), text('B', [italic, bold]), text('C', [italic]), text('D', [italic])))).html)
      .toBe('<p><strong>A<em>B</em></strong><em>CD</em></p>');
  });

  it('keeps the marks of one node in the order it names them when they end together', () => {
    expect(once(doc(p(text('a', [mark('bold'), mark('italic'), mark('code')])))).html).toBe('<p><strong><em><code>a</code></em></strong></p>');
    expect(once(doc(p(text('a', [mark('code'), mark('italic'), mark('bold')])))).html).toBe('<p><code><em><strong>a</strong></em></code></p>');
  });

  it('reads a mark a node names twice as one, and no entry that is no mark', () => {
    expect(once(doc(p(text('a', [mark('bold'), mark('italic'), mark('bold')]), text('b', [mark('bold'), mark('bold')])))).html)
      .toBe('<p><strong><em>a</em>b</strong></p>');
    expect(once(doc(p(text('a', [mark('bold'), 7, null, 'italic', { name: 'italic' }, { type: 5 }])))).html).toBe('<p><strong>a</strong></p>');
    expect(once(doc(p({ nodeType: 'text', value: 'a', marks: 'bold' }))).html).toBe('<p>a</p>');
    expect(once(doc(p({ nodeType: 'text', value: 'a' }))).html).toBe('<p>a</p>');
  });

  it('merges nothing across nodes, nor across a node inside one', () => {
    expect(once(doc(p(text('a', [mark('bold')])), p(text('b', [mark('bold')])))).html).toBe('<p><strong>a</strong></p><p><strong>b</strong></p>');
    expect(once(doc(p(text('a', [mark('bold')]), hyperlink('/x', text('b', [mark('bold')])), text('c', [mark('bold')])))).html)
      .toBe('<p><strong>a</strong><a href="/x"><strong>b</strong></a><strong>c</strong></p>');
  });

  it('merges across a text node of empty text, which renders nothing', () => {
    expect(once(doc(p(text('a', [mark('bold')]), text('', [mark('bold')]), text('b', [mark('bold')])))).html).toBe('<p><strong>ab</strong></p>');
  });

  it('orders the marks of a node by the text nodes that have text, so one of no text ends no run', () => {
    const [bold, italic] = [mark('bold'), mark('italic')];

    expect(once(doc(p(text('a', [italic, bold]), text(''), text('b', [bold])))).html).toBe('<p><strong><em>a</em>b</strong></p>');
    expect(once(doc(p(text('a', [italic, bold]), text('', [italic]), text('b', [bold])))).html).toBe('<p><strong><em>a</em>b</strong></p>');
  });

  it('takes two marks for one when they render alike, under one name, whatever their types are', () => {
    expect(once(doc(p(text('a', [mark('bold')]), text('b', [mark('italic')]))), { marks: { bold: 'italic' } }).html).toBe('<p><em>ab</em></p>');
    expect(once(doc(p(text('a', [mark('bold'), mark('italic')]))), { marks: { bold: 'italic' } }).html).toBe('<p><em>a</em></p>');
  });

  it('compares what a mapping of the app reads off a mark: a string by its value, a list only as the very same one', () => {
    const tone = (node: unknown) => ({ name: 'x', props: { title: (node as { tone?: unknown }).tone } });
    const shared = ['x'];

    expect(once(doc(p(text('a', [mark('x', { tone: 'warm' })]), text('b', [mark('x', { tone: 'warm' })]), text('c', [mark('x', { tone: 'cold' })]))), { marks: { x: tone }, components: { x: 'span' } }).html)
      .toBe('<p><span title="warm">ab</span><span title="cold">c</span></p>');

    const classed = (node: unknown) => ({ name: 'x', props: { class: (node as { tone?: unknown }).tone } });
    const held = once(doc(p(text('a', [mark('x', { tone: shared })]), text('b', [mark('x', { tone: shared })]), text('c', [mark('x', { tone: ['x'] })]))), { marks: { x: classed }, components: { x: 'span' }, onReport: null }, {}, { preprocess: 'none' });

    expect(held.html.match(/<span/g)).toHaveLength(2);
  });

  it('reports a mark nothing maps once for the text nodes that share it', () => {
    const { html, reports } = once(doc(p(text('a', [mark('x'), mark('bold')]), text('b', [mark('x')]), text('c'), text('d', [mark('x')]))));

    expect(html).toBe('<p><strong>a</strong>bcd</p>');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'x'], ['node-unmapped', 'x']]);
  });

  it('keeps a mark whole beside the marks that render nothing', () => {
    const comment = (id: string) => mark('comment', { id });
    const two = (other: string) => doc(p(text('Z', [comment('c1')]), text('A', [comment('c2'), mark(other)]), text('B', [mark(other)])));
    const one = (other: string) => doc(p(text('Z', [comment('c1')]), text('A', [comment('c1'), mark(other)]), text('B', [mark(other)]), text('C', [mark(other), comment('c1')])));

    for (const options of [{ marks: { comment: null } }, { marks: { comment: () => null } }, { components: { comment: null } }]) {
      expect(once(two('bold'), options)).toEqual({ html: '<p>Z<strong>AB</strong></p>', reports: [] });
      expect(once(two('code'), options)).toEqual({ html: '<p>Z<code>AB</code></p>', reports: [] });
      expect(once(one('bold'), options)).toEqual({ html: '<p>Z<strong>ABC</strong></p>', reports: [] });
    }
  });

  it('keeps a mark whole beside a mark nothing maps, reported once for the text nodes that share it', () => {
    const { html, reports } = once(doc(p(text('Z', [mark('x')]), text('A', [mark('x'), mark('bold')]), text('B', [mark('bold')]), text('C', [mark('bold'), mark('x')]), text('D', [mark('x')]))));

    expect(html).toBe('<p>Z<strong>ABC</strong>D</p>');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'x'], ['node-unmapped', 'x']]);
  });

  it('takes the app\'s marks over the defaults', () => {
    const { html } = once(
      doc(p(text('x', [mark('bold'), mark('highlight'), mark('italic')]))),
      { marks: { highlight: 'mark', italic: null }, components: { mark: 'mark' } },
    );

    expect(html).toBe('<p><strong><mark>x</mark></strong></p>');
  });

  it('renders no mark a node other than text states', () => {
    expect(once(doc({ nodeType: 'paragraph', data: {}, marks: [mark('bold')], content: [text('a')] }))).toEqual({ html: '<p>a</p>', reports: [] });
  });
});

describe('the component map', () => {
  it('renders a name as another element or as a component, with the entry\'s props on top', () => {
    const { html } = once(
      doc(p(text('a '), hyperlink('/docs', text('docs')))),
      { components: { paragraph: 'div', hyperlink: { component: Link, props: { rel: 'noopener' } } } },
    );

    expect(html).toBe('<div>a <a data-link="" href="/docs" rel="noopener">docs</a></div>');
  });

  it('lets the usage outrank the config, and `null` unmap a name without a report', () => {
    const { html, reports } = once(
      doc(p(text('a', [mark('bold'), mark('italic')]))),
      { components: { bold: 'b', italic: 'i' } },
      { components: { bold: null, italic: 'em', paragraph: undefined } },
    );

    expect(html).toBe('<p><em>a</em></p>');
    expect(reports).toEqual([]);
  });

  it('hands a component the `data` of a node of the app\'s own, which a native element drops', () => {
    const document = doc(holding('embedded-entry-block', target('Entry', 'card')), p(text('a')));
    const native = once(document, { components: { 'embedded-entry-block': 'figure' } });
    const { seen, Probe } = probe();
    const component = once(document, { components: { 'embedded-entry-block': Probe } });

    expect(native.html).toBe('<figure></figure><p>a</p>');
    expect(native.reports.map(({ code, node: name, attribute }) => [code, name, attribute])).toEqual([['attribute-dropped', 'embedded-entry-block', 'data']]);
    expect(seen.map(fields)).toEqual([{ data: target('Entry', 'card') }]);
    expect(component.reports).toEqual([]);
  });

  it('hands a component of the app\'s own type its content as children', () => {
    const { seen, Probe } = probe();
    const { html, reports } = once(doc(holding('callout', { tone: 'info' }, p(text('a')))), { components: { callout: Probe } });

    // The probe renders no content.
    expect({ html, reports }).toEqual({ html: '', reports: [] });
    expect(seen.map(({ children, ...props }) => ({ content: typeof children, ...fields(props) }))).toEqual([{ content: 'function', data: { tone: 'info' } }]);
  });

  it('renders a void element without children', () => {
    expect(once(doc(node('rule', text('gone'))), { components: { rule: 'hr' } }).html).toBe('<hr>');
  });
});

describe('a URL from a document', () => {
  const linked = (uri: unknown) => doc(p(hyperlink(uri, text('a'))));

  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    '‮javascript:alert(1)',
  ])('is dropped and reported when its scheme is not allowed: %j', (url) => {
    const { html, reports } = once(linked(url));

    expect(html).toBe('<p><a>a</a></p>');
    expect(reports).toMatchObject([{ code: 'url-blocked', node: 'hyperlink', attribute: 'href' }]);
  });

  it.each(['/docs', '#top', 'https://example.com/a?b=c', 'mailto:a@example.com', 'tel:+420123', '../a'])('passes when relative or of an allowed scheme: %j', (url) => {
    const { html, reports } = once(linked(url));

    expect(html).toBe(`<p><a href="${url}">a</a></p>`);
    expect(reports).toEqual([]);
  });

  it('is checked on a component, and in a prop a mapping gives', () => {
    const component = once(linked('javascript:x'), { components: { hyperlink: Link } });
    const mapped = once(
      doc(p(holding('entry-hyperlink', target('Entry', 'e'), text('a')))),
      { nodes: { 'entry-hyperlink': () => ({ name: 'card', props: { href: 'javascript:x', src: 'javascript:y' } }) }, components: { card: Link } },
    );

    expect(component.html).toBe('<p><a data-link="">a</a></p>');
    expect(component.reports.map(({ code }) => code)).toEqual(['url-blocked']);
    expect(mapped.html).toBe('<p><a data-link="">a</a></p>');
    expect(mapped.reports.map(({ code, attribute }) => [code, attribute])).toEqual([['url-blocked', 'href'], ['url-blocked', 'src']]);
  });

  it('is dropped when it is no string, and left out when the hyperlink has none', () => {
    const object = once(linked({ toString: () => 'javascript:x' }), {}, {}, { preprocess: 'none' });
    const none = once(doc(p(holding('hyperlink', {}, text('a')))));

    expect(object.html).toBe('<p><a>a</a></p>');
    expect(object.reports.map(({ code }) => code)).toEqual(['url-blocked', 'text-raw']);
    expect(none).toEqual({ html: '<p><a>a</a></p>', reports: [] });
  });

  it('is never read through the parser', () => {
    const { html } = once(linked('/{name}'), {}, { params: { name: 'javascript:x' } });

    expect(html).toBe('<p><a href="/{name}">a</a></p>');
    expect(once(doc(p(hyperlink('/{name}', text('{name}')))), {}, { params: { name: 'javascript:x' } }).html).toBe('<p><a href="/{name}">javascript:x</a></p>');
  });
});

describe('nesting', () => {
  it('renders as text a document the map would render into markup that does not parse back', () => {
    const cases: [unknown, Partial<Options>][] = [
      [doc(p(hyperlink('/a', hyperlink('/b', text('a'))))), {}],
      [doc(p(text('a', [mark('bold')]))), { components: { bold: 'div' } }],
      [doc(node('unordered-list', node('list-item', p(text('a'))))), { nodes: { 'list-item': 'paragraph' } }],
      [doc(node('unordered-list', node('list-item', text('a')))), { nodes: { 'unordered-list': 'list-item' } }],
      [doc(p(text('a', [mark('x')]))), { components: { x: 'p' } }],
    ];

    cases.forEach(([document, options]) => {
      const { html, reports } = once(document, options);

      expect(html).toBe('a');
      expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    });
  });

  it('renders the text of blocks on lines of their own, and of text nodes as it runs', () => {
    const { html } = once(doc(p(text('Hello'), text(' you', [mark('bold'), mark('x')])), p(text('c')), p(text('d'))), { components: { x: 'div' } });

    expect(html).toBe('Hello you\nc\nd');
  });

  it('checks a component in the place of the element its name renders by default, and one of the app\'s own type in none', () => {
    const inside = once(doc(p(text('a', [mark('bold')]))), { components: { bold: 'div', paragraph: Link } });
    const own = once(doc(p(text('a'), node('embedded-entry-inline'))), { components: { 'embedded-entry-inline': Link } });

    expect(inside.html).toBe('a');
    expect(inside.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(own).toEqual({ html: '<p>a<a data-link=""></a></p>', reports: [] });
  });
});

describe('a document of hostile size', () => {
  const quiet = { onReport: null };
  const raw = { preprocess: 'none' };
  const nested = (count: number) => {
    let inner: unknown = p(text('x'));

    for (let index = 0; index < count; index += 1) inner = node('blockquote', inner);

    return doc(inner);
  };
  const marks = (count: number) => Array.from({ length: count }, (_, index) => mark(`m${index}`));
  const marked = (count: number) => doc(p(text('x', marks(count))));

  it('renders at most 32 elements deep, the nodes, the body of a table and the marks counted', () => {
    const tabled = (count: number) => doc(node('table', node('table-row', node('table-cell', p(text('x', marks(count)))))));

    expect(once(nested(31), quiet).html).toBe(`${'<blockquote>'.repeat(31)}<p>x</p>${'</blockquote>'.repeat(31)}`);
    expect(once(nested(32), quiet).html).toBe('k');
    expect(once(marked(31), quiet).html).toBe('<p>x</p>');
    expect(once(marked(32), quiet).html).toBe('k');
    expect(once(doc(node('blockquote', p(text('x', marks(30))))), quiet).html).toBe('<blockquote><p>x</p></blockquote>');
    expect(once(doc(node('blockquote', p(text('x', marks(31))))), quiet).html).toBe('k');
    expect(once(tabled(27), quiet).html).toBe('<table><tbody><tr><td><p>x</p></td></tr></tbody></table>');
    expect(once(tabled(28), quiet).html).toBe('k');
  });

  it('takes a document nested 10,000 deep, or a text node of 10,000 marks, for none, without recursing over them', () => {
    expect(once(nested(10_000), quiet, {}, raw).html).toBe('k');
    expect(once(marked(10_000), quiet).html).toBe('k');
  });

  it('renders one mark a text node names 10,000 times', () => {
    expect(once(doc(p(text('x', Array.from({ length: 10_000 }, () => mark('bold')))))).html).toBe('<p><strong>x</strong></p>');
  });
});

describe('a catalogue the core did not dot-notate', () => {
  const RAW = '<h2>Hi {name}</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>';

  it.each(['none', 'preserveArrays'])('renders the text of a document as it is, with one report, under `preprocess: %j`', (preprocess) => {
    const { i18n, reports } = setup({}, {}, { preprocess });

    expect(shown(i18n, { key: 'article', params: { name: 'Ann' } })).toBe(RAW);
    expect(reports.map(({ code }) => code)).toEqual(['text-raw']);
  });
});

describe('hydration', () => {
  it.each([
    ['article', ARTICLE_BODY, ARTICLE, 'h2'],
    ['table', TABLE_BODY, TABLE, 'tbody'],
  ])('takes over the markup the server rendered of %j, without a mismatch', (key, body, markup, element) => {
    const { i18n, reports } = setup();
    const target = document.createElement('div');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    target.innerHTML = body;

    const before = target.querySelector(element);
    const component = hydrate(Page, { target, props: { i18n, props: { key, params: { name: 'Ann' } } } });

    flushSync();

    expect(warn).not.toHaveBeenCalled();
    expect(target.querySelector(element)).toBe(before);
    expect(target.innerHTML.replace(/<!--[^>]*-->/g, '')).toBe(markup);
    expect(reports).toEqual([]);
    warn.mockRestore();
    void unmount(component);
  });
});

describe('reports', () => {
  const unknown = doc(p(text('a', [mark('x')])));

  it('survive a channel that throws', () => {
    expect(once(unknown, { onReport: () => { throw new Error('no'); } }).html).toBe('<p>a</p>');
  });

  it('reach a channel that writes state', () => {
    const seen = cell(0);
    const { html } = once(unknown, { onReport: () => { seen.value += 1; } });

    expect(html).toBe('<p>a</p>');
    expect(seen.value).toBe(1);
  });

  it('go nowhere with `onReport: null`', () => {
    expect(once(unknown, { onReport: null }).html).toBe('<p>a</p>');
  });

  it('name the locale the document was read in', () => {
    const { i18n, reports } = setup({}, { k: unknown }, { fallbackLocale: 'en' });

    shown(i18n, { key: 'k', locale: 'cs' });

    expect(reports).toMatchObject([{ code: 'node-unmapped', key: 'k', locale: 'en' }]);
  });
});

describe('composition', () => {
  type Composed = I18n & { T: Component<any> };

  // The pipe as an app types it is asserted in `types/props.ts`.
  const pipe = (extensions: unknown[], translations: Table = {}) => new I18n({
    ...CONFIG,
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    extensions: extensions as never,
  }) as unknown as Composed;

  const ANN = { key: 'article', params: { name: 'Ann' } };

  it('takes the keys that hold a document, anywhere in the pipe', () => {
    const first = pipe([contentful({ onReport: null }), other(['plain'])]);
    const last = pipe([other(), contentful({ onReport: null })]);
    const middle = pipe([other(), contentful({ onReport: null }), other(['plain'], 'third')]);

    [first, last, middle].forEach((i18n) => expect(shown(i18n, ANN)).toBe(ARTICLE));
    expect(shown(first, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(last, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(middle, { key: 'plain' })).toBe('<span data-format="third">Hello!</span>');
    expect(shown(middle, { key: 'missing' })).toBe('<span data-format="other">missing</span>');
  });

  it('leaves a document to a format applied after it that takes its key', () => {
    const i18n = pipe([contentful({ onReport: null }), other(['article'])]);

    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
  });

  it('renders as the first format a message no format takes, as text', () => {
    const i18n = pipe([contentful({ onReport: null }), other(['x'])]);

    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
  });

  it('takes the keys of a stated `match` alone, and reports one that holds no document', () => {
    const reports: Report[] = [];
    const i18n = pipe([other(), contentful({ onReport: (report) => reports.push(report), match: [/^docs\./, 'plain'] })], {
      'docs.a': doc(p(text('a'))),
    });

    expect(shown(i18n, { key: 'docs.a' })).toBe('<p>a</p>');
    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
    expect(reports).toEqual([]);
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
    expect(reports).toMatchObject([{ code: 'document-missing', key: 'plain', locale: 'en' }]);
  });

  it('chooses again as the active locale and the tables change', async () => {
    const i18n = pipe([other(), contentful({ onReport: null })]);
    const page = render(i18n, () => ({ key: 'late' }));

    expect(page.html()).toBe('<span data-format="other">late</span>');

    i18n.addTranslations({ en: { late: doc(p(text('now'))) } });
    flushSync();
    expect(page.html()).toBe('<p>now</p>');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.html()).toBe('<span data-format="other">late</span>');
    page.destroy();
  });

  it('composes with the formats of a `T` another copy of a package made, replacing its own where it stands', () => {
    const i18n = pipe([foreign([entry('html'), entry('contentful', () => true), entry('markdown', (_, { key }) => key === 'plain')]), contentful({ onReport: null })]);

    expect(formatsOf(i18n)?.map(({ name }) => name)).toEqual(['html', 'contentful', 'markdown']);
    expect(shown(i18n, ANN)).toBe(ARTICLE);
    expect(shown(i18n, { key: 'plain' })).toBe('<span data-format="markdown">Hello!</span>');
    expect(shown(i18n, { key: 'missing' })).toBe('<span data-format="html">missing</span>');
  });

  it('refuses a `match` that is no list, or holds an entry that is no matcher', () => {
    expect(() => contentful({ onReport: null, match: 'article' as never })).toThrow(TypeError);
    expect(() => contentful({ onReport: null, match: [1] as never })).toThrow(/contentful's `match`/);
  });

  it('shares no state between instances', () => {
    const extension = contentful({ onReport: null });
    const one = extension(new I18n(CONFIG));
    const two = extension(new I18n({ ...CONFIG, initLocale: 'cs' }));

    expect(shown(one, ANN)).toBe(ARTICLE);
    expect(shown(two, ANN)).toBe(ARTICLE_CS);
  });
});

describe('the README', () => {
  type Loader = (locale: string) => { loader: () => Promise<{ body: { content: { data: { target: unknown } }[] } }> };

  /** The README's `loader`, evaluated against a Content Delivery API that answers `response`. */
  const readmeLoader = (response: unknown) => {
    const readme = readFileSync(join(import.meta.dirname, '../../README.md'), 'utf8').replace(/\r\n/g, '\n');
    const block = /```ts\n((?:(?!```)[\s\S])*?const loader = \(locale: string\)[\s\S]*?)```/.exec(readme)?.[1] ?? '';
    const source = /const loader = [\s\S]*?\n\}\);\n/.exec(block)?.[0] ?? '';
    const { outputText } = ts.transpileModule(`${source}return loader;`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } });
    const fetch = () => Promise.resolve({ json: () => Promise.resolve(response) });

    return runInNewContext(`(() => {${outputText}})()`, { fetch, space: 'space', token: 'token', URLSearchParams }) as Loader;
  };

  it('resolves a link by its type and id in the loader it shows, so an entry and an asset of one id stay apart', async () => {
    const link = (linkType: string) => ({ nodeType: `embedded-${linkType.toLowerCase()}-block`, data: { target: { sys: { type: 'Link', linkType, id: 'shared' } } }, content: [] });
    const entryItem = { sys: { type: 'Entry', id: 'shared' }, fields: { title: 'entry' } };
    const assetItem = { sys: { type: 'Asset', id: 'shared' }, fields: { title: 'asset' } };
    const loader = readmeLoader({
      items: [{ fields: { body: { nodeType: 'document', data: {}, content: [link('Entry'), link('Asset')] } } }],
      includes: { Entry: [entryItem], Asset: [assetItem] },
    });

    const { body } = await loader('en-US').loader();

    expect(body.content.map(({ data }) => data.target)).toEqual([entryItem, assetItem]);
  });
});
