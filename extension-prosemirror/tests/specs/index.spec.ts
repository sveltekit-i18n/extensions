import { runInNewContext } from 'node:vm';

import { I18n } from '@sveltekit-i18n/base';
import { flushSync, hydrate, unmount } from 'svelte';
import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';

import prosemirror from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Other from '../components/Other.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_BODY, ARTICLE_CS, CONFIG, STORYBLOK, STORYBLOK_HTML, TABLE, TABLE_BODY, TIPTAP, TIPTAP_HTML } from '../data';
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
    extensions: [prosemirror({ onReport: (report) => reports.push(report), ...options })],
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

const text = (value: string, marks: unknown[] = []) => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
const node = (type: string, ...content: unknown[]) => ({ type, content });
const attributed = (type: string, attrs: Record<string, unknown>, ...content: unknown[]) => ({ type, attrs, ...(content.length > 0 ? { content } : {}) });
const doc = (...content: unknown[]) => ({ type: 'doc', content });
const p = (...content: unknown[]) => node('paragraph', ...content);
const mark = (type: string, attrs?: Record<string, unknown>) => ({ type, ...(attrs === undefined ? {} : { attrs }) });
const link = (href: unknown, attrs: Record<string, unknown> = {}) => mark('link', { href, ...attrs });

// What a component receives of its part: Svelte adds the children.
const fields = (props: Record<string, unknown>) => Object.fromEntries(Object.entries(props).filter(([name]) => name !== 'children' && name !== '$$slots'));

const nodesOf = (reports: Report[]) => reports.map(({ code, node: name }) => [code, name]);

describe('the extension', () => {
  it('adds `T` to the instance it receives and returns that instance', () => {
    const i18n = new I18n(CONFIG);
    const augmented = prosemirror({ onReport: null })(i18n);

    expect(augmented).toBe(i18n);
    expect(typeof augmented.T).toBe('function');
  });

  it('is harmless applied twice', () => {
    const extension = prosemirror({ onReport: null });
    const i18n = extension(new I18n(CONFIG));
    const { T } = i18n;

    expect(extension(i18n).T).toBe(T);
  });

  it('replaces a `T` it made, and refuses one another extension added', () => {
    const i18n = prosemirror({ onReport: null })(new I18n(CONFIG));

    expect(formatsOf(prosemirror({ onReport: null })(i18n))?.map(({ name }) => name)).toEqual(['prosemirror']);
    expect(() => prosemirror({ onReport: null })(Object.assign(new I18n(CONFIG), { T: Other }))).toThrow(TypeError);
  });

  it('refuses to be used without its options, or after the instance was replaced', () => {
    expect(() => (prosemirror as unknown as () => unknown)()).toThrow(/factory of the options/);
    expect(() => (prosemirror as unknown as (i18n: unknown) => unknown)(new I18n(CONFIG))).toThrow(/factory of the options/);
    expect(() => prosemirror({ onReport: null })({ instance: new I18n(CONFIG) } as never)).toThrow(/needs the instance itself/);
  });

  it('leaves `t` and the tables as they were', () => {
    const { i18n } = setup();

    expect(i18n.t('plain')).toBe('Hello!');
    expect(i18n.t('article.content.0.content.0.text', { name: 'Ann' })).toBe('Hi Ann');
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

    expect(calls[0]).toEqual(['Ahoj {name}', [{ name: 'Ann' }, { strict: true }], 'cs', 'article.content.0.content.0.text']);
    expect(calls.map(([, , , key]) => key)).toEqual([
      'article.content.0.content.0.text',
      'article.content.1.content.0.text',
      'article.content.1.content.1.text',
      'article.content.1.content.2.text',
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
    expect(once({ type: 'doc' })).toEqual({ html: '', reports: [] });
    expect(once(doc())).toEqual({ html: '', reports: [] });
    expect(once(doc(p()))).toEqual({ html: '<p></p>', reports: [] });
  });

  it('takes for a document only the shape of one', () => {
    const not = [
      { type: 'Doc', content: [] },
      { type: 'paragraph', content: [text('a')] },
      { type: 'doc', content: 'none' },
      { type: 'doc', content: null },
      { type: 'doc', content: { 0: p(text('a')) } },
      doc('a string'),
      doc({ content: [] }),
      doc({ type: 7 }),
      doc(p(text('a')), null),
      doc(p({ type: 'text' })),
      doc(p({ type: 'text', text: 7 })),
      doc(p({ type: 'paragraph', content: 'none' })),
      [doc(p(text('a')))],
    ];

    not.forEach((value) => expect(once(value).html).toBe('k'));
    expect(once(doc(p({ type: 'text', text: 'bare' })))).toEqual({ html: '<p>bare</p>', reports: [] });
  });

  it('leaves a Slate, a Portable Text or a Contentful document to that format', () => {
    const slate = [{ type: 'paragraph', children: [{ type: 'text', text: 'a' }] }];
    const portable = [{ _type: 'block', children: [{ _type: 'span', text: 'a' }] }];
    const contentful = { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'a', marks: [], data: {} }] }] };

    expect(once(slate)).toEqual({ html: 'k', reports: [] });
    expect(once(portable)).toEqual({ html: 'k', reports: [] });
    expect(once(contentful)).toEqual({ html: 'k', reports: [] });
  });

  it('takes a value of both its own shape and Contentful\'s for its own', () => {
    const both = {
      type: 'doc',
      nodeType: 'document',
      content: [{ type: 'paragraph', nodeType: 'paragraph', content: [{ type: 'text', nodeType: 'text', text: 'ProseMirror', value: 'Contentful' }] }],
    };

    expect(once(both)).toEqual({ html: '<p>ProseMirror</p>', reports: [] });
  });

  it('takes no value that holds one node twice for a document, by the default `match` either', () => {
    const shared = text('a');
    const twice = p(text('b'));
    const { i18n, reports } = setup({}, { shared: doc(p(shared, shared)), twice: doc(twice, twice) }, { preprocess: 'none' });
    const composed = new I18n({
      ...CONFIG,
      preprocess: 'none',
      translations: { en: { shared: doc(p(shared, shared)) } },
      extensions: [other(), prosemirror({ onReport: null })] as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(shown(i18n, { key: 'shared' })).toBe('shared');
    expect(shown(i18n, { key: 'twice' })).toBe('twice');
    expect(shown(composed, { key: 'shared' })).toContain('data-format="other"');
    expect(reports).toEqual([]);
  });

  it('takes a node that refers to itself for no document', () => {
    const looped: { type: string; content: unknown[] } = { type: 'paragraph', content: [] };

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
      extensions: [prosemirror({ onReport: (report) => reports.push(report) })],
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

  it('ends the search at a locale that holds a Slate, a Portable Text or a Contentful document under the key', () => {
    const english = doc(p(text('English')));
    const { i18n, reports } = fallback(
      { slate: english, portable: english, contentful: english, empty: english, none: english },
      {
        slate: [{ type: 'paragraph', children: [{ type: 'text', text: 'Slate' }] }],
        portable: [{ _type: 'block', children: [{ _type: 'span', text: 'Portable Text' }] }],
        contentful: { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'Contentful', marks: [], data: {} }] }] },
        empty: { nodeType: 'document', data: {} },
        none: { type: 'doc', content: 'none' },
      },
    );

    expect(shown(i18n, { key: 'slate', locale: 'cs' })).toBe('slate');
    expect(shown(i18n, { key: 'portable', locale: 'cs' })).toBe('portable');
    expect(shown(i18n, { key: 'contentful', locale: 'cs' })).toBe('contentful');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
    expect(shown(i18n, { key: 'slate', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('goes on past a locale whose value under the key is too deep for any format to render', () => {
    const quoted = (levels: number): unknown => (levels === 0 ? p(text('deep')) : node('blockquote', quoted(levels - 1)));
    const strong = doc(p(text('x', Array.from({ length: 33 }, (_, index) => mark(`m${index}`)))));
    const span = (marks: number) => ({ _type: 'span', text: 'x', marks: Array.from({ length: marks }, (_, index) => `m${index}`) });
    const marked = [{ _type: 'block', children: [span(33)] }];
    const rising = Array.from({ length: 20 }, (_, index) => ({ _type: 'block', children: [span(0)], listItem: 'bullet', level: index + 1 }));
    const nested = (levels: number): unknown => (levels === 0 ? { text: 'deep' } : { type: 'quote', children: [nested(levels - 1)] });
    const cited = (levels: number): unknown => (levels === 0
      ? { nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'deep', marks: [], data: {} }] }
      : { nodeType: 'blockquote', data: {}, content: [cited(levels - 1)] });
    const bold = { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'x', marks: Array.from({ length: 33 }, (_, index) => ({ type: `m${index}` })), data: {} }] }] };
    const keys = ['quoted', 'strong', 'marked', 'rising', 'nested', 'cited', 'bold'];
    const { i18n, reports } = fallback(
      Object.fromEntries(keys.map((key) => [key, doc(p(text('English')))])),
      { quoted: doc(quoted(32)), strong, marked, rising, nested: [nested(33)], cited: { nodeType: 'document', data: {}, content: [cited(32)] }, bold },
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

    const augmented = prosemirror({ onReport: null })(i18n);

    expect(shown(augmented, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(shown(augmented, { key: 'missing', locale: 'cs' })).toBe('missing');
  });
});

describe('the vocabulary', () => {
  it('renders the nodes and marks of Tiptap\'s StarterKit, Link, Image and Table by default', () => {
    const { html, reports } = once(doc(
      ...[1, 2, 3, 4, 5, 6].map((level) => attributed('heading', { level }, text(`h${level}`))),
      p(text('p')),
      node('blockquote', p(text('q'))),
      node('bulletList', node('listItem', p(text('b')))),
      attributed('orderedList', { start: 1 }, node('listItem', p(text('o')))),
      attributed('orderedList', { start: 3 }, node('listItem', p(text('t')))),
      attributed('codeBlock', { language: 'js' }, text('c')),
      { type: 'horizontalRule' },
      p(text('a'), { type: 'hardBreak' }, text('b')),
      attributed('image', { src: '/a.png', alt: 'A', title: 'T' }),
      p(
        text('a', [mark('bold')]),
        text('b', [mark('italic')]),
        text('c', [mark('underline')]),
        text('d', [mark('strike')]),
        text('e', [mark('code')]),
        text('f', [link('https://example.com')]),
        text('g', [mark('subscript')]),
        text('h', [mark('superscript')]),
      ),
    ));

    expect(html).toBe('<h1>h1</h1><h2>h2</h2><h3>h3</h3><h4>h4</h4><h5>h5</h5><h6>h6</h6><p>p</p><blockquote><p>q</p></blockquote>'
      + '<ul><li><p>b</p></li></ul><ol><li><p>o</p></li></ol><ol start="3"><li><p>t</p></li></ol><pre>c</pre><hr><p>a<br>b</p>'
      + '<img src="/a.png" alt="A" title="T">'
      + '<p><strong>a</strong><em>b</em><u>c</u><s>d</s><code>e</code><a href="https://example.com">f</a><sub>g</sub><sup>h</sup></p>');
    expect(reports).toEqual([]);
  });

  it('renders the `snake_case` spellings Storyblok stores, and an ordered list\'s `order`', () => {
    const { html, reports } = once(doc(
      node('bullet_list', node('list_item', p(text('a')))),
      attributed('ordered_list', { order: 1 }, node('list_item', p(text('b')))),
      attributed('ordered_list', { order: 4 }, node('list_item', p(text('c')))),
      attributed('code_block', { class: 'language-js' }, text('d')),
      { type: 'horizontal_rule' },
      p(text('e'), { type: 'hard_break' }, text('f')),
    ));

    expect(html).toBe('<ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol><ol start="4"><li><p>c</p></li></ol><pre>d</pre><hr><p>e<br>f</p>');
    expect(reports).toEqual([]);
  });

  it('renders a document of Tiptap and one of Storyblok without a report', () => {
    expect(once(TIPTAP)).toEqual({ html: TIPTAP_HTML, reports: [] });
    expect(once(STORYBLOK)).toEqual({ html: STORYBLOK_HTML, reports: [] });
  });

  it('renders a heading by its level, and reports one of another level', () => {
    const { html, reports } = once(doc(...[0, 7, '2', null, 2.5].map((level) => attributed('heading', { level }, text('x'))), node('heading', text('y'))));
    const mapped = once(doc(attributed('heading', { level: 7 }, text('x'))), { components: { heading: 'h6' } });

    expect(html).toBe('xxxxxy');
    expect(nodesOf(reports)).toEqual(Array.from({ length: 6 }, () => ['node-unmapped', 'heading']));
    expect(mapped).toEqual({ html: '<h6>x</h6>', reports: [] });
  });

  it('reads a link\'s `href`, `target` and `rel`, and leaves its other attributes unread', () => {
    const { html, reports } = once(doc(
      p(text('a', [link('/a', { target: '_blank', rel: 'noopener', class: 'external', uuid: 'u', linktype: 'url', anchor: 'top', custom: {} })])),
      p(text('b', [link(null, { target: null, rel: null, class: null })])),
    ));

    expect(html).toBe('<p><a href="/a" target="_blank" rel="noopener">a</a></p><p><a>b</a></p>');
    expect(reports).toEqual([]);
  });

  it('reads a Storyblok email link\'s `href` as a `mailto:` URL, as Storyblok renders it', () => {
    const email = (href: unknown) => link(href, { uuid: null, anchor: null, target: null, linktype: 'email' });
    const { html, reports } = once(doc(
      p(text('a', [email('jane@example.com')])),
      p(text('b', [email('mailto:jane@example.com')])),
      p(text('c', [link('jane@example.com', { linktype: 'url' })])),
      p(text('d', [email(null)])),
    ));

    expect(html).toBe('<p><a href="mailto:jane@example.com">a</a></p><p><a href="mailto:jane@example.com">b</a></p>'
      + '<p><a href="jane@example.com">c</a></p><p><a>d</a></p>');
    expect(reports).toEqual([]);
  });

  it('appends a Storyblok story link\'s `anchor` to its `href`, as Storyblok renders it', () => {
    const story = (href: unknown, anchor: unknown) => link(href, { uuid: 'u', anchor, target: null, linktype: 'story' });
    const { html, reports } = once(doc(
      p(text('a', [story('/about', 'team')])),
      p(text('b', [story('/about', null)])),
      p(text('c', [story('/about', '')])),
      p(text('d', [story(null, 'team')])),
      p(text('e', [link('/about', { linktype: 'url', anchor: 'team' })])),
    ));

    expect(html).toBe('<p><a href="/about#team">a</a></p><p><a href="/about">b</a></p><p><a href="/about">c</a></p>'
      + '<p><a href="#team">d</a></p><p><a href="/about">e</a></p>');
    expect(reports).toEqual([]);
  });

  it('reads an image\'s `src`, `alt` and `title`, with an empty `alt` where it states none', () => {
    const { html, reports } = once(doc(attributed('image', { src: '/a.png', width: 10, height: 20, title: null })));

    expect(html).toBe('<img src="/a.png" alt="">');
    expect(reports).toEqual([]);
  });

  it('renders the rows of a table inside a body, and a cell\'s spans where they are more than one', () => {
    const cellOf = (type: string, attrs: Record<string, unknown>, value: string) => attributed(type, attrs, p(text(value)));
    const { html, reports } = once(doc(node(
      'table',
      node('tableRow', cellOf('tableHeader', { colspan: 2, rowspan: 1, colwidth: [100, 200] }, 'a')),
      node('tableRow', cellOf('tableCell', { colspan: 1, rowspan: 2, backgroundColor: 'red' }, 'b'), cellOf('tableCell', {}, 'c')),
    )));

    expect(html).toBe('<table><tbody><tr><th colspan="2"><p>a</p></th></tr><tr><td rowspan="2"><p>b</p></td><td><p>c</p></td></tr></tbody></table>');
    expect(reports).toEqual([]);
  });

  it('renders the content of what the defaults leave to the app, and reports it', () => {
    const { html, reports } = once(doc(
      p(
        text('a', [mark('textStyle', { color: 'red' })]),
        text('b', [mark('highlight', { color: 'yellow' })]),
        text('c', [mark('anchor', { id: 'top' })]),
        text('d', [mark('styled', { class: 'lead' })]),
        attributed('emoji', { name: 'smile', emoji: ':)' }),
      ),
      attributed('blok', { id: '1', body: [{ component: 'button' }] }),
      node('taskList', node('taskItem', p(text('e')))),
    ));

    expect(html).toBe('<p>abcd</p><p>e</p>');
    expect(nodesOf(reports)).toEqual(['textStyle', 'highlight', 'anchor', 'styled', 'emoji', 'blok', 'taskList', 'taskItem'].map((name) => ['node-unmapped', name]));
  });

  it('renders a node or a mark of the app\'s own under an entry of its name, with its attributes as props', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = doc(
      attributed('callout', { tone: 'info' }),
      p(text('a ', [mark('highlight', { color: 'yellow' })]), attributed('badge', { label: 'new' })),
      node('lead', text('b')),
    );
    const { html, reports } = once(document, { components: { callout: Probe, badge: Probe, highlight: 'mark', lead: 'aside' } });

    expect(html).toBe('<p><mark>a </mark></p><aside>b</aside>');
    expect(seen.map(fields)).toEqual([{ tone: 'info' }, { label: 'new' }]);
    expect(reports.map(({ code, node: name, attribute }) => [code, name, attribute])).toEqual([['attribute-dropped', 'highlight', 'color']]);
  });

  it('reads the app\'s own type by the app\'s layers alone, whatever the defaults render its name as', () => {
    const document = doc(
      attributed('heading1', { title: 'a custom block' }),
      { type: 'tableBody' },
      { type: 'bold' },
      p(text('a', [mark('paragraph')]), text('b', [mark('tableRow')])),
    );
    const { html, reports } = once(document);
    const mapped = once(document, { components: { heading1: 'hr' }, marks: { paragraph: 'italic' } });

    expect(html).toBe('<p>ab</p>');
    expect(nodesOf(reports)).toEqual(['heading1', 'tableBody', 'bold', 'paragraph', 'tableRow'].map((name) => ['node-unmapped', name]));
    expect(mapped.html).toBe('<hr title="a custom block"><p><em>a</em>b</p>');
    expect(mapped.reports.map(({ node: name }) => name)).toEqual(['tableBody', 'bold', 'tableRow']);
  });

  it('maps a node to a name by its attributes, and picks its props off them', () => {
    const { html, reports } = once(
      doc(
        attributed('figure', { src: '/a.png', caption: 'A', internal: true }),
        p(text('a', [mark('reference', { slug: 'about', blank: true })])),
        attributed('heading', { level: 2 }, text('b')),
      ),
      {
        nodes: {
          figure: (figure) => ({ name: 'image', props: { src: (figure.attrs as Table).src, alt: (figure.attrs as Table).caption } }),
          heading: 'heading3',
        },
        marks: {
          reference: (reference) => {
            const attrs = reference.attrs as Table;

            return { name: 'link', props: { href: `/${String(attrs.slug)}`, target: attrs.blank === true ? '_blank' : undefined } };
          },
        },
      },
    );

    expect(html).toBe('<img src="/a.png" alt="A"><p><a href="/about" target="_blank">a</a></p><h3>b</h3>');
    expect(reports).toEqual([]);
  });

  it('maps a node by `nodes` and a mark by `marks`, `null` leaving its content in its place', () => {
    const { html, reports } = once(
      doc(p(text('a', [mark('bold'), mark('italic')])), node('bulletList', node('listItem', p(text('b'))))),
      { nodes: { paragraph: null, bulletList: 'orderedList', listItem: null }, marks: { bold: 'italic', italic: null } },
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
      doc({ type: 'a' }, p(text('b'))),
      { nodes: { a: () => { throw new Error('no'); }, paragraph: (() => ({ props: {} })) as never } },
    );

    expect(html).toBe('b');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'a'], ['node-unmapped', 'paragraph']]);
  });

  it('takes no prototype member for a node, a mark or an attribute', () => {
    const { html, reports } = once(doc(
      { type: 'constructor' },
      { type: '__proto__' },
      node('toString', text('a')),
      p(text('b', [mark('constructor'), mark('__proto__'), mark('toString')])),
      { type: 'heading', attrs: Object.create({ level: 1 }) as object, content: [text('c')] },
      { type: 'heading', ...Object.create({ attrs: { level: 1 } }) as object, content: [text('d')] },
      Object.assign(Object.create({ content: [text('inherited')] }) as object, { type: 'paragraph' }),
    ));

    expect(html).toBe('a<p>b</p>cd<p></p>');
    expect(reports.map(({ node: name }) => name)).toEqual(['constructor', '__proto__', 'toString', 'toString', '__proto__', 'constructor', 'heading', 'heading']);
    expect(Object.prototype).not.toHaveProperty('k');
  });

  it('lets an attribute named `__proto__` reach no prototype', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = JSON.parse('{"type":"doc","content":[{"type":"callout","attrs":{"__proto__":{"polluted":true},"tone":"info"}},{"type":"paragraph"}]}') as unknown;
    // The core dot-notates a table under `'full'`, which is not what is tested here.
    const { i18n } = setup({ components: { callout: Probe } }, { k: document }, { preprocess: 'none' });

    shown(i18n, { key: 'k' });

    expect(seen).toHaveLength(1);
    expect(seen[0].tone).toBe('info');
    expect(seen[0].polluted).toBeUndefined();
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
      text('the ', [link('/guide')]),
      text('whole', [link('/guide'), mark('bold')]),
      text(' guide', [link('/guide')]),
      text('.'),
    )));

    expect(html).toBe('<p>Read <a href="/guide">the <strong>whole</strong> guide</a>.</p>');
    expect(reports).toEqual([]);
  });

  it('takes two marks for one when they render alike, whatever attributes nothing reads', () => {
    expect(once(doc(p(text('a', [link('/a')]), text('b', [link('/b')])))).html).toBe('<p><a href="/a">a</a><a href="/b">b</a></p>');
    expect(once(doc(p(text('a', [mark('link', { href: '/a', target: null })]), text('b', [mark('link', { target: null, href: '/a' })])))).html)
      .toBe('<p><a href="/a">ab</a></p>');
    expect(once(doc(p(text('a', [link('/a', { target: '_blank' })]), text('b', [link('/a')])))).html)
      .toBe('<p><a href="/a" target="_blank">a</a><a href="/a">b</a></p>');
    expect(once(doc(p(text('a', [mark('bold')]), text('b', [mark('bold', {})]), text('c', [mark('bold', null as never)]), text('d', [mark('bold', { level: [1] })])))).html)
      .toBe('<p><strong>abcd</strong></p>');
    expect(once(doc(p(text('a', [link('/a', { class: 'x', title: { a: 1 } })]), text('b', [link('/a', { class: 'y', title: new Date(1) })])))).html)
      .toBe('<p><a href="/a">ab</a></p>');
  });

  it('merges the links Storyblok stores, whose `custom` is an object of each mark', () => {
    const story = () => mark('link', { href: '/about', uuid: 'a1b2', anchor: null, target: '_self', linktype: 'story', custom: {} });
    const other = () => mark('link', { href: '/about', uuid: 'c3d4', anchor: null, target: '_self', linktype: 'story', custom: { rel: 'x' } });
    const anchored = () => mark('link', { href: '/about', uuid: 'a1b2', anchor: 'team', target: '_self', linktype: 'story', custom: {} });

    expect(once(doc(p(text('Read', [story()]), text('our', [story(), mark('bold')]), text(' story', [other()])))))
      .toEqual({ html: '<p><a href="/about" target="_self">Read<strong>our</strong> story</a></p>', reports: [] });
    expect(once(doc(p(text('a', [story(), story()])))))
      .toEqual({ html: '<p><a href="/about" target="_self">a</a></p>', reports: [] });
    expect(once(doc(p(text('a', [story()]), text('b', [anchored()])))).html)
      .toBe('<p><a href="/about" target="_self">a</a><a href="/about#team" target="_self">b</a></p>');
  });

  it('compares the props of two marks of the app\'s own, a number apart from its string and one of `null` as none', () => {
    const note = (attrs: Record<string, unknown>) => mark('note', attrs);
    const html = (first: Record<string, unknown>, second: Record<string, unknown>) => once(
      doc(p(text('a', [note(first)]), text('b', [note(second)]))),
      { components: { note: 'span' }, onReport: null },
      {},
      { preprocess: 'none' },
    ).html;
    const apart = '<p><span>a</span><span>b</span></p>';

    expect(html({ n: 1, s: 'x', b: true, z: null }, { z: null, b: true, s: 'x', n: 1 })).toBe('<p><span>ab</span></p>');
    expect(html({ n: 0 }, { n: -0 })).toBe('<p><span>ab</span></p>');
    expect(html({ n: 1 }, { n: 1, z: null, u: undefined })).toBe('<p><span>ab</span></p>');
    expect(html({ n: Number.NaN, i: Infinity, g: 1n }, { n: Number.NaN, i: Infinity, g: 1n })).toBe('<p><span>ab</span></p>');
    expect(html({ n: 0 }, { n: '0' })).toBe(apart);
    expect(html({ n: true }, { n: 'true' })).toBe(apart);
    expect(html({ n: null }, { n: 'null' })).toBe(apart);
    expect(html({ n: 1 }, { n: 1n })).toBe(apart);
    expect(html({ n: 1 }, { n: 1, m: 1 })).toBe(apart);
  });

  it('takes a prop that is no string, number or boolean for the same only as the very same object', () => {
    const shared = { a: 1 };
    const note = (attrs: unknown) => ({ type: 'note', attrs });
    const html = (attrs: () => unknown) => once(
      doc(p(text('a', [note(attrs())]), text('b', [note(attrs())]))),
      { components: { note: Link }, onReport: null },
      {},
      { preprocess: 'none' },
    ).html;
    const count = (markup: string) => markup.split('<a').length - 1;

    [
      () => ({ x: { y: 'z' } }),
      () => ({ x: [1] }),
      () => ({ x: Object.create(null) as object }),
      () => ({ x: new Date(1) }),
      () => ({ x: new Map() }),
      () => ({ x: Symbol('x') }),
      () => ({ x: () => 1 }),
    ].forEach((attrs) => expect(count(html(attrs))).toBe(2));

    // Attributes that are no object are none, and so are those of an object without fields of its own.
    [() => ({ x: shared }), () => ({ x: Symbol.for('x') }), () => [], () => 'attrs', () => 1, () => new Date(1), () => new Map([[1, 2]])]
      .forEach((attrs) => expect(count(html(attrs))).toBe(1));
  });

  it('compares what a mapping of the app reads off a mark, where its attributes hold more than a string', () => {
    const at = (time: number, zone = 'UTC') => mark('time', { at: new Date(time), zone: { name: zone } });
    const marks = { time: (node: { attrs?: unknown }) => ({ name: 'time', props: { title: (node.attrs as { at: Date }).at.toISOString() } }) };
    const html = (...nodes: unknown[]) => once(doc(p(...nodes)), { marks, components: { time: 'span' }, onReport: null }, {}, { preprocess: 'none' }).html;

    expect(html(text('a', [at(0)]), text('b', [at(0, 'CET'), mark('bold')]), text('c', [at(0)])))
      .toBe('<p><span title="1970-01-01T00:00:00.000Z">a<strong>b</strong>c</span></p>');
    expect(html(text('a', [at(0)]), text('b', [at(1)])))
      .toBe('<p><span title="1970-01-01T00:00:00.000Z">a</span><span title="1970-01-01T00:00:00.001Z">b</span></p>');
  });

  it('reads no attribute of a mark the defaults render without one, attributes that refer to themselves included', () => {
    const looped: Table = {};

    looped.self = looped;

    expect(once(doc(p(text('a', [mark('bold', looped)]), text('b', [mark('bold', { ...looped })]))), {}, {}, { preprocess: 'none' }).html)
      .toBe('<p><strong>ab</strong></p>');
    expect(once(doc(p(text('a', [mark('note', looped)]), text('b', [mark('note', looped)]))), { components: { note: Link }, onReport: null }, {}, { preprocess: 'none' }).html.split('<a'))
      .toHaveLength(2);
  });

  it('reads no length of a list in the attributes of a mark, and never throws', () => {
    // eslint-disable-next-line no-sparse-arrays
    const holed = (type: string) => mark(type, { list: [, 1] });
    const vast = (type: string) => mark(type, { list: new Array(1e8) });
    const options = { components: { note: 'span' }, onReport: null };
    const started = performance.now();

    expect(once(doc(p(text('a', [holed('bold')]), text('b', [holed('bold')]))), options, {}, { preprocess: 'none' }).html).toBe('<p><strong>ab</strong></p>');
    expect(once(doc(p(text('a', [vast('bold')]), text('b', [vast('bold')]))), options, {}, { preprocess: 'none' }).html).toBe('<p><strong>ab</strong></p>');
    expect(once(doc(p(text('a', [holed('note')]), text('b', [holed('note')]))), options, {}, { preprocess: 'none' }).html).toBe('<p><span>a</span><span>b</span></p>');
    expect(once(doc(p(text('a', [vast('note')]), text('b', [vast('note')]))), options, {}, { preprocess: 'none' }).html).toBe('<p><span>a</span><span>b</span></p>');
    // A walk of 10^8 entries takes seconds and gigabytes.
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('merges the marks of a document parsed in another realm', () => {
    const document = runInNewContext(`JSON.parse(${JSON.stringify(JSON.stringify(doc(p(text('a', [link('/a')]), text('b', [link('/a'), mark('bold')])))))})`) as unknown;

    expect(Object.getPrototypeOf(document)).not.toBe(Object.prototype);
    expect(once(document).html).toBe('<p><a href="/a">a<strong>b</strong></a></p>');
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
    const [bold, a] = [mark('bold'), link('/a')];

    expect(once(doc(p(text('A', [bold]), text('B', [a, bold]), text('C', [a]), text('D', [a])))).html)
      .toBe('<p><strong>A<a href="/a">B</a></strong><a href="/a">CD</a></p>');
  });

  it('keeps a mark open across a text node of no text', () => {
    expect(once(doc(p(text('a', [mark('bold')]), text(''), text('b', [mark('bold')])))).html).toBe('<p><strong>ab</strong></p>');
  });

  it('orders the marks of a node by the text nodes that have text, so one of no text ends no run', () => {
    const [bold, italic] = [mark('bold'), mark('italic')];

    expect(once(doc(p(text('a', [italic, bold]), text(''), text('b', [bold])))).html).toBe('<p><strong><em>a</em>b</strong></p>');
    expect(once(doc(p(text('a', [italic, bold]), text('', [italic]), text(''), text('b', [bold]), text('', [italic])))).html)
      .toBe('<p><strong><em>a</em>b</strong></p>');
  });

  it('keeps the marks of one node in the order it names them when they end together', () => {
    expect(once(doc(p(text('a', [mark('bold'), mark('italic'), mark('code')])))).html).toBe('<p><strong><em><code>a</code></em></strong></p>');
    expect(once(doc(p(text('a', [mark('code'), mark('italic'), mark('bold')])))).html).toBe('<p><code><em><strong>a</strong></em></code></p>');
  });

  it('reads a mark a node names twice as one, and no entry that is no mark', () => {
    expect(once(doc(p(text('a', [mark('bold'), mark('italic'), mark('bold'), mark('bold', {})]), text('b', [mark('bold'), mark('bold')])))).html)
      .toBe('<p><strong><em>a</em>b</strong></p>');
    expect(once(doc(p(text('a', [mark('bold'), 7, null, 'italic', { name: 'italic' }, { type: 5 }])))).html).toBe('<p><strong>a</strong></p>');
    expect(once(doc(p({ type: 'text', text: 'a', marks: 'bold' }))).html).toBe('<p>a</p>');
  });

  it('merges nothing across nodes, nor across a node inside one', () => {
    expect(once(doc(p(text('a', [mark('bold')])), p(text('b', [mark('bold')])))).html).toBe('<p><strong>a</strong></p><p><strong>b</strong></p>');
    expect(once(doc(p(text('a', [mark('bold')]), { type: 'hardBreak' }, text('b', [mark('bold')])))).html)
      .toBe('<p><strong>a</strong><br><strong>b</strong></p>');
  });

  it('merges across a text node of empty text, which renders nothing', () => {
    expect(once(doc(p(text('a', [mark('bold')]), text('', [mark('bold')]), text('b', [mark('bold')])))).html).toBe('<p><strong>ab</strong></p>');
  });

  it('reports a mark nothing maps once for the text nodes that share it', () => {
    const { html, reports } = once(doc(p(text('a', [mark('x'), mark('bold')]), text('b', [mark('x')]), text('c'), text('d', [mark('x')]))));

    expect(html).toBe('<p><strong>a</strong>bcd</p>');
    expect(nodesOf(reports)).toEqual([['node-unmapped', 'x'], ['node-unmapped', 'x']]);
  });

  it('keeps a mark whole beside the marks that render nothing', () => {
    const comment = (id: string) => mark('comment', { id });
    const two = (other: unknown) => doc(p(text('Z', [comment('c1')]), text('A', [comment('c2'), other]), text('B', [other])));
    const one = (other: unknown) => doc(p(text('Z', [comment('c1')]), text('A', [comment('c1'), other]), text('B', [other]), text('C', [other, comment('c1')])));

    for (const options of [{ marks: { comment: null } }, { marks: { comment: () => null } }, { components: { comment: null } }]) {
      expect(once(two(link('/a')), options)).toEqual({ html: '<p>Z<a href="/a">AB</a></p>', reports: [] });
      expect(once(two(mark('bold')), options)).toEqual({ html: '<p>Z<strong>AB</strong></p>', reports: [] });
      expect(once(one(link('/a')), options)).toEqual({ html: '<p>Z<a href="/a">ABC</a></p>', reports: [] });
      expect(once(one(mark('bold')), options)).toEqual({ html: '<p>Z<strong>ABC</strong></p>', reports: [] });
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
    expect(once(doc({ type: 'paragraph', marks: [mark('bold')], content: [text('a')] }))).toEqual({ html: '<p>a</p>', reports: [] });
  });
});

describe('the component map', () => {
  it('renders a name as another element or as a component, with the entry\'s props on top', () => {
    const { html } = once(
      doc(p(text('a '), text('docs', [link('/docs')]))),
      { components: { paragraph: 'div', link: { component: Link, props: { rel: 'noopener' } } } },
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

  it('hands a component every attribute of a node of the app\'s own, and a native element those of its allowlist', () => {
    const document = doc(attributed('figure', { title: 'A', onclick: 'alert(1)', style: 'color:red', data: { a: 1 } }), p(text('a')));
    const native = once(document, { components: { figure: 'figure' } });
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const component = once(document, { components: { figure: Probe } });

    expect(native.html).toBe('<figure title="A"></figure><p>a</p>');
    expect(native.reports.map(({ code, node: name, attribute }) => [code, name, attribute])).toEqual([
      ['attribute-dropped', 'figure', 'onclick'],
      ['attribute-dropped', 'figure', 'style'],
      ['attribute-dropped', 'figure', 'data'],
    ]);
    expect(seen.map(fields)).toEqual([{ title: 'A', onclick: 'alert(1)', style: 'color:red', data: { a: 1 } }]);
    expect(component.reports).toEqual([]);
  });

  it('hands a type of the app\'s own no attribute named `children`, which an entry passes under another name', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = doc(attributed('gallery', { children: ['a.jpg'], title: 'A' }), p(text('a', [mark('note', { children: 'n', tone: 'info' })])), attributed('slides', { children: ['b.jpg'] }));
    const native = once(document, { components: { gallery: 'figure', note: null, slides: null } });
    const component = once(document, {
      components: { gallery: Probe, note: Probe },
      nodes: { slides: (slides) => ({ name: 'gallery', props: { images: (slides.attrs as { children: unknown }).children } }) },
    });

    expect(native).toEqual({ html: '<figure title="A"></figure><p>a</p>', reports: [] });
    // The probe renders no content, the text it marks included.
    expect(component).toEqual({ html: '<p></p>', reports: [] });
    expect(seen.map(({ children, ...props }) => ({ content: typeof children, ...fields(props) }))).toEqual([
      { content: 'function', title: 'A' },
      { content: 'function', tone: 'info' },
      { content: 'function', images: ['b.jpg'] },
    ]);
  });

  it('renders a void element without children', () => {
    expect(once(doc(node('rule', text('gone'))), { components: { rule: 'hr' } }).html).toBe('<hr>');
  });
});

describe('a URL from a document', () => {
  const linked = (href: unknown) => doc(p(text('a', [link(href)])));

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
    expect(reports).toMatchObject([{ code: 'url-blocked', node: 'link', attribute: 'href' }]);
  });

  it.each(['/docs', '#top', 'https://example.com/a?b=c', 'mailto:a@example.com', 'tel:+420123', '../a'])('passes when relative or of an allowed scheme: %j', (url) => {
    const { html, reports } = once(linked(url));

    expect(html).toBe(`<p><a href="${url}">a</a></p>`);
    expect(reports).toEqual([]);
  });

  it('is checked in an image\'s `src`, on a component, and in an attribute of a node of the app\'s own', () => {
    const image = once(doc(attributed('image', { src: 'javascript:x', alt: 'A' })));
    const component = once(linked('javascript:x'), { components: { link: Link } });
    const custom = once(doc(attributed('card', { href: 'javascript:x', src: 'javascript:y' }), p(text('a'))), { components: { card: Link } });

    expect(image.html).toBe('<img alt="A">');
    expect(image.reports.map(({ code, attribute }) => [code, attribute])).toEqual([['url-blocked', 'src']]);
    expect(component.html).toBe('<p><a data-link="">a</a></p>');
    expect(component.reports.map(({ code }) => code)).toEqual(['url-blocked']);
    expect(custom.html).toBe('<a data-link=""></a><p>a</p>');
    expect(custom.reports.map(({ code, attribute }) => [code, attribute])).toEqual([['url-blocked', 'href'], ['url-blocked', 'src']]);
  });

  it('is dropped when it is no string, and left out when the mark has none', () => {
    const object = once(linked({ toString: () => 'javascript:x' }), {}, {}, { preprocess: 'none' });
    const none = once(doc(p(text('a', [mark('link')]))));

    expect(object.html).toBe('<p><a>a</a></p>');
    expect(object.reports.map(({ code }) => code)).toEqual(['url-blocked', 'text-raw']);
    expect(none).toEqual({ html: '<p><a>a</a></p>', reports: [] });
  });

  it('is never read through the parser', () => {
    const { html } = once(doc(p(text('{name}', [link('/{name}')]))), {}, { params: { name: 'javascript:x' } });

    expect(html).toBe('<p><a href="/{name}">javascript:x</a></p>');
  });
});

describe('nesting', () => {
  it('renders as text a document the map would render into markup that does not parse back', () => {
    const cases: [unknown, Partial<Options>][] = [
      [doc(p(text('a', [link('/a'), link('/b')]))), {}],
      [doc(p(text('a', [mark('bold')]))), { components: { bold: 'div' } }],
      [doc(node('bulletList', node('listItem', p(text('a'))))), { nodes: { listItem: 'paragraph' } }],
      [doc(node('bulletList', node('listItem', text('a')))), { nodes: { bulletList: 'listItem' } }],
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
    const own = once(doc(p(text('a'), { type: 'heading1' })), { components: { heading1: Link } });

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
  const marked = (count: number) => doc(p(text('x', Array.from({ length: count }, (_, index) => mark(`m${index}`)))));

  it('renders at most 32 elements deep, the nodes, the body of a table and the marks counted', () => {
    expect(once(nested(31), quiet).html).toBe(`${'<blockquote>'.repeat(31)}<p>x</p>${'</blockquote>'.repeat(31)}`);
    expect(once(nested(32), quiet).html).toBe('k');
    expect(once(marked(31), quiet).html).toBe('<p>x</p>');
    expect(once(marked(32), quiet).html).toBe('k');
    expect(once(doc(node('blockquote', p(text('x', Array.from({ length: 30 }, (_, index) => mark(`m${index}`)))))), quiet).html).toBe('<blockquote><p>x</p></blockquote>');
    expect(once(doc(node('blockquote', p(text('x', Array.from({ length: 31 }, (_, index) => mark(`m${index}`)))))), quiet).html).toBe('k');
  });

  it('takes a document nested 10,000 deep, or a text node of 10,000 marks, for none, without recursing over them', () => {
    expect(once(nested(10_000), quiet, {}, raw).html).toBe('k');
    expect(once(marked(10_000), quiet).html).toBe('k');
  });

  it('counts each mark a text node names, so one it names 31 times renders once and one it names 10,000 times is no document', () => {
    expect(once(doc(p(text('x', Array.from({ length: 31 }, () => mark('bold')))))).html).toBe('<p><strong>x</strong></p>');
    expect(once(doc(p(text('x', Array.from({ length: 31 }, () => link('/a')))))).html).toBe('<p><a href="/a">x</a></p>');
    expect(once(doc(p(text('x', Array.from({ length: 32 }, () => mark('bold'))))), quiet).html).toBe('k');
    expect(once(doc(p(text('x', Array.from({ length: 10_000 }, () => link('/a'))))), quiet).html).toBe('k');
  });
});

describe('a catalogue the core did not dot-notate', () => {
  const RAW = '<h2>Hi {name}</h2><p>Read <strong><a href="/docs">the docs</a></strong>.</p>';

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
    const first = pipe([prosemirror({ onReport: null }), other(['plain'])]);
    const last = pipe([other(), prosemirror({ onReport: null })]);
    const middle = pipe([other(), prosemirror({ onReport: null }), other(['plain'], 'third')]);

    [first, last, middle].forEach((i18n) => expect(shown(i18n, ANN)).toBe(ARTICLE));
    expect(shown(first, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(last, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(middle, { key: 'plain' })).toBe('<span data-format="third">Hello!</span>');
    expect(shown(middle, { key: 'missing' })).toBe('<span data-format="other">missing</span>');
  });

  it('leaves a document to a format applied after it that takes its key', () => {
    const i18n = pipe([prosemirror({ onReport: null }), other(['article'])]);

    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
  });

  it('renders as the first format a message no format takes, as text', () => {
    const i18n = pipe([prosemirror({ onReport: null }), other(['x'])]);

    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
  });

  it('takes the keys of a stated `match` alone, and reports one that holds no document', () => {
    const reports: Report[] = [];
    const i18n = pipe([other(), prosemirror({ onReport: (report) => reports.push(report), match: [/^docs\./, 'plain'] })], {
      'docs.a': doc(p(text('a'))),
    });

    expect(shown(i18n, { key: 'docs.a' })).toBe('<p>a</p>');
    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
    expect(reports).toEqual([]);
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
    expect(reports).toMatchObject([{ code: 'document-missing', key: 'plain', locale: 'en' }]);
  });

  it('chooses again as the active locale and the tables change', async () => {
    const i18n = pipe([other(), prosemirror({ onReport: null })]);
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
    const i18n = pipe([foreign([entry('html'), entry('prosemirror', () => true), entry('markdown', (_, { key }) => key === 'plain')]), prosemirror({ onReport: null })]);

    expect(formatsOf(i18n)?.map(({ name }) => name)).toEqual(['html', 'prosemirror', 'markdown']);
    expect(shown(i18n, ANN)).toBe(ARTICLE);
    expect(shown(i18n, { key: 'plain' })).toBe('<span data-format="markdown">Hello!</span>');
    expect(shown(i18n, { key: 'missing' })).toBe('<span data-format="html">missing</span>');
  });

  it('refuses a `match` that is no list, or holds an entry that is no matcher', () => {
    expect(() => prosemirror({ onReport: null, match: 'article' as never })).toThrow(TypeError);
    expect(() => prosemirror({ onReport: null, match: [1] as never })).toThrow(/prosemirror's `match`/);
  });

  it('shares no state between instances', () => {
    const extension = prosemirror({ onReport: null });
    const one = extension(new I18n(CONFIG));
    const two = extension(new I18n({ ...CONFIG, initLocale: 'cs' }));

    expect(shown(one, ANN)).toBe(ARTICLE);
    expect(shown(two, ANN)).toBe(ARTICLE_CS);
  });
});
