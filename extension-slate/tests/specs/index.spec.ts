import { I18n } from '@sveltekit-i18n/base';
import { flushSync } from 'svelte';
import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';

import slate from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Other from '../components/Other.svelte';
import { ARTICLE, ARTICLE_CS, CONFIG } from '../data';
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
    extensions: [slate({ onReport: (report) => reports.push(report), ...options })],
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

const text = (value: string, marks: Record<string, unknown> = {}) => ({ type: 'text', text: value, ...marks });
const paragraph = (...children: unknown[]) => ({ type: 'paragraph', children });

describe('the extension', () => {
  it('adds `T` to the instance it receives and returns that instance', () => {
    const i18n = new I18n(CONFIG);
    const augmented = slate({ onReport: null })(i18n);

    expect(augmented).toBe(i18n);
    expect(typeof augmented.T).toBe('function');
  });

  it('is harmless applied twice', () => {
    const extension = slate({ onReport: null });
    const i18n = extension(new I18n(CONFIG));
    const { T } = i18n;

    expect(extension(i18n).T).toBe(T);
  });

  it('replaces a `T` it made, and refuses one another extension added', () => {
    const i18n = slate({ onReport: null })(new I18n(CONFIG));

    expect(formatsOf(slate({ onReport: null })(i18n))?.map(({ name }) => name)).toEqual(['slate']);
    expect(() => slate({ onReport: null })(Object.assign(new I18n(CONFIG), { T: Other }))).toThrow(TypeError);
  });

  it('refuses to be used without its options, or after the instance was replaced', () => {
    expect(() => (slate as unknown as () => unknown)()).toThrow(/factory of the options/);
    expect(() => (slate as unknown as (i18n: unknown) => unknown)(new I18n(CONFIG))).toThrow(/factory of the options/);
    expect(() => slate({ onReport: null })({ instance: new I18n(CONFIG) } as never)).toThrow(/needs the instance itself/);
  });

  it('leaves `t` and the tables as they were', () => {
    const { i18n } = setup();

    expect(i18n.t('plain')).toBe('Hello!');
    expect(i18n.t('article.0.children.0.text', { name: 'Ann' })).toBe('Hi Ann');
    expect(i18n.rawTranslations.en.article).toBe(CONFIG.translations.en.article);
  });
});

describe('<T>', () => {
  it('renders a document, each text leaf through the parser', () => {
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

  it('hands each leaf\'s own key and `args` to the parser, in the locale the document was read in', () => {
    const calls: unknown[][] = [];
    const { i18n } = setup({}, {}, {
      parser: { parse: (value: unknown, params: unknown[], locale: string, key: string) => (calls.push([value, params, locale, key]), String(value)) },
    });

    shown(i18n, { key: 'article', params: { name: 'Ann' }, args: [{ strict: true }], locale: 'cs' });

    expect(calls[0]).toEqual(['Ahoj {name}', [{ name: 'Ann' }, { strict: true }], 'cs', 'article.0.children.0.text']);
    expect(calls.map(([, , , key]) => key)).toEqual([
      'article.0.children.0.text',
      'article.1.children.0.text',
      'article.1.children.1.children.0.text',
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

    i18n.addTranslations({ cs: { article: [paragraph(text('Nové {name}'))] } });
    flushSync();
    expect(page.html()).toBe('<p>Nové Bob</p>');
    page.destroy();
  });

  it('reads a document under a nested key and under a flat one', () => {
    const { i18n, reports } = setup({}, {
      page: { intro: [paragraph(text('nested {name}'))] },
      'flat.intro': [paragraph(text('flat {name}'))],
      'half.flat': { intro: [paragraph(text('half {name}'))] },
      mixed: { 'a.b': { c: { 'd.e': [paragraph(text('mixed {name}'))] } } },
      'both.ways': 'a string',
      both: { 'ways.doc': [paragraph(text('found {name}'))] },
    });

    expect(shown(i18n, { key: 'page.intro', params: { name: 'Ann' } })).toBe('<p>nested Ann</p>');
    expect(shown(i18n, { key: 'flat.intro', params: { name: 'Ann' } })).toBe('<p>flat Ann</p>');
    expect(shown(i18n, { key: 'half.flat.intro', params: { name: 'Ann' } })).toBe('<p>half Ann</p>');
    expect(shown(i18n, { key: 'mixed.a.b.c.d.e', params: { name: 'Ann' } })).toBe('<p>mixed Ann</p>');
    expect(shown(i18n, { key: 'both.ways.doc', params: { name: 'Ann' } })).toBe('<p>found Ann</p>');
    expect(reports).toEqual([]);
  });

  it('reads a key against a table that spells it every way in a bounded search', () => {
    // Every split of the key leads back to the same object, and none ends in a document.
    const loop: Record<string, unknown> = {};

    for (let length = 1; length <= 40; length += 1) loop[Array(length).fill('x').join('.')] = loop;

    const { i18n } = setup({}, { loop }, { preprocess: 'none' });
    const key = `loop.${Array(40).fill('x').join('.')}.y`;

    expect(shown(i18n, { key })).not.toContain('<p>');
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

  it('renders nothing for a leaf of empty text, and never asks the parser for it', () => {
    const parse = vi.fn((value: unknown) => String(value));
    const { i18n } = setup({}, { k: [paragraph(text('', { bold: true }), text('a'))] }, { parser: { parse } });

    expect(shown(i18n, { key: 'k' })).toBe('<p>a</p>');
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('takes for a document only the shape of one', () => {
    const deep = (levels: number): unknown => (levels === 0 ? text('deep') : { type: 'quote', children: [deep(levels - 1)] });
    const not = [
      [],
      [text('a leaf at the root')],
      [paragraph('a string')],
      [paragraph({ type: 'text' })],
      [paragraph(text('a')), 'a string'],
      [{ type: 'paragraph', children: 'none' }],
      { 0: paragraph(text('an object')) },
      [deep(33)],
    ];

    not.forEach((value) => expect(once(value).html).toBe('k'));
    expect(once([deep(32)]).html).toBe(`${'<blockquote>'.repeat(32)}deep${'</blockquote>'.repeat(32)}`);
    expect(once([{ type: 'paragraph', children: [] }]).html).toBe('<p></p>');
  });

  it('leaves a Portable Text document to that format, and takes an element that merely carries `_type`', () => {
    const portable = [{ _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'a', marks: [] }] }];
    const typed = [{ _type: 'block', type: 'paragraph', children: [text('a', { bold: true })] }, { _type: 'x', type: 'quote', children: [text('b')] }];

    expect(once(portable)).toEqual({ html: 'k', reports: [] });
    // A member of another `_type` beside a text block is Portable Text's own type, whatever its `children` hold.
    expect(once([{ _type: 'figure', type: 'quote', children: [text('a')] }, ...portable])).toEqual({ html: 'k', reports: [] });
    expect(once([{ _type: 'gallery', children: ['a.jpg'] }, ...portable])).toEqual({ html: 'k', reports: [] });
    expect(once(typed)).toEqual({ html: '<p><strong>a</strong></p><blockquote>b</blockquote>', reports: [] });
  });

  it('takes no value that holds one object twice for a document, by the default `match` either', () => {
    let shared: unknown = text('a');

    for (let level = 0; level < 30; level += 1) shared = { type: 'quote', children: [shared, shared] };

    const cyclic: { type: string; children: unknown[] } = { type: 'quote', children: [] };

    cyclic.children.push(cyclic, cyclic);

    // The core dot-notates a table under `'full'`, which walks every path of it.
    const { i18n, reports } = setup({}, { shared: [shared], cyclic: [cyclic] }, { preprocess: 'none' });
    const composed = new I18n({
      ...CONFIG,
      preprocess: 'none',
      translations: { en: { shared: [shared] } },
      extensions: [other(), slate({ onReport: null })] as never,
    }) as unknown as I18n & { T: Component<any> };

    expect(shown(i18n, { key: 'shared' })).not.toContain('<blockquote>');
    expect(shown(i18n, { key: 'cyclic' })).not.toContain('<blockquote>');
    expect(shown(composed, { key: 'shared' })).toContain('data-format="other"');
    expect(reports).toEqual([]);
  });
});

describe('the fallback locale', () => {
  it('renders a document the locale lacks, whole and with its own text', () => {
    const { i18n, reports } = setup({}, { only: [paragraph(text('English {name}'))] }, { fallbackLocale: 'en' });

    expect(shown(i18n, { key: 'only', params: { name: 'Ann' }, locale: 'cs' })).toBe('<p>English Ann</p>');
    expect(reports).toEqual([]);
  });

  it('never mixes the locales of one document', () => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { k: [paragraph(text('one'), text(' two'))] },
        cs: { k: [paragraph(text('jedna'))] },
      },
      extensions: [slate({ onReport: (report) => reports.push(report) })],
    });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('<p>jedna</p>');
    expect(reports).toEqual([]);
  });

  it('renders the message the locale holds rather than a document of its fallback locale', () => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { k: [paragraph(text('English'))], deep: { k: [paragraph(text('English'))] } },
        cs: { 'k': 'Jen text', 'deep.k': 'Hluboko' },
      },
      extensions: [slate({ onReport: (report) => reports.push(report) })],
    });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('Jen text');
    expect(shown(i18n, { key: 'deep.k', locale: 'cs' })).toBe('Hluboko');
    expect(shown(i18n, { key: 'k', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('ends the search at a locale that holds a Portable Text document under the key', () => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { k: [paragraph(text('English'))] },
        cs: { k: [{ _type: 'block', children: [{ _type: 'span', text: 'Portable' }] }] },
      },
      extensions: [slate({ onReport: (report) => reports.push(report) })],
    });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'k', locale: 'en' })).toBe('<p>English</p>');
    expect(reports).toEqual([]);
  });

  it('goes on past a locale whose value under the key is too deep for any format to render', () => {
    const span = (marks: number) => ({ _type: 'span', text: 'x', marks: Array.from({ length: marks }, (_, index) => `m${index}`) });
    const marked = [{ _type: 'block', children: [span(33)] }];
    const rising = Array.from({ length: 20 }, (_, index) => ({ _type: 'block', children: [span(0)], listItem: 'bullet', level: index + 1 }));
    const nested = (levels: number): unknown => (levels === 0 ? text('deep') : { type: 'quote', children: [nested(levels - 1)] });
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
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: Object.fromEntries(keys.map((key) => [key, [paragraph(text('English'))]])),
        cs: { marked, rising, nested: [nested(33)], quoted: { type: 'doc', content: [quoted(32)] }, strong, doubled, cited: { nodeType: 'document', data: {}, content: [cited(32)] }, bold },
      },
      extensions: [slate({ onReport: (report) => reports.push(report) })],
    });

    keys.forEach((key) => expect(shown(i18n, { key, locale: 'cs' })).toBe('<p>English</p>'));
    expect(reports).toEqual([]);
  });

  it('ends the search at a locale that holds a ProseMirror document under the key', () => {
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { k: [paragraph(text('English'))], empty: [paragraph(text('English'))], none: [paragraph(text('English'))] },
        cs: {
          k: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ProseMirror' }] }] },
          empty: { type: 'doc' },
          none: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text' }] }] },
        },
      },
      extensions: [slate({ onReport: null })],
    });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
  });

  it('ends the search at a ProseMirror document whose mark holds a list with a hole, and reads no length of it', () => {
    const marked = (list: unknown[]) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'x', attrs: { list } }] }] }] });
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      preprocess: 'none',
      translations: {
        en: { holed: [paragraph(text('English'))], empty: [paragraph(text('English'))], vast: [paragraph(text('English'))] },
        // eslint-disable-next-line no-sparse-arrays
        cs: { holed: marked([, 1]), empty: marked(new Array(2)), vast: marked(new Array(1e8)) },
      },
      extensions: [slate({ onReport: null })],
    });

    expect(shown(i18n, { key: 'holed', locale: 'cs' })).toBe('holed');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'vast', locale: 'cs' })).toBe('vast');
  });

  it('ends the search at a locale that holds a Contentful document under the key', () => {
    const i18n = new I18n({
      ...CONFIG,
      fallbackLocale: 'en',
      translations: {
        en: { k: [paragraph(text('English'))], empty: [paragraph(text('English'))], none: [paragraph(text('English'))] },
        cs: {
          k: { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', value: 'Contentful', marks: [], data: {} }] }] },
          empty: { nodeType: 'document', data: {} },
          none: { nodeType: 'document', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: [{ nodeType: 'text', marks: [], data: {} }] }] },
        },
      },
      extensions: [slate({ onReport: null })],
    });

    expect(shown(i18n, { key: 'k', locale: 'cs' })).toBe('k');
    expect(shown(i18n, { key: 'empty', locale: 'cs' })).toBe('empty');
    expect(shown(i18n, { key: 'none', locale: 'cs' })).toBe('<p>English</p>');
  });

  it('reads nothing of another locale without one', () => {
    const { i18n } = setup({}, { only: [paragraph(text('English'))] });

    expect(shown(i18n, { key: 'only', locale: 'cs' })).toBe('only');
  });

  it('survives a core without `fallbackLocales`', () => {
    const i18n = new I18n({ ...CONFIG, fallbackLocale: 'en' });

    Object.defineProperty(i18n, 'fallbackLocales', { value: undefined });

    const augmented = slate({ onReport: null })(i18n);

    expect(shown(augmented, { key: 'article', params: { name: 'Ann' } })).toBe(ARTICLE);
    expect(shown(augmented, { key: 'missing', locale: 'cs' })).toBe('missing');
  });
});

describe('the vocabulary', () => {
  it('renders the blocks of Strapi by default', () => {
    const { html, reports } = once([
      { type: 'heading', level: 1, children: [text('Title')] },
      { type: 'list', format: 'ordered', children: [{ type: 'list-item', children: [text('one')] }] },
      { type: 'list', format: 'unordered', children: [{ type: 'list-item', children: [text('two')] }] },
      { type: 'quote', children: [text('quoted')] },
      { type: 'code', children: [text('const a = 1;')] },
      { type: 'image', image: { url: '/a.png', alternativeText: 'A', width: 10, height: 20 }, children: [text('')] },
    ]);

    expect(html).toBe('<h1>Title</h1><ol><li>one</li></ol><ul><li>two</li></ul><blockquote>quoted</blockquote><pre>const a = 1;</pre>'
      + '<img src="/a.png" alt="A" width="10" height="20">');
    expect(reports).toEqual([]);
  });

  it('nests several marks of one leaf in a stable order', () => {
    const marks = { bold: true, italic: true, underline: true, strikethrough: true, code: true };
    const reversed = Object.fromEntries(Object.entries(marks).reverse());
    const nested = '<p><strong><em><u><s><code>x</code></s></u></em></strong></p>';

    expect(once([paragraph(text('x', marks))]).html).toBe(nested);
    expect(once([paragraph(text('x', reversed))]).html).toBe(nested);
    expect(once([paragraph(text('x', { bold: 'yes', italic: false }))]).html).toBe('<p>x</p>');
  });

  it('renders the children of an unknown type and reports it', () => {
    const { html, reports } = once([paragraph(text('a '), { type: 'mention', user: 'ann', children: [text('Ann')] })]);

    expect(html).toBe('<p>a Ann</p>');
    expect(reports).toMatchObject([{ code: 'node-unmapped', key: 'k', locale: 'en', node: 'mention' }]);
  });

  it('renders an element without a type as its children and reports it', () => {
    const { html, reports } = once([{ children: [text('a')] }, { type: 7, children: [text('b')] }]);

    expect(html).toBe('ab');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', undefined], ['node-unmapped', undefined]]);
  });

  it('renders a type of the app\'s own under an entry of its name', () => {
    const { html, reports } = once([{ type: 'callout', children: [text('a')] }], { components: { callout: 'aside' } });

    expect(html).toBe('<aside>a</aside>');
    expect(reports).toEqual([]);
  });

  it('maps a type to a name by its fields, and picks its props off them', () => {
    const { html, reports } = once(
      [{ _type: 'x', type: 'block', style: 'h3', children: [{ type: 'ref', href: '/a', blank: true, children: [text('a')] }] }],
      {
        elements: {
          block: (node) => (node.style === 'h3' ? 'heading3' : 'paragraph'),
          ref: (node) => ({ name: 'link', props: { href: node.href, target: node.blank === true ? '_blank' : undefined } }),
        },
      },
    );

    expect(html).toBe('<h3><a href="/a" target="_blank">a</a></h3>');
    expect(reports).toEqual([]);
  });

  it('renders the children alone of a type mapped to `null`, without a report', () => {
    const { html, reports } = once([{ type: 'wrapper', children: [paragraph(text('a'))] }], { elements: { wrapper: null } });

    expect(html).toBe('<p>a</p>');
    expect(reports).toEqual([]);
  });

  it('reads a mapping that throws or names nothing as none, and reports it', () => {
    const { html, reports } = once(
      [{ type: 'a', children: [text('a')] }, { type: 'b', children: [text('b')] }],
      { elements: { a: () => { throw new Error('no'); }, b: (() => ({ props: {} })) as never } },
    );

    expect(html).toBe('ab');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'a'], ['node-unmapped', 'b']]);
  });

  it('takes the app\'s marks over and after the defaults', () => {
    const { html } = once(
      [paragraph(text('x', { bold: true, highlight: true, italic: true }))],
      { marks: { highlight: 'mark', italic: null }, components: { mark: 'mark' } },
    );

    expect(html).toBe('<p><strong><mark>x</mark></strong></p>');
  });

  it('maps a mark by the marks alone, and an element by the elements alone', () => {
    const { html, reports } = once(
      [paragraph(text('x', { code: true })), { type: 'bold', children: [text('y', { bold: true })] }],
      { elements: { bold: 'quote', italic: 'quote' }, marks: { paragraph: 'italic' } },
    );

    expect(html).toBe('<p><code>x</code></p><blockquote><strong>y</strong></blockquote>');
    expect(reports).toEqual([]);
  });

  it('takes no prototype member for a type, a mark or a field', () => {
    const inherited = Object.assign(Object.create({ type: 'quote', bold: true, children: [text('inherited')] }) as object, { text: 'x' });
    const { html, reports } = once([
      { type: 'constructor', children: [text('a')] },
      { type: '__proto__', children: [text('b')] },
      { type: 'toString', children: [text('c', { constructor: true })] },
      paragraph(inherited),
    ]);

    expect(html).toBe('abc<p>x</p>');
    expect(reports.map(({ node }) => node)).toEqual(['constructor', '__proto__', 'toString']);
    expect(Object.prototype).not.toHaveProperty('k');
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

describe('the component map', () => {
  it('renders a name as another element or as a component, with the entry\'s props on top', () => {
    const { html } = once(
      [paragraph(text('a '), { type: 'link', url: '/docs', children: [text('docs')] })],
      { components: { paragraph: 'div', link: { component: Link, props: { rel: 'noopener' } } } },
    );

    expect(html).toBe('<div>a <a data-link="" href="/docs" rel="noopener">docs</a></div>');
  });

  it('lets the usage outrank the config, and `null` unmap a name without a report', () => {
    const { html, reports } = once(
      [paragraph(text('a', { bold: true, italic: true }))],
      { components: { bold: 'b', italic: 'i' } },
      { components: { bold: null, italic: 'em', paragraph: undefined } },
    );

    expect(html).toBe('<p><em>a</em></p>');
    expect(reports).toEqual([]);
  });

  it('hands a component every prop of its part, and a native element those of its allowlist', () => {
    const elements: Options['elements'] = {
      link: (node) => ({ name: 'link', props: { href: node.url, rel: node.rel, onclick: 'alert(1)', style: 'color:red', data: { a: 1 } } }),
    };
    const document = [paragraph({ type: 'link', url: '/a', rel: 'me', children: [text('a')] })];
    const native = once(document, { elements });
    const seen: Record<string, unknown>[] = [];
    const Probe = ((_: unknown, props: Record<string, unknown>) => void seen.push({ ...props })) as unknown as Component<any>;
    const component = once(document, { elements, components: { link: Probe } });

    expect(native.html).toBe('<p><a href="/a" rel="me">a</a></p>');
    expect(native.reports.map(({ code, node, attribute }) => [code, node, attribute])).toEqual([
      ['attribute-dropped', 'link', 'onclick'],
      ['attribute-dropped', 'link', 'style'],
      ['attribute-dropped', 'link', 'data'],
    ]);
    expect(seen).toMatchObject([{ href: '/a', rel: 'me', onclick: 'alert(1)', style: 'color:red', data: { a: 1 } }]);
    expect(component.reports).toEqual([]);
  });

  it('renders a void element without children', () => {
    expect(once([{ type: 'rule', children: [text('gone')] }], { components: { rule: 'hr' } }).html).toBe('<hr>');
  });
});

describe('a URL from a document', () => {
  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:x',
    '‮javascript:alert(1)',
  ])('is dropped and reported when its scheme is not allowed: %j', (url) => {
    const { html, reports } = once([paragraph({ type: 'link', url, children: [text('a')] })]);

    expect(html).toBe('<p><a>a</a></p>');
    expect(reports).toMatchObject([{ code: 'url-blocked', node: 'link', attribute: 'href' }]);
  });

  it.each(['/docs', '#top', 'https://example.com/a?b=c', 'mailto:a@example.com', 'tel:+420123', '../a'])('passes when relative or of an allowed scheme: %j', (url) => {
    const { html, reports } = once([paragraph({ type: 'link', url, children: [text('a')] })]);

    expect(html).toBe(`<p><a href="${url}">a</a></p>`);
    expect(reports).toEqual([]);
  });

  it('is checked on a component too, and as the source of an image', () => {
    const link = once([paragraph({ type: 'link', url: 'javascript:x', children: [text('a')] })], { components: { link: Link } });
    const image = once([{ type: 'image', image: { url: 'javascript:x', alternativeText: 'A' }, children: [text('')] }]);

    expect(link.html).toBe('<p><a data-link="">a</a></p>');
    expect(link.reports.map(({ code }) => code)).toEqual(['url-blocked']);
    expect(image.html).toBe('<img alt="A">');
    expect(image.reports.map(({ code, attribute }) => [code, attribute])).toEqual([['url-blocked', 'src']]);
  });

  it('is dropped when it is no string', () => {
    const { html, reports } = once([paragraph({ type: 'link', url: { toString: () => 'javascript:x' }, children: [text('a')] })]);

    expect(html).toBe('<p><a>a</a></p>');
    expect(reports.map(({ code }) => code)).toEqual(['url-blocked']);
  });

  it('is never read through the parser', () => {
    const { html } = once([paragraph({ type: 'link', url: '/{name}', children: [text('{name}')] })], {}, { params: { name: 'javascript:x' } });

    expect(html).toBe('<p><a href="/{name}">javascript:x</a></p>');
  });
});

describe('nesting', () => {
  it('renders as text a document the map would render into markup that does not parse back', () => {
    const cases = [
      [paragraph(paragraph(text('a')))],
      [paragraph({ type: 'list', children: [{ type: 'list-item', children: [text('a')] }] })],
      [paragraph({ type: 'link', url: '/a', children: [{ type: 'link', url: '/b', children: [text('a')] }] })],
      [{ type: 'heading', level: 2, children: [{ type: 'quote', children: [text('a')] }] }],
      [{ type: 'list', children: [{ type: 'list-item', children: [{ type: 'list-item', children: [text('a')] }] }] }],
      [{ type: 'form', children: [{ type: 'form', children: [text('a')] }] }],
      [{ type: 'form', children: [{ type: 'button', children: [{ type: 'button', children: [text('a')] }] }] }],
    ];

    cases.forEach((document) => {
      const { html, reports } = once(document, { components: { form: 'form', button: 'button' } });

      expect(html).toBe('a');
      expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    });
  });

  it('ends an open item by an item inside it past a `div`, as a browser does, but not past an element that bounds its search', () => {
    const document = [{ type: 'list', children: [{ type: 'list-item', children: [text('a'), { type: 'list', children: [{ type: 'list-item', children: [text('b')] }] }] }] }];
    const ended = once(document, { components: { 'list-unordered': 'div' } });
    const bounded = once(document, { components: { 'list-unordered': 'section' } });

    expect(ended.html).toBe('a\nb');
    expect(ended.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(bounded).toEqual({ html: '<section><li>a<section><li>b</li></section></li></section>', reports: [] });
  });

  it('ends an open item by an item of either description kind, past a `dialog` too, and keeps no item open past a new one', () => {
    const item = (...children: unknown[]) => ({ type: 'list-item', children });
    const description = once([{ type: 'list', children: [item(text('a'), { type: 'quote', children: [paragraph(text('b'))] })] }], { components: { 'list-item': 'dd', quote: 'div', paragraph: 'dt' } });
    const dialog = once([{ type: 'list', children: [item(text('a'), { type: 'quote', children: [item(text('b'))] })] }], { components: { quote: 'dialog' } });
    const section = once([{ type: 'list', children: [item(text('a'), { type: 'quote', children: [item(text('b'))] })] }], { components: { quote: 'section' } });
    const reopened = once([{ type: 'quote', children: [item(text('a'), { type: 'heading', level: 2, children: [paragraph(text('b'))] })] }], { components: { quote: 'dd', heading2: 'div', paragraph: 'dt' } });

    expect(description.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(dialog.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(section).toEqual({ html: '<ul><li>a<section><li>b</li></section></li></ul>', reports: [] });
    expect(reopened).toEqual({ html: '<dd><li>a<div><dt>b</dt></div></li></dd>', reports: [] });
  });

  it('renders the text of block siblings on lines of their own, and of inline ones as it runs', () => {
    const list = { type: 'list', children: [{ type: 'list-item', children: [text('c')] }, { type: 'list-item', children: [text('d')] }] };
    const { html } = once([
      paragraph(text('Hello'), text(' you', { bold: true })),
      paragraph(paragraph(text('World'))),
      list,
    ]);

    expect(html).toBe('Hello you\nWorld\nc\nd');
  });

  it('takes what parses back', () => {
    const list = { type: 'list', children: [{ type: 'list-item', children: [text('a'), { type: 'list', children: [{ type: 'list-item', children: [text('b')] }] }] }] };
    const { html, reports } = once([{ type: 'quote', children: [paragraph(text('q')), list] }]);

    expect(html).toBe('<blockquote><p>q</p><ul><li>a<ul><li>b</li></ul></li></ul></blockquote>');
    expect(reports).toEqual([]);
  });

  it('reads a tag the map spells in uppercase as the element it renders', () => {
    const link = (...children: unknown[]) => ({ type: 'link', url: '/a', children });
    const nested = once([paragraph(link(link(text('a'))))], { components: { link: 'A' } });
    const linked = once([paragraph(link(text('a')))], { components: { link: 'A' } });
    const ruled = once([paragraph(text('a'))], { components: { paragraph: 'HR' } });

    expect(nested.html).toBe('a');
    expect(nested.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(linked.html).toBe('<p><a href="/a">a</a></p>');
    expect(linked.reports).toEqual([]);
    expect(ruled.html).toBe('<hr>');
  });

  it('checks a component in the place of the element its name renders by default', () => {
    const { html, reports } = once([paragraph(paragraph(text('a')))], { components: { paragraph: Link } });

    expect(html).toBe('a');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });

  it('checks what a component of a type of the app\'s own holds where it stands, but ends no item around it by an item inside it', () => {
    const item = (...children: unknown[]) => ({ type: 'list-item', children });
    const box = (...children: unknown[]) => ({ type: 'box', children });
    const nested = once([{ type: 'list', children: [item(text('a'), box(item(text('b'))))] }], { components: { box: Link } });
    const inside = once([paragraph(box(paragraph(text('a'))))], { components: { box: Link } });

    expect(nested).toEqual({ html: '<ul><li>a<a data-link=""><li>b</li></a></li></ul>', reports: [] });
    expect(inside.html).toBe('a');
    expect(inside.reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
  });
});

describe('a catalogue the core did not dot-notate', () => {
  it('renders the text of a document as it is, with one report', () => {
    const { i18n, reports } = setup({}, {}, { preprocess: 'none' });

    expect(shown(i18n, { key: 'article', params: { name: 'Ann' } })).toBe('<h2>Hi {name}</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>');
    expect(reports.map(({ code }) => code)).toEqual(['text-raw']);
  });
});

describe('reports', () => {
  const unknown = [{ type: 'x', children: [text('a')] }];

  it('survive a channel that throws', () => {
    expect(once(unknown, { onReport: () => { throw new Error('no'); } }).html).toBe('a');
  });

  it('reach a channel that writes state', () => {
    const seen = cell(0);
    const { html } = once(unknown, { onReport: () => { seen.value += 1; } });

    expect(html).toBe('a');
    expect(seen.value).toBe(1);
  });

  it('go nowhere with `onReport: null`', () => {
    expect(once(unknown, { onReport: null }).html).toBe('a');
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
    const first = pipe([slate({ onReport: null }), other(['plain'])]);
    const last = pipe([other(), slate({ onReport: null })]);
    const middle = pipe([other(), slate({ onReport: null }), other(['plain'], 'third')]);

    [first, last, middle].forEach((i18n) => expect(shown(i18n, ANN)).toBe(ARTICLE));
    expect(shown(first, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(last, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(middle, { key: 'plain' })).toBe('<span data-format="third">Hello!</span>');
    expect(shown(middle, { key: 'missing' })).toBe('<span data-format="other">missing</span>');
  });

  it('leaves a document to a format applied after it that takes its key', () => {
    const i18n = pipe([slate({ onReport: null }), other(['article'])]);

    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
  });

  it('renders as the first format a message no format takes, as text', () => {
    const i18n = pipe([slate({ onReport: null }), other(['x'])]);

    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
  });

  it('takes the keys of a stated `match` alone, and reports one that holds no document', () => {
    const reports: Report[] = [];
    const i18n = pipe([other(), slate({ onReport: (report) => reports.push(report), match: [/^docs\./, 'plain'] })], {
      'docs.a': [paragraph(text('a'))],
    });

    expect(shown(i18n, { key: 'docs.a' })).toBe('<p>a</p>');
    expect(shown(i18n, ANN)).toBe('<span data-format="other">article</span>');
    expect(reports).toEqual([]);
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
    expect(reports).toMatchObject([{ code: 'document-missing', key: 'plain', locale: 'en' }]);
  });

  it('chooses again as the active locale and the tables change', async () => {
    const i18n = pipe([other(), slate({ onReport: null })]);
    const page = render(i18n, () => ({ key: 'late' }));

    expect(page.html()).toBe('<span data-format="other">late</span>');

    i18n.addTranslations({ en: { late: [paragraph(text('now'))] } });
    flushSync();
    expect(page.html()).toBe('<p>now</p>');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.html()).toBe('<span data-format="other">late</span>');
    page.destroy();
  });

  it('composes with the formats of a `T` another copy of a package made, replacing its own where it stands', () => {
    const i18n = pipe([foreign([entry('html'), entry('slate', () => true), entry('markdown', (_, { key }) => key === 'plain')]), slate({ onReport: null })]);

    expect(formatsOf(i18n)?.map(({ name }) => name)).toEqual(['html', 'slate', 'markdown']);
    expect(shown(i18n, ANN)).toBe(ARTICLE);
    expect(shown(i18n, { key: 'plain' })).toBe('<span data-format="markdown">Hello!</span>');
    expect(shown(i18n, { key: 'missing' })).toBe('<span data-format="html">missing</span>');
  });

  it('refuses a `T` whose registry holds something else, naming no format but its own', () => {
    const build = () => pipe([foreign([{ name: 'x' } as never]), slate({ onReport: null })]);

    expect(build).toThrow(/update the format extensions to versions that compose/i);
    expect(build).not.toThrow(/extension-html or extension-markdown/);
  });

  it('refuses a `match` that is no list, or holds an entry that is no matcher', () => {
    expect(() => slate({ onReport: null, match: 'article' as never })).toThrow(TypeError);
    expect(() => slate({ onReport: null, match: [1] as never })).toThrow(/slate's `match`/);
  });

  it('shares no state between instances', () => {
    const extension = slate({ onReport: null });
    const one = extension(new I18n(CONFIG));
    const two = extension(new I18n({ ...CONFIG, initLocale: 'cs' }));

    expect(shown(one, ANN)).toBe(ARTICLE);
    expect(shown(two, ANN)).toBe(ARTICLE_CS);
  });
});
