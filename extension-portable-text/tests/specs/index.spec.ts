import { I18n } from '@sveltekit-i18n/base';
import { flushSync, hydrate, unmount } from 'svelte';
import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';

import portableText from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Other from '../components/Other.svelte';
import Page from '../components/Page.svelte';
import { ARTICLE, ARTICLE_BODY, ARTICLE_CS, CONFIG } from '../data';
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
    extensions: [portableText({ onReport: (report) => reports.push(report), ...options })],
  });

  return { i18n, reports };
};

const shown = (i18n: { T: Component<any> }, props: Record<string, unknown>) => {
  const page = render(i18n, () => props);
  const markup = page.html();

  page.destroy();

  return markup;
};

const once = (document: unknown, options: Partial<Options> = {}, props: Record<string, unknown> = {}) => {
  const { i18n, reports } = setup(options, { k: document });

  return { html: shown(i18n, { key: 'k', ...props }), reports };
};

const span = (value: string, marks: string[] = []) => ({ _type: 'span', text: value, marks });
const block = (...children: unknown[]) => ({ _type: 'block', style: 'normal', children });
const styled = (style: string, ...children: unknown[]) => ({ _type: 'block', style, children });
const item = (value: string, level?: unknown, listItem = 'bullet') => ({ ...block(span(value)), listItem, level });
const link = (key: string, href: unknown) => ({ _type: 'link', _key: key, href });

// What a component receives of its part: Svelte adds the children.
const fields = (props: Record<string, unknown>) => Object.fromEntries(Object.entries(props).filter(([name]) => name !== 'children' && name !== '$$slots'));

describe('the extension', () => {
  it('adds `T` to the instance it receives and returns that instance', () => {
    const i18n = new I18n(CONFIG);
    const augmented = portableText({ onReport: null })(i18n);

    expect(augmented).toBe(i18n);
    expect(typeof augmented.T).toBe('function');
  });

  it('is harmless applied twice', () => {
    const extension = portableText({ onReport: null });
    const i18n = extension(new I18n(CONFIG));
    const { T } = i18n;

    expect(extension(i18n).T).toBe(T);
  });

  it('replaces a `T` it made, and refuses one another extension added', () => {
    const i18n = portableText({ onReport: null })(new I18n(CONFIG));

    expect(formatsOf(portableText({ onReport: null })(i18n))?.map(({ name }) => name)).toEqual(['portableText']);
    expect(() => portableText({ onReport: null })(Object.assign(new I18n(CONFIG), { T: Other }))).toThrow(TypeError);
  });

  it('refuses to be used without its options, or after the instance was replaced', () => {
    expect(() => (portableText as unknown as () => unknown)()).toThrow(/factory of the options/);
    expect(() => (portableText as unknown as (i18n: unknown) => unknown)(new I18n(CONFIG))).toThrow(/factory of the options/);
    expect(() => portableText({ onReport: null })({ instance: new I18n(CONFIG) } as never)).toThrow(/needs the instance itself/);
  });

  it('leaves `t` and the tables as they were', () => {
    const { i18n } = setup();

    expect(i18n.t('plain')).toBe('Hello!');
    expect(i18n.t('article.0.children.0.text', { name: 'Ann' })).toBe('Hi Ann');
    expect(i18n.rawTranslations.en.article).toBe(CONFIG.translations.en.article);
  });
});

describe('<T>', () => {
  it('renders a document, each span through the parser', () => {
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

  it('hands each span\'s own key and `args` to the parser, in the locale the document was read in', () => {
    const calls: unknown[][] = [];
    const { i18n } = setup({}, {}, {
      parser: { parse: (value: unknown, params: unknown[], locale: string, key: string) => (calls.push([value, params, locale, key]), String(value)) },
    });

    shown(i18n, { key: 'article', params: { name: 'Ann' }, args: [{ strict: true }], locale: 'cs' });

    expect(calls[0]).toEqual(['Ahoj {name}', [{ name: 'Ann' }, { strict: true }], 'cs', 'article.0.children.0.text']);
    expect(calls.map(([, , , key]) => key)).toEqual([
      'article.0.children.0.text',
      'article.1.children.0.text',
      'article.1.children.1.text',
      'article.1.children.2.text',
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

    i18n.addTranslations({ cs: { article: [block(span('Nové {name}'))] } });
    flushSync();
    expect(page.html()).toBe('<p>Nové Bob</p>');
    page.destroy();
  });

  it('reads a document under a nested key and under a flat one', () => {
    const { i18n, reports } = setup({}, {
      page: { intro: [block(span('nested {name}'))] },
      'flat.intro': [block(span('flat {name}'))],
      mixed: { 'a.b': { c: { 'd.e': [block(span('mixed {name}'))] } } },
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

  it('renders nothing for a span of empty text, and never asks the parser for it', () => {
    const parse = vi.fn((value: unknown) => String(value));
    const { i18n } = setup({}, { k: [block(span('', ['strong']), span('a'))] }, { parser: { parse } });

    expect(shown(i18n, { key: 'k' })).toBe('<p>a</p>');
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('takes for a document only the shape of one', () => {
    const not = [
      [],
      [{ _type: 'image', url: '/a.png' }],
      [{ _type: 'block' }],
      [{ _type: 'block', children: 'none' }],
      [block(span('a')), 'a string'],
      [block('a string')],
      [block({ _type: 'span' })],
      [block({ text: 'a' })],
      [block(span('a')), { children: [] }],
      { 0: block(span('an object')) },
    ];

    not.forEach((value) => expect(once(value).html).toBe('k'));
    expect(once([{ _type: 'block', children: [] }]).html).toBe('<p></p>');
    expect(once([{ _type: 'block', children: [{ _type: 'span', text: 'bare' }] }])).toEqual({ html: '<p>bare</p>', reports: [] });
  });

  it('reads the `children` of a text block alone, and leaves a field of that name to a type of the app\'s own', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = [
      { _type: 'gallery', children: ['a.jpg'], title: 'A' },
      { _type: 'table', children: [{ cells: ['x'] }] },
      { _type: 'figure', children: [{ text: 'no span' }] },
      block(span('a'), { _type: 'badge', children: 'new' }),
    ];
    const unmapped = once(document);
    const native = once(document, { components: { gallery: 'figure', table: null, figure: null, badge: null } });
    const component = once(document, {
      components: { gallery: Probe, table: null, figure: null, badge: null },
      types: { table: (node) => ({ name: 'gallery', props: { rows: node.children } }) },
    });

    expect(unmapped.html).toBe('<p>a</p>');
    expect(unmapped.reports.map(({ code, node }) => [code, node])).toEqual(['gallery', 'table', 'figure', 'badge'].map((node) => ['node-unmapped', node]));
    expect(native).toEqual({ html: '<figure title="A"></figure><p>a</p>', reports: [] });
    expect(component).toEqual({ html: '<p>a</p>', reports: [] });
    expect(seen.map(({ children, ...props }) => ({ content: typeof children, ...fields(props) }))).toEqual([
      { content: 'function', title: 'A' },
      { content: 'function', rows: [{ cells: ['x'] }] },
    ]);
  });

  it('leaves a Slate document to that format', () => {
    const slate = [{ type: 'paragraph', children: [{ type: 'text', text: 'a' }] }];
    const typed = [{ _type: 'x', type: 'paragraph', children: [{ _type: 'span', text: 'a' }] }];

    expect(once(slate)).toEqual({ html: 'k', reports: [] });
    expect(once(typed)).toEqual({ html: 'k', reports: [] });
  });

  it('takes no value that holds one object twice for a document, by the default `match` either', () => {
    const shared = span('a');
    const twice = block(span('b'));
    const { i18n, reports } = setup({}, { shared: [block(shared, shared)], twice: [twice, twice] }, { preprocess: 'none' });
    const composed = new I18n({
      ...CONFIG,
      preprocess: 'none',
      translations: { en: { shared: [block(shared, shared)] } },
      extensions: [other(), portableText({ onReport: null })] as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(shown(i18n, { key: 'shared' })).toBe('shared');
    expect(shown(i18n, { key: 'twice' })).toBe('twice');
    expect(shown(composed, { key: 'shared' })).toContain('data-format="other"');
    expect(reports).toEqual([]);
  });
});

describe('the fallback locale', () => {
  const fallback = (en: Table, cs: Table) => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: { en, cs },
      extensions: [portableText({ onReport: (report) => reports.push(report) })],
    });

    return { i18n, reports };
  };

  it('renders a document the locale lacks, whole and with its own text', () => {
    const { i18n, reports } = setup({}, { only: [block(span('English {name}'))] }, { fallbackLocale: 'en' });

    expect(shown(i18n, { key: 'only', params: { name: 'Ann' }, locale: 'cs' })).toBe('<p>English Ann</p>');
    expect(reports).toEqual([]);
  });

  it('never mixes the locales of one document', () => {
    const { i18n, reports } = fallback({ k: [block(span('one'), span(' two'))] }, { k: [block(span('jedna'))] });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('<p>jedna</p>');
    expect(reports).toEqual([]);
  });

  it('renders the message the locale holds rather than a document of its fallback locale', () => {
    const { i18n, reports } = fallback(
      { k: [block(span('English'))], deep: { k: [block(span('English'))] } },
      { 'k': 'Jen text', 'deep.k': 'Hluboko' },
    );

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('Jen text');
    expect(shown(i18n, { key: 'deep.k', locale: 'cs' })).toBe('Hluboko');
    expect(shown(i18n, { key: 'k', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('ends the search at a locale that holds a Slate document under the key', () => {
    const { i18n, reports } = fallback(
      { k: [block(span('English'))] },
      { k: [{ type: 'paragraph', children: [{ type: 'text', text: 'Slate' }] }] },
    );

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'k', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('goes on past a locale whose value under the key is too deep for any format to render', () => {
    const marked = [block(span('a', Array.from({ length: 33 }, (_, index) => `m${index}`)))];
    const rising = Array.from({ length: 20 }, (_, index) => item('x', index + 1));
    const nested = (levels: number): unknown => (levels === 0 ? { text: 'deep' } : { type: 'quote', children: [nested(levels - 1)] });
    const quoted = (levels: number): unknown => (levels === 0
      ? { type: 'paragraph', content: [{ type: 'text', text: 'deep' }] }
      : { type: 'blockquote', content: [quoted(levels - 1)] });
    const strong = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: Array.from({ length: 33 }, (_, index) => ({ type: `m${index}` })) }] }] };
    // The depth counts each mark a text node names: what its marks render as is the mappings' to say.
    const doubled = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: Array.from({ length: 33 }, () => ({ type: 'bold' })) }] }] };
    const cited = (levels: number): unknown => (levels === 0
      ? { nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'deep', marks: [], data: {} }] }
      : { nodeType: 'blockquote', data: {}, content: [cited(levels - 1)] });
    const bold = { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'x', marks: Array.from({ length: 33 }, (_, index) => ({ type: `m${index}` })), data: {} }] }] };
    const keys = ['marked', 'rising', 'nested', 'quoted', 'strong', 'doubled', 'cited', 'bold'];
    const { i18n, reports } = fallback(
      Object.fromEntries(keys.map((key) => [key, [block(span('English'))]])),
      { marked, rising, nested: [nested(33)], quoted: { type: 'doc', content: [quoted(32)] }, strong, doubled, cited: { nodeType: 'document', data: {}, content: [cited(32)] }, bold },
    );

    keys.forEach((key) => expect(shown(i18n, { key, locale: 'cs' })).toBe('<p>English</p>'));
    expect(reports).toEqual([]);
  });

  it('ends the search at a locale that holds a ProseMirror document under the key', () => {
    const { i18n, reports } = fallback(
      { k: [block(span('English'))], empty: [block(span('English'))], none: [block(span('English'))] },
      {
        k: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ProseMirror' }] }] },
        empty: { type: 'doc' },
        none: { type: 'doc', content: 'none' },
      },
    );

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('ends the search at a ProseMirror document whose mark holds a list with a hole, and reads no length of it', () => {
    const marked = (list: unknown[]) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'x', attrs: { list } }] }] }] });
    const keys = ['holed', 'vast'];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      preprocess: 'none',
      translations: {
        en: Object.fromEntries(keys.map((key) => [key, [block(span('English'))]])),
        // eslint-disable-next-line no-sparse-arrays
        cs: { holed: marked([, 1]), vast: marked(new Array(1e8)) },
      },
      extensions: [portableText({ onReport: null })],
    });

    keys.forEach((key) => expect(shown(i18n, { key, locale: 'cs' })).toBe(key));
  });

  it('ends the search at a locale that holds a Contentful document under the key', () => {
    const { i18n, reports } = fallback(
      { k: [block(span('English'))], empty: [block(span('English'))], none: [block(span('English'))] },
      {
        k: { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'Contentful', marks: [], data: {} }] }] },
        empty: { nodeType: 'document', data: {} },
        none: { nodeType: 'document', data: {}, content: 'none' },
      },
    );

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('reads nothing of another locale without one', () => {
    const { i18n } = setup({}, { only: [block(span('English'))] });

    expect(shown(i18n, { key: 'only', locale: 'cs' })).toBe('only');
  });

  it('survives a core without `fallbackLocales`', () => {
    const i18n = new I18n({ ...CONFIG, fallbackLocale: 'en' });

    Object.defineProperty(i18n, 'fallbackLocales', { value: undefined });

    const augmented = portableText({ onReport: null })(i18n);

    expect(shown(augmented, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(shown(augmented, { key: 'missing', locale: 'cs' })).toBe('missing');
  });
});

describe('the vocabulary', () => {
  it('renders the styles, lists, decorators and links of Portable Text by default', () => {
    const { html, reports } = once([
      ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'normal'].map((style) => styled(style, span(style))),
      { _type: 'block', children: [span('no style')] },
      item('one', 1, 'number'),
      item('two', 1, 'bullet'),
      {
        ...block(span('a', ['strong']), span('b', ['em']), span('c', ['code']), span('d', ['underline']), span('e', ['strike-through']), span('f', ['l'])),
        markDefs: [link('l', 'https://example.com')],
      },
    ]);

    expect(html).toBe('<h1>h1</h1><h2>h2</h2><h3>h3</h3><h4>h4</h4><h5>h5</h5><h6>h6</h6><blockquote>blockquote</blockquote><p>normal</p><p>no style</p>'
      + '<ol><li>one</li></ol><ul><li>two</li></ul>'
      + '<p><strong>a</strong><em>b</em><code>c</code><u>d</u><s>e</s><a href="https://example.com">f</a></p>');
    expect(reports).toEqual([]);
  });

  it('renders a type of the app\'s own under an entry of its name, with its fields as props', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = [
      { _type: 'callout', _key: 'c', tone: 'info' },
      block(span('a '), { _type: 'badge', _key: 'b', label: 'new' }),
      styled('lead', span('b')),
    ];
    const { html, reports } = once(document, { components: { callout: Probe, badge: Probe, lead: 'aside' } });

    expect(html).toBe('<p>a </p><aside>b</aside>');
    expect(seen.map(fields)).toEqual([{ tone: 'info' }, { label: 'new' }]);
    expect(reports).toEqual([]);
  });

  it('hands a style, a list and a decorator of the app\'s own no props, and an annotation its fields', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = [
      { ...styled('lead', span('a')), tone: 'block' },
      { ...block(span('b', ['highlight']), span('c', ['n'])), markDefs: [{ _type: 'note', _key: 'n', tone: 'info' }] },
      { ...item('b', 1, 'check'), tone: 'item' },
    ];
    const { reports } = once(document, { components: { lead: Probe, highlight: Probe, note: Probe, check: Probe } });

    expect(seen.map(fields)).toEqual([{}, {}, { tone: 'info' }, {}]);
    expect(reports).toEqual([]);
  });

  it('renders the content of a type, a style or a mark nothing maps, a list of one as a `bullet` list, and reports it', () => {
    const { html, reports } = once([
      { _type: 'callout', tone: 'info' },
      block(span('a '), { _type: 'badge' }, span('b', ['highlight'])),
      styled('lead', span('c')),
      item('d', 1, 'check'),
      { ...block(span('e', ['n'])), markDefs: [{ _type: 'note', _key: 'n', text: 'aside' }] },
    ]);

    expect(html).toBe('<p>a b</p>c<ul><li>d</li></ul><p>e</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual(['callout', 'badge', 'highlight', 'lead', 'check', 'note'].map((node) => ['node-unmapped', node]));
  });

  it('reads the app\'s own type by the app\'s layers alone, whatever the defaults render its name as', () => {
    const document = [
      { _type: 'h1', title: 'a custom block' },
      { _type: 'normal' },
      { _type: 'list-item' },
      { _type: 'span', text: 'a span at the root' },
      { ...block(span('a', ['link']), span('b', ['s']), { _type: 'strong' }), markDefs: [{ _type: 'strong', _key: 's' }] },
    ];
    const { html, reports } = once(document);
    const mapped = once(document, { components: { h1: 'hr' }, marks: { strong: 'em', link: 'code' } });

    expect(html).toBe('<p>ab</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual(['h1', 'normal', 'list-item', 'span', 'link', 'strong', 'strong'].map((node) => ['node-unmapped', node]));
    expect(mapped.html).toBe('<hr title="a custom block"><p><code>a</code><em>b</em></p>');
    expect(mapped.reports.map(({ node }) => node)).toEqual(['normal', 'list-item', 'span', 'strong']);
  });

  it('maps a type to a name by its fields, and picks its props off them', () => {
    const { html, reports } = once(
      [
        { _type: 'image', _key: 'i', url: '/a.png', alt: 'A', internal: true },
        { ...block(span('a', ['r'])), markDefs: [{ _type: 'reference', _key: 'r', slug: 'about', blank: true }] },
        styled('lead', span('b')),
      ],
      {
        types: {
          image: (node) => ({ name: 'image', props: { src: node.url, alt: node.alt } }),
          lead: 'h2',
        },
        marks: { reference: (node) => ({ name: 'link', props: { href: `/${String(node.slug)}`, target: node.blank === true ? '_blank' : undefined } }) },
        components: { image: 'img' },
      },
    );

    expect(html).toBe('<img src="/a.png" alt="A"><p><a href="/about" target="_blank">a</a></p><h2>b</h2>');
    expect(reports).toEqual([]);
  });

  it('maps a style, a list and an item by `types`, and a decorator by `marks`', () => {
    const { html, reports } = once(
      [styled('h1', span('a', ['strong', 'em'])), item('b'), block(span('c'))],
      { types: { 'h1': 'h2', 'bullet': 'number', 'list-item': null, 'normal': null }, marks: { strong: 'em', em: null } },
    );

    expect(html).toBe('<h2><em>a</em></h2><ol>b</ol>c');
    expect(reports).toEqual([]);
  });

  it('maps a mark by the marks alone, and a type by the types alone', () => {
    const { html, reports } = once(
      [styled('strong', span('x', ['code'])), block(span('y', ['strong']))],
      { types: { strong: 'blockquote', code: 'blockquote' }, marks: { normal: 'em', blockquote: 'em' } },
    );

    expect(html).toBe('<blockquote><code>x</code></blockquote><p><strong>y</strong></p>');
    expect(reports).toEqual([]);
  });

  it('reads a mapping that throws or names nothing as none, and reports it', () => {
    const { html, reports } = once(
      [{ _type: 'a' }, styled('b', span('b'))],
      { types: { a: () => { throw new Error('no'); }, b: (() => ({ props: {} })) as never } },
    );

    expect(html).toBe('b');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'a'], ['node-unmapped', 'b']]);
  });

  it('takes no prototype member for a type, a style, a list, a mark or a field', () => {
    const inherited = Object.assign(Object.create({ style: 'h1', listItem: 'bullet', markDefs: [link('l', '/inherited')] }) as object, block(span('x', ['l'])), { style: undefined });
    const { html, reports } = once([
      { _type: 'constructor' },
      { _type: '__proto__' },
      styled('constructor', span('a')),
      styled('__proto__', span('b')),
      item('c', 1, 'toString'),
      block(span('d', ['constructor', '__proto__', 'toString'])),
      inherited,
    ]);

    expect(html).toBe('ab<ul><li>c</li></ul><p>d</p><p>x</p>');
    expect(reports.map(({ node }) => node)).toEqual(['constructor', '__proto__', 'constructor', '__proto__', 'toString', 'toString', 'constructor', '__proto__', 'l']);
    expect(Object.prototype).not.toHaveProperty('k');
  });

  it('finds an annotation under a prototype-named `_key`, and the first of a `_key` stated twice', () => {
    const { html, reports } = once([{
      ...block(span('a', ['__proto__']), span('b', ['constructor']), span('c', ['twice'])),
      markDefs: [link('__proto__', '/a'), link('constructor', '/b'), link('twice', '/c'), link('twice', '/d'), 'none', { _type: 'link', href: '/e' }],
    }]);

    expect(html).toBe('<p><a href="/a">a</a><a href="/b">b</a><a href="/c">c</a></p>');
    expect(reports).toEqual([]);
  });

  it('lets a field named `__proto__` reach no prototype', () => {
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const document = JSON.parse('[{"_type":"callout","__proto__":{"polluted":true},"tone":"info"},{"_type":"block","children":[]}]') as unknown;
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

    ['constructor', '__proto__', 'toString', 'article.constructor', 'article.length', 'constructor.prototype'].forEach((key) => {
      expect(shown(i18n, { key })).toBe(key);
    });
    expect(shown(i18n, { key: 'article', locale: '__proto__' })).toBe('article');
    expect(reports).toEqual([]);
  });
});

describe('lists', () => {
  const list = (document: unknown[], options: Partial<Options> = {}) => once(document, options).html;

  it('groups the items next to each other of one kind and level into a list', () => {
    expect(list([item('a'), item('b'), block(span('c')), item('d'), item('e', 1, 'number'), item('f', 1, 'number')]))
      .toBe('<ul><li>a</li><li>b</li></ul><p>c</p><ul><li>d</li></ul><ol><li>e</li><li>f</li></ol>');
  });

  it('nests a deeper item inside the item before it, and returns to the list of a level', () => {
    expect(list([item('a', 1), item('b', 2), item('c', 3), item('d', 2), item('e', 1)]))
      .toBe('<ul><li>a<ul><li>b<ul><li>c</li></ul></li><li>d</li></ul></li><li>e</li></ul>');
    expect(list([item('a', 1), item('b', 2, 'number'), item('c', 2), item('d', 1, 'number')]))
      .toBe('<ul><li>a<ol><li>b</li></ol><ul><li>c</li></ul></li></ul><ol><li>d</li></ol>');
  });

  it('nests by one list for each item, however far a `level` goes', () => {
    const one = '<ul><li>a</li></ul>';

    expect(list([item('a', 3)])).toBe(one);
    expect(list([item('a', 1e9)])).toBe(one);
    expect(list([item('a', 1), item('b', 5), item('c', 5)])).toBe('<ul><li>a<ul><li>b</li><li>c</li></ul></li></ul>');
    expect(list([item('a', 1), item('b', 3), item('c', 2)])).toBe('<ul><li>a<ul><li>b</li></ul><ul><li>c</li></ul></li></ul>');
    expect(list([item('a', 1e9), item('b', 1)])).toBe('<ul><li>a</li></ul><ul><li>b</li></ul>');
  });

  it('reads a `level` that is no number of one or more as the first', () => {
    const flat = '<ul><li>a</li><li>b</li></ul>';

    [undefined, 0, -1, Number.NaN, '2', null, {}].forEach((level) => expect(list([item('a', 1), item('b', level)])).toBe(flat));
  });

  it('renders an item of another style than `normal` as that style inside the item', () => {
    expect(list([{ ...styled('h3', span('a')), listItem: 'bullet' }, item('b')])).toBe('<ul><li><h3>a</h3></li><li>b</li></ul>');
  });

  it('renders a list of the app\'s own kind under an entry of its name', () => {
    expect(list([item('a', 1, 'check')], { components: { check: 'menu' } })).toBe('<menu><li>a</li></menu>');
  });

  it('renders a list of the app\'s own kind nothing maps as a `bullet` list, nested too, and reports it', () => {
    const { html, reports } = once([
      styled('h2', span('Title')),
      item('a'),
      item('b', 2, 'check'),
      item('c', 3, 'check'),
      block(span('after')),
    ]);

    expect(html).toBe('<h2>Title</h2><ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li></ul><p>after</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'check'], ['node-unmapped', 'check']]);
  });

  it('renders a list of the app\'s own kind nothing maps by what maps `bullet`, and names that in its report', () => {
    const nested = [item('a'), item('b', 2, 'check')];

    expect(list(nested, { types: { bullet: 'number' } })).toBe('<ol><li>a<ol><li>b</li></ol></li></ol>');
    expect(list(nested, { types: { bullet: () => ({ name: 'bullet', props: { title: 't' } }) } })).toBe('<ul title="t"><li>a<ul title="t"><li>b</li></ul></li></ul>');
    expect(list(nested, { components: { bullet: Link } })).toBe('<a data-link=""><li>a<a data-link=""><li>b</li></a></li></a>');

    const { reports } = once(nested);

    expect(reports.map(({ message }) => message)).toEqual(['\'check\' in the document for key \'k\' is not mapped; it was rendered as \'bullet\'.']);
  });

  it('renders the items of a list of the app\'s own kind without a list where `bullet` renders nothing, and reports it', () => {
    const { html, reports } = once([item('a', 1, 'check')], { types: { bullet: null } });

    expect(html).toBe('<li>a</li>');
    expect(reports.map(({ message }) => message)).toEqual(['\'check\' in the document for key \'k\' is not mapped; its content was rendered without it.']);
  });

  it('nests the items of a list of the app\'s own kind a component renders, which ends no item around it', () => {
    const { html, reports } = once([item('a'), item('b', 2, 'check'), item('c', 3, 'check')], { components: { check: Link } });

    expect(html).toBe('<ul><li>a<a data-link=""><li>b<a data-link=""><li>c</li></a></li></a></li></ul>');
    expect(reports).toEqual([]);
  });

  it('renders the items of a list of the app\'s own kind mapped to `null` without a list, as it renders any content of a name unmapped on purpose', () => {
    expect(list([item('a', 1, 'check')], { components: { check: null } })).toBe('<li>a</li>');
  });

  it('ends every list at a block that is no item', () => {
    expect(list([item('a', 1), item('b', 2), { _type: 'rule' }, item('c', 2)], { components: { rule: 'hr' } }))
      .toBe('<ul><li>a<ul><li>b</li></ul></li></ul><hr><ul><li>c</li></ul>');
    expect(list([item('a'), { ...block(span('b')), listItem: 7 }, item('c')])).toBe('<ul><li>a</li></ul><p>b</p><ul><li>c</li></ul>');
  });
});

describe('marks', () => {
  it('renders the spans next to each other that share a mark inside one element of it', () => {
    const { html, reports } = once([{
      ...block(span('Read '), span('the ', ['l']), span('whole', ['l', 'strong']), span(' guide', ['l']), span('.')),
      markDefs: [link('l', '/guide')],
    }]);

    expect(html).toBe('<p>Read <a href="/guide">the <strong>whole</strong> guide</a>.</p>');
    expect(reports).toEqual([]);
  });

  it('puts outermost the mark the most spans go on sharing, in whatever order a span names its marks', () => {
    expect(once([block(span('a', ['strong', 'em']), span('b', ['em']))]).html).toBe('<p><em><strong>a</strong>b</em></p>');
    expect(once([block(span('a', ['em']), span('b', ['strong', 'em']))]).html).toBe('<p><em>a<strong>b</strong></em></p>');
    expect(once([block(span('a', ['em', 'strong']), span('b', ['strong', 'em']), span('c', ['strong']))]).html)
      .toBe('<p><strong><em>ab</em>c</strong></p>');
    expect(once([block(span('a', ['strong', 'em']), span('b', ['code', 'em']), span('c', ['code']))]).html)
      .toBe('<p><em><strong>a</strong><code>b</code></em><code>c</code></p>');
  });

  it('keeps a mark open while it continues, outside the marks a span opens inside it', () => {
    expect(once([{ ...block(span('A', ['strong']), span('B', ['l', 'strong']), span('C', ['l']), span('D', ['l'])), markDefs: [link('l', '/a')] }]).html)
      .toBe('<p><strong>A<a href="/a">B</a></strong><a href="/a">CD</a></p>');
  });

  it('nests the marks that end together as the toolkit of Portable Text does, in whatever order a span names them', () => {
    const defs = { markDefs: [link('l', '/a'), { _type: 'note', _key: 'n' }, { _type: 'ref', _key: 'B' }] };
    const all = ['strike-through', 'underline', 'code', 'em', 'strong', 'n', 'highlight', 'B'];
    const components = { note: 'i', ref: 'b', highlight: 'mark' };
    const nested = '<p><b><mark><i><strong><em><code><u><s>a</s></u></code></em></strong></i></mark></b></p>';

    expect(once([block(span('a', ['strong', 'em', 'code']))]).html).toBe('<p><strong><em><code>a</code></em></strong></p>');
    expect(once([block(span('a', ['code', 'em', 'strong']))]).html).toBe('<p><strong><em><code>a</code></em></strong></p>');
    expect(once([{ ...block(span('a', ['strong', 'l'])), ...defs }]).html).toBe('<p><a href="/a"><strong>a</strong></a></p>');
    expect(once([{ ...block(span('a', ['l', 'strong']), span('b', ['strong'])), ...defs }]).html).toBe('<p><strong><a href="/a">a</a>b</strong></p>');
    expect(once([{ ...block(span('a', all)), ...defs }], { components })).toEqual({ html: nested, reports: [] });
    expect(once([{ ...block(span('a', [...all].reverse())), ...defs }], { components })).toEqual({ html: nested, reports: [] });
  });

  it('reads a mark a span names twice as one', () => {
    expect(once([block(span('a', ['strong', 'em', 'strong', 'strong']), span('b', ['strong', 'strong']))]).html)
      .toBe('<p><strong><em>a</em>b</strong></p>');
    expect(once([{ ...block(span('a', ['strong', 7, null, { name: 'em' }] as never)) }]).html).toBe('<p><strong>a</strong></p>');
    expect(once([{ ...block({ _type: 'span', text: 'a', marks: 'strong' }) }]).html).toBe('<p>a</p>');
  });

  it('merges nothing across blocks, nor across an inline object', () => {
    expect(once([block(span('a', ['strong'])), block(span('b', ['strong']))]).html).toBe('<p><strong>a</strong></p><p><strong>b</strong></p>');
    expect(once([block(span('a', ['strong']), { _type: 'break' }, span('b', ['strong']))], { components: { break: 'br' } }).html)
      .toBe('<p><strong>a</strong><br><strong>b</strong></p>');
  });

  it('merges across a span of empty text, which renders nothing', () => {
    expect(once([block(span('a', ['strong']), span('', ['strong']), span('b', ['strong']))]).html).toBe('<p><strong>ab</strong></p>');
    expect(once([block(span('a', ['strong']), span(''), span('b', ['strong']))]).html).toBe('<p><strong>ab</strong></p>');
  });

  it('orders the marks of a span by the spans that render something, so a span of empty text ends no run', () => {
    expect(once([block(span('a', ['strong', 'em']), span(''), span('b', ['em']))]).html).toBe('<p><em><strong>a</strong>b</em></p>');
    expect(once([block(span('a', ['strong', 'em']), span('', ['strong']), span(''), span('b', ['em']), span('', ['strong']))]).html)
      .toBe('<p><em><strong>a</strong>b</em></p>');
  });

  it('reads two annotations that render alike as one mark, whatever their `_key`', () => {
    const defs = { markDefs: [link('a', '/x'), link('b', '/x'), link('c', '/y')] };

    expect(once([{ ...block(span('one ', ['a']), span('two', ['b', 'strong']), span(' three', ['a', 'b']), span('four', ['c'])), ...defs }]).html)
      .toBe('<p><a href="/x">one <strong>two</strong> three</a><a href="/y">four</a></p>');
  });

  it('compares the props a mark renders with: a primitive by its value, anything else as the very object', () => {
    const to = { _type: 'reference', _ref: 'p1' };
    const defs = { markDefs: [{ _type: 'ref', _key: 'a', to, n: 1 }, { _type: 'ref', _key: 'b', to: { ...to }, n: 1 }, { _type: 'ref', _key: 'c', to, n: '1' }] };
    const components = { ref: 'i' };
    const none = { onReport: null, components };

    expect(once([{ ...block(span('a', ['a']), span('b', ['a', 'strong']), span('c', ['a'])), ...defs }], none).html).toBe('<p><i>a<strong>b</strong>c</i></p>');
    expect(once([{ ...block(span('a', ['a']), span('b', ['b'])), ...defs }], none).html).toBe('<p><i>a</i><i>b</i></p>');
    expect(once([{ ...block(span('a', ['a']), span('b', ['c'])), ...defs }], none).html).toBe('<p><i>a</i><i>b</i></p>');
    expect(once([{ ...block(span('a', ['a']), span('b', ['b'])), ...defs }], { ...none, marks: { ref: (node) => ({ name: 'ref', props: { title: (node.to as { _ref: string })._ref } }) } }).html)
      .toBe('<p><i title="p1">ab</i></p>');
  });

  it('reads a mark by what it renders as: under one name with the same props, whatever its own name is', () => {
    const marks = { highlight: 'em', big: () => ({ name: 'strong', props: { title: null } }), bold: () => ({ name: 'strong', props: {} }), off: null };

    expect(once([block(span('a', ['em']), span('b', ['highlight']), span('c', ['big']), span('d', ['bold', 'off']), span('e', ['off']))], { marks }).html)
      .toBe('<p><em>ab</em><strong>cd</strong>e</p>');
  });

  it('reports a mark nothing maps once for the spans that share it', () => {
    const { html, reports } = once([block(span('a', ['x', 'strong']), span('b', ['x']), span('c'), span('d', ['x']))]);

    expect(html).toBe('<p><strong>a</strong>bcd</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'x'], ['node-unmapped', 'x']]);
  });

  it('keeps a mark whole beside the marks that render nothing', () => {
    const defs = { markDefs: [{ _type: 'comment', _key: 'c1' }, { _type: 'comment', _key: 'c2' }, link('l', '/a')] };
    const two = (mark: string) => [{ ...block(span('Z', ['c1']), span('A', ['c2', mark]), span('B', [mark])), ...defs }];
    const one = (mark: string) => [{ ...block(span('Z', ['c1']), span('A', ['c1', mark]), span('B', [mark]), span('C', [mark, 'c1'])), ...defs }];

    for (const options of [{ marks: { comment: null } }, { marks: { comment: () => null } }, { components: { comment: null } }]) {
      expect(once(two('l'), options)).toEqual({ html: '<p>Z<a href="/a">AB</a></p>', reports: [] });
      expect(once(two('strong'), options)).toEqual({ html: '<p>Z<strong>AB</strong></p>', reports: [] });
      expect(once(one('l'), options)).toEqual({ html: '<p>Z<a href="/a">ABC</a></p>', reports: [] });
      expect(once(one('strong'), options)).toEqual({ html: '<p>Z<strong>ABC</strong></p>', reports: [] });
    }
  });

  it('keeps a mark whole beside a mark nothing maps, reported once for the spans that share it', () => {
    const { html, reports } = once([block(span('Z', ['x']), span('A', ['x', 'strong']), span('B', ['strong']), span('C', ['strong', 'x']), span('D', ['x']))]);

    expect(html).toBe('<p>Z<strong>ABC</strong>D</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'x'], ['node-unmapped', 'x']]);
  });

  it('renders the spans that name one mark inside one element, whatever its mapping makes anew', () => {
    const defs = { markDefs: [{ _type: 'note', _key: 'a' }, { _type: 'note', _key: 'b' }] };
    const options = { onReport: null, components: { note: 'span', mark: 'mark' }, marks: { note: () => ({ name: 'note', props: { tags: [] } }), highlight: () => ({ name: 'mark', props: { tags: [] } }) } };

    expect(once([{ ...block(span('a', ['a']), span('b', ['a', 'strong']), span('c', ['a'])), ...defs }], options).html).toBe('<p><span>a<strong>b</strong>c</span></p>');
    expect(once([block(span('a', ['highlight']), span('b', ['highlight', 'strong']), span('c', ['highlight']))], options).html).toBe('<p><mark>a<strong>b</strong>c</mark></p>');
    expect(once([{ ...block(span('a', ['a']), span('b', ['b'])), ...defs }], options).html).toBe('<p><span>a</span><span>b</span></p>');
  });

  it('reads the annotations of each block by its own `markDefs`', () => {
    const { html, reports } = once([
      { ...block(span('a', ['l'])), markDefs: [link('l', '/a')] },
      { ...block(span('b', ['l'])), markDefs: [link('l', '/b')] },
      block(span('c', ['l'])),
    ]);

    expect(html).toBe('<p><a href="/a">a</a></p><p><a href="/b">b</a></p><p>c</p>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'l']]);
  });

  it('takes the app\'s marks over the defaults', () => {
    const { html } = once(
      [block(span('x', ['strong', 'highlight', 'em']))],
      { marks: { highlight: 'mark', em: null }, components: { mark: 'mark' } },
    );

    expect(html).toBe('<p><mark><strong>x</strong></mark></p>');
  });
});

describe('the component map', () => {
  it('renders a name as another element or as a component, with the entry\'s props on top', () => {
    const { html } = once(
      [{ ...block(span('a '), span('docs', ['l'])), markDefs: [link('l', '/docs')] }],
      { components: { normal: 'div', link: { component: Link, props: { rel: 'noopener' } } } },
    );

    expect(html).toBe('<div>a <a data-link="" href="/docs" rel="noopener">docs</a></div>');
  });

  it('lets the usage outrank the config, and `null` unmap a name without a report', () => {
    const { html, reports } = once(
      [block(span('a', ['strong', 'em']))],
      { components: { strong: 'b', em: 'i' } },
      { components: { strong: null, em: 'em', normal: undefined } },
    );

    expect(html).toBe('<p><em>a</em></p>');
    expect(reports).toEqual([]);
  });

  it('hands a component every field of a type of the app\'s own, and a native element those of its allowlist', () => {
    const document = [{ _type: 'figure', _key: 'f', title: 'A', onclick: 'alert(1)', style: 'color:red', data: { a: 1 } }, block(span('a'))];
    const native = once(document, { components: { figure: 'figure' } });
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const component = once(document, { components: { figure: Probe } });

    expect(native.html).toBe('<figure title="A"></figure><p>a</p>');
    expect(native.reports.map(({ code, node, attribute }) => [code, node, attribute])).toEqual([
      ['attribute-dropped', 'figure', 'onclick'],
      ['attribute-dropped', 'figure', 'style'],
      ['attribute-dropped', 'figure', 'data'],
    ]);
    expect(seen.map(fields)).toEqual([{ title: 'A', onclick: 'alert(1)', style: 'color:red', data: { a: 1 } }]);
    expect(component.reports).toEqual([]);
  });

  it('renders a void element without children', () => {
    expect(once([styled('rule', span('gone'))], { components: { rule: 'hr' } }).html).toBe('<hr>');
  });
});

describe('a URL from a document', () => {
  const linked = (href: unknown) => [{ ...block(span('a', ['l'])), markDefs: [link('l', href)] }];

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

  it('is checked on a component too, and in a field of a type of the app\'s own', () => {
    const component = once(linked('javascript:x'), { components: { link: Link } });
    const custom = once([{ _type: 'card', href: 'javascript:x', src: 'javascript:y' }, block(span('a'))], { components: { card: Link } });

    expect(component.html).toBe('<p><a data-link="">a</a></p>');
    expect(component.reports.map(({ code }) => code)).toEqual(['url-blocked']);
    expect(custom.html).toBe('<a data-link=""></a><p>a</p>');
    expect(custom.reports.map(({ code, attribute }) => [code, attribute])).toEqual([['url-blocked', 'href'], ['url-blocked', 'src']]);
  });

  it('is dropped when it is no string, and left out when the annotation has none', () => {
    const object = once(linked({ toString: () => 'javascript:x' }));
    const none = once([{ ...block(span('a', ['l'])), markDefs: [{ _type: 'link', _key: 'l' }] }]);

    expect(object.html).toBe('<p><a>a</a></p>');
    expect(object.reports.map(({ code }) => code)).toEqual(['url-blocked']);
    expect(none).toEqual({ html: '<p><a>a</a></p>', reports: [] });
  });

  it('is never read through the parser', () => {
    const { html } = once([{ ...block(span('{name}', ['l'])), markDefs: [link('l', '/{name}')] }], {}, { params: { name: 'javascript:x' } });

    expect(html).toBe('<p><a href="/{name}">javascript:x</a></p>');
  });
});

describe('nesting', () => {
  it('renders as text a document the map would render into markup that does not parse back', () => {
    const cases: [unknown[], Partial<Options>][] = [
      [[{ ...block(span('a', ['l', 'm'])), markDefs: [link('l', '/a'), link('m', '/b')] }], {}],
      [[block(span('a', ['strong']))], { components: { strong: 'div' } }],
      [[{ ...styled('h2', span('a')), listItem: 'bullet' }], { components: { 'list-item': 'p' } }],
      [[item('a')], { types: { bullet: 'list-item' } }],
      [[block(span('a', ['x']))], { components: { x: 'p' } }],
    ];

    cases.forEach(([document, options]) => {
      const { html, reports } = once(document, options);

      expect(html).toBe('a');
      expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    });
  });

  it('ends an open item by an item inside it past a `div`, as a browser does, but not past an element that bounds its search', () => {
    const ended = once([item('a'), item('b', 2)], { components: { bullet: 'div' } });
    const bounded = once([item('a'), item('b', 2)], { components: { bullet: 'section' } });

    expect(ended.html).toBe('a\nb');
    expect(ended.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(bounded).toEqual({ html: '<section><li>a<section><li>b</li></section></li></section>', reports: [] });
  });

  it('renders the text of blocks on lines of their own, and of spans as it runs', () => {
    const { html } = once([block(span('Hello'), span(' you', ['strong', 'code'])), item('c'), item('d')], { components: { code: 'div' } });

    expect(html).toBe('Hello you\nc\nd');
  });

  it('checks a component in the place of the element its name renders by default, and one of the app\'s own type in none', () => {
    const inside = once([block(span('a', ['strong']))], { components: { strong: 'div', normal: Link } });
    const own = once([block(span('a'), { _type: 'h1' })], { components: { h1: Link } });

    expect(inside.html).toBe('a');
    expect(inside.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(own).toEqual({ html: '<p>a<a data-link=""></a></p>', reports: [] });
  });

  it('checks what a component of a name of the app\'s own holds where it stands', () => {
    const { html, reports } = once([block(span('a', ['note', 'strong']))], { components: { note: Link, strong: 'div' } });

    expect(html).toBe('a');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });

  it('checks a list of the app\'s own kind nothing maps as the `bullet` list it renders as', () => {
    const components = { bullet: Link, 'list-item': 'span' };
    const own = once([item('a'), item('b', 2, 'check')], { components });
    const bullet = once([item('a'), item('b', 2)], { components });

    expect(own.html).toBe(bullet.html);
    expect(own.reports.map(({ code }) => code)).toEqual(['node-unmapped', 'nesting-invalid']);
    expect(bullet.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });
});

describe('a document of hostile size', () => {
  const marked = (count: number) => [block(span('x', Array.from({ length: count }, (_, index) => `m${index}`)))];
  const rising = (count: number) => Array.from({ length: count }, (_, index) => item('x', index + 1));
  const quiet = { onReport: null };

  it('renders at most 32 elements deep, the lists, the items and the marks counted', () => {
    expect(once(rising(16), quiet).html).toBe(`${'<ul><li>x'.repeat(16)}${'</li></ul>'.repeat(16)}`);
    expect(once(rising(17), quiet).html).toBe('k');
    expect(once([...rising(15), { ...styled('h2', span('x')), listItem: 'bullet', level: 16 }], quiet).html).toBe('k');
    expect(once(marked(31), quiet).html).toBe('<p>x</p>');
    expect(once(marked(32), quiet).html).toBe('k');
    expect(once([...rising(14), { ...block(span('x', ['strong', 'em'])), listItem: 'bullet', level: 15 }], quiet).html).toContain('<strong><em>x</em></strong>');
    expect(once([...rising(14), { ...block(span('x', ['strong', 'em', 'code'])), listItem: 'bullet', level: 15 }], quiet).html).toBe('k');
    expect(once([...rising(16), block(span('x'), { _type: 'badge' })], quiet).html).toContain('<p>x</p>');
  });

  it('takes 10,000 items of rising level for no document, without recursing over them', () => {
    expect(once(rising(10_000), quiet).html).toBe('k');
    expect(once(marked(10_000), quiet).html).toBe('k');
  });

  it('renders one mark a span names 10,000 times', () => {
    expect(once([block(span('x', Array.from({ length: 10_000 }, () => 'strong')))]).html).toBe('<p><strong>x</strong></p>');
  });
});

describe('a catalogue the core did not dot-notate', () => {
  it('renders the text of a document as it is, with one report', () => {
    const { i18n, reports } = setup({}, {}, { preprocess: 'none' });

    expect(shown(i18n, { key: 'article', params: { name: 'Ann' } })).toBe('<h2>Hi {name}</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>');
    expect(reports.map(({ code }) => code)).toEqual(['text-raw']);
  });
});

describe('hydration', () => {
  it('takes over the markup the server rendered, without a mismatch', () => {
    const { i18n, reports } = setup();
    const target = document.createElement('div');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    target.innerHTML = ARTICLE_BODY;

    const heading = target.querySelector('h2');
    const anchor = target.querySelector('a');
    const component = hydrate(Page, { target, props: { i18n, props: { key: 'article', params: { name: 'Ann' } } } });

    flushSync();

    expect(warn).not.toHaveBeenCalled();
    expect(target.querySelector('h2')).toBe(heading);
    expect(target.querySelector('a')).toBe(anchor);
    expect(target.innerHTML.replace(/<!--[^>]*-->/g, '')).toBe(ARTICLE);
    expect(reports).toEqual([]);
    warn.mockRestore();
    void unmount(component);
  });
});

describe('reports', () => {
  const unknown = [block(span('a', ['x']))];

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
    const first = pipe([portableText({ onReport: null }), other(['plain'])]);
    const last = pipe([other(), portableText({ onReport: null })]);
    const middle = pipe([other(), portableText({ onReport: null }), other(['plain'], 'third')]);

    [first, last, middle].forEach((i18n) => expect(shown(i18n, ANN)).toBe(ARTICLE));
    expect(shown(first, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(last, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(middle, { key: 'plain' })).toBe('<span data-format="third">Hello!</span>');
    expect(shown(middle, { key: 'missing' })).toBe('<span data-format="other">missing</span>');
  });

  it('leaves a document to a format applied after it that takes its key', () => {
    const i18n = pipe([portableText({ onReport: null }), other(['article'])]);

    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
  });

  it('renders as the first format a message no format takes, as text', () => {
    const i18n = pipe([portableText({ onReport: null }), other(['x'])]);

    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
  });

  it('takes the keys of a stated `match` alone, and reports one that holds no document', () => {
    const reports: Report[] = [];
    const i18n = pipe([other(), portableText({ onReport: (report) => reports.push(report), match: [/^docs\./, 'plain'] })], {
      'docs.a': [block(span('a'))],
    });

    expect(shown(i18n, { key: 'docs.a' })).toBe('<p>a</p>');
    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
    expect(reports).toEqual([]);
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
    expect(reports).toMatchObject([{ code: 'document-missing', key: 'plain', locale: 'en' }]);
  });

  it('chooses again as the active locale and the tables change', async () => {
    const i18n = pipe([other(), portableText({ onReport: null })]);
    const page = render(i18n, () => ({ key: 'late' }));

    expect(page.html()).toBe('<span data-format="other">late</span>');

    i18n.addTranslations({ en: { late: [block(span('now'))] } });
    flushSync();
    expect(page.html()).toBe('<p>now</p>');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.html()).toBe('<span data-format="other">late</span>');
    page.destroy();
  });

  it('composes with the formats of a `T` another copy of a package made, replacing its own where it stands', () => {
    const i18n = pipe([foreign([entry('html'), entry('portableText', () => true), entry('markdown', (_, { key }) => key === 'plain')]), portableText({ onReport: null })]);

    expect(formatsOf(i18n)?.map(({ name }) => name)).toEqual(['html', 'portableText', 'markdown']);
    expect(shown(i18n, ANN)).toBe(ARTICLE);
    expect(shown(i18n, { key: 'plain' })).toBe('<span data-format="markdown">Hello!</span>');
    expect(shown(i18n, { key: 'missing' })).toBe('<span data-format="html">missing</span>');
  });

  it('refuses a `match` that is no list, or holds an entry that is no matcher', () => {
    expect(() => portableText({ onReport: null, match: 'article' as never })).toThrow(TypeError);
    expect(() => portableText({ onReport: null, match: [1] as never })).toThrow(/portableText's `match`/);
  });

  it('shares no state between instances', () => {
    const extension = portableText({ onReport: null });
    const one = extension(new I18n(CONFIG));
    const two = extension(new I18n({ ...CONFIG, initLocale: 'cs' }));

    expect(shown(one, ANN)).toBe(ARTICLE);
    expect(shown(two, ANN)).toBe(ARTICLE_CS);
  });
});
