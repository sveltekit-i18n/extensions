import { I18n } from '@sveltekit-i18n/base';
import { flushSync } from 'svelte';
import type { Component } from 'svelte';
import { describe, expect, it, vi } from 'vitest';

import markdown from '../../src';
import type { Options, Report } from '../../src';
import Link from '../components/Link.svelte';
import Other from '../components/Other.svelte';
import { CONFIG, parser } from '../data';
import { entry, foreign, FORMATS, formatsOf, other } from '../format';
import { render } from '../render';
import { cell } from '../state.svelte';

const setup = (options: Partial<Options> = {}, translations: Record<string, string> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    ...CONFIG,
    translations: { ...CONFIG.translations, en: { ...CONFIG.translations.en, ...translations } },
    extensions: [markdown({ onReport: (report) => reports.push(report), ...options })],
  });

  return { i18n, reports };
};

const once = (translation: string, options: Partial<Options> = {}, props: Record<string, unknown> = {}) => {
  const { i18n, reports } = setup(options, { k: translation });
  const page = render(i18n, () => ({ key: 'k', ...props }));
  const result = { html: page.html(), text: page.target.textContent, reports };

  page.destroy();

  return result;
};

const spy = () => {
  const parse = vi.fn<(...args: unknown[]) => string>(() => 'ok');
  const i18n = markdown({ onReport: null })(new I18n({ ...CONFIG, parser: { parse } }));

  return { parse, i18n };
};

describe('the extension', () => {
  it('adds `T` to the instance it receives and returns that instance', () => {
    const instance = new I18n(CONFIG);
    const extended = markdown({ onReport: null })(instance);

    expect(extended).toBe(instance);
    expect(extended).toBeInstanceOf(I18n);
    expect(typeof extended.T).toBe('function');
  });

  it('is harmless applied twice', () => {
    const extension = markdown({ onReport: null });
    const i18n = extension(new I18n(CONFIG));
    const { T } = i18n;

    expect(extension(i18n).T).toBe(T);
  });

  it('replaces a `T` it made, and refuses one another extension added', () => {
    const first = markdown({ onReport: null })(new I18n(CONFIG));
    const { T } = first;

    expect(markdown({ onReport: null })(first).T).not.toBe(T);
    expect(() => markdown({ onReport: null })(Object.assign(new I18n(CONFIG), { T: () => undefined }))).toThrow(TypeError);
  });

  it('refuses to be used without its options, or after the instance was replaced', () => {
    expect(() => markdown(new I18n(CONFIG) as never)).toThrow(TypeError);
    expect(() => (markdown as (options?: unknown) => unknown)()).toThrow(TypeError);
    expect(() => markdown({ onReport: null })({ instance: new I18n(CONFIG) } as never)).toThrow(TypeError);
  });

  it('leaves `t` returning the source of a message', () => {
    const { i18n } = setup();

    expect(i18n.t('greeting', { name: 'Ann' })).toBe('Hi **Ann**, read [the docs](/docs)');
  });
});

describe('<T>', () => {
  it('renders the nodes of a message', () => {
    const { i18n } = setup();
    const page = render(i18n, () => ({ key: 'greeting', params: { name: 'Ann' } }));

    expect(page.html()).toBe('Hi <strong>Ann</strong>, read <a href="/docs">the docs</a>');
    page.destroy();
  });

  it('renders every node it maps by default', () => {
    expect(once('*a* **b** `c` [d](/e "t") <https://f.g> <h@i.j>  \nk\\\nl\nm').html)
      .toBe('<em>a</em> <strong>b</strong> <code>c</code> <a href="/e" title="t">d</a> <a href="https://f.g">https://f.g</a> <a href="mailto:h@i.j">h@i.j</a><br>k<br>l\nm');
  });

  it('decodes references and escapes', () => {
    expect(once('Tom &amp; Jerry &lt;3 &copy; \\*not\\*').text).toBe('Tom & Jerry <3 © *not*');
  });

  it('renders as text what is no inline syntax: blocks, raw HTML, reference links', () => {
    expect(once('# a\n- b\n> c\n<b>d</b> [e] [f][g]').html).toBe('# a\n- b\n&gt; c\n&lt;b&gt;d&lt;/b&gt; [e] [f][g]');
  });

  it('renders a payload as text wherever it lands', () => {
    const name = '**x** _y_ [z](javascript:alert(1)) ![i](/i.png) <https://evil.example> `c` &amp; \\* a  \nb';

    expect(once('*{name}* `{name}` [link](/u/{name} "{name}")', {}, { params: { name } }).html).toBe([
      `<em>${name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</em>`,
      `<code>${name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code>`,
      `<a href="/u/${name.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" title="${name.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">link</a>`,
    ].join(' '));
  });

  it('lets a payload pair no delimiters far from it', () => {
    expect(once('[a *b]({u}) c*', {}, { params: { u: 'o\fk' } }).html).toBe('<a href="o\uFFFDk">a *b</a> c*');
  });

  it('reads an autolink a payload fills as the browser gets it', () => {
    expect(once('Write to <{e}>, see <{u}>', {}, { params: { e: "john_o'doe@example.com", u: 'https://example.com/a_b' } }).html)
      .toBe('Write to <a href="mailto:john_o\'doe@example.com">john_o\'doe@example.com</a>, see <a href="https://example.com/a_b">https://example.com/a_b</a>');
    expect(once('<{u}>', {}, { params: { u: 'https://example.com/>x' } }).html).toBe('&lt;https://example.com/&gt;x&gt;');
  });

  it('keeps the keys of the payload and leaves a parser that serializes it no markup', () => {
    const { parse, i18n } = spy();
    const page = render(i18n, () => ({ key: 'plain', params: { user: { first_name: 'A*n', '*k*': 1 } } }));
    const [payload] = parse.mock.calls[0][1] as [{ user: Record<string, unknown> }];

    expect(Object.keys(payload.user)).toEqual(['first_name', '*k*']);
    expect(JSON.stringify(payload)).not.toMatch(/[*]/);
    page.destroy();
  });

  it('hands the parser any other object as it is, and a symbol as its inert string', () => {
    const MARKDOWN = '[x](/evil) *em*';
    const date = new Date(0);
    const url = new URL('https://example.com/x)*pwn*[evil](https://attacker.example/');
    const { parse, i18n } = spy();
    const page = render(i18n, () => ({ key: 'plain', params: { date, url } }));
    const [payload] = parse.mock.calls[0][1] as [Record<string, unknown>];

    expect(payload.date).toBe(date);
    expect(payload.url).toBe(url);
    page.destroy();

    expect(once('[docs]({u})', {}, { params: { u: url.href } }).html).toBe(`<a href="${url.href}">docs</a>`);
    expect(once('{v}', {}, { params: { v: Symbol(MARKDOWN) } }).html).toBe(`Symbol(${MARKDOWN})`);
  });

  it('keeps the holes of an array in the payload where they were', () => {
    const { parse, i18n } = spy();
    const list: string[] = [];

    list[1] = 'b';
    render(i18n, () => ({ key: 'plain', params: { list } })).destroy();
    expect((parse.mock.calls[0][1] as [{ list: string[] }])[0].list).toEqual(list);
  });

  it('hands `args` to the parser after the payload, as they are', () => {
    const { parse, i18n } = spy();
    const page = render(i18n, () => ({ key: 'plain', params: { n: 1 }, args: [{ timeZone: 'America/New_York' }] }));

    expect(parse.mock.calls[0][1]).toEqual([{ n: 1 }, { timeZone: 'America/New_York' }]);
    page.destroy();
  });

  it('renders a payload that cannot be walked as none', () => {
    const params = { get name(): string { throw new Error('getter'); } };

    expect(once('Hi {name}!', {}, { params }).html).toBe('Hi !');
  });

  it('renders in the locale it is given', () => {
    const { i18n } = setup();
    const page = render(i18n, () => ({ key: 'plain', locale: 'cs' }));

    expect(page.html()).toBe('Ahoj!');
    page.destroy();
  });

  it('follows its props, the active locale and the loaded translations', async () => {
    const { i18n } = setup();
    const props = cell<Record<string, unknown>>({ key: 'plain' });
    const page = render(i18n, () => props.value);

    expect(page.html()).toBe('Hello!');

    props.value = { key: 'greeting', params: { name: 'Ann' } };
    flushSync();
    expect(page.html()).toBe('Hi <strong>Ann</strong>, read <a href="/docs">the docs</a>');

    props.value = { key: 'greeting', params: { name: 'Bob' } };
    flushSync();
    expect(page.html()).toBe('Hi <strong>Bob</strong>, read <a href="/docs">the docs</a>');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.html()).toBe('Ahoj <strong>Bob</strong>, přečti si <a href="/docs">dokumentaci</a>');
    page.destroy();
  });

  it('renders text a parser returns that is no string', () => {
    const i18n = markdown({ onReport: null })(new I18n({ ...CONFIG, parser: { parse: () => 42 } }));
    const page = render(i18n, () => ({ key: 'plain' }));

    expect(page.html()).toBe('42');
    page.destroy();
  });

  it.each([null, undefined])('renders nothing for a message of `%s`, as `{t()}` does', (fallbackValue) => {
    const i18n = markdown({ onReport: null })(new I18n({ ...CONFIG, fallbackValue }));
    const page = render(i18n, () => ({ key: 'missing' }));

    expect(page.html()).toBe('');
    page.destroy();
  });

  it('drops the line endings a message ends with, and keeps its spaces otherwise', () => {
    expect(once('foo  \n').html).toBe('foo');
    expect(once('foo\\\r\n\n').html).toBe('foo\\');
    expect(once(' a ').html).toBe(' a ');
  });

  it('splits a message into paragraphs at a blank line, which no node spans', () => {
    const { html: markup, reports } = once('*a\n \nb*');

    expect(markup).toBe('*a\n\nb*');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'paragraph'], ['node-unmapped', 'paragraph']]);
    expect(once('a  \n\n\n  *b*', { components: { paragraph: 'p' } }).html).toBe('<p>a</p>\n\n<p><em>b</em></p>');
    expect(once('a\n\nb', { components: { paragraph: null } }).reports).toEqual([]);
  });

  it('renders an autolink in a link\'s text as its text', () => {
    const { html: markup, reports } = once('[go <https://a.example>](/c)');

    expect(markup).toBe('<a href="/c">go https://a.example</a>');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['nesting-invalid', 'link']]);
  });

  it('renders an image as its description unless it is mapped', () => {
    const { html: markup, reports } = once('![a *b*](/i.png "t")');

    expect(markup).toBe('a b');
    expect(reports.map(({ code, node }) => [code, node])).toEqual([['node-unmapped', 'image']]);
    expect(once('![a *b*](/i.png "t")', { components: { image: 'img' } }).html).toBe('<img src="/i.png" title="t" alt="a b">');
    expect(once('[![a *b*](/i.png)](/out)').html).toBe('<a href="/out">a b</a>');
    // A link in the description deactivates the brackets before it, as in any text.
    expect(once('[![a [b](/c) d](/i.png)](/out)').html).toBe('[a b d](/out)');
  });

  it('renders an unmapped break as its line ending', () => {
    expect(once('a  \nb', { components: { break: null } }).html).toBe('a\nb');
  });

  it('renders as text a message that nests nodes more than 32 deep', () => {
    const deep = (levels: number) => `${'['.repeat(levels)}x${'](/u)'.repeat(levels)}`;
    const { html: markup, reports } = once(`${'*'.repeat(66)}x${'*'.repeat(66)}`);

    expect(markup).toBe('x');
    expect(reports.map(({ code }) => code)).toEqual(['nesting-invalid']);
    expect(once(`${'*'.repeat(64)}x${'*'.repeat(64)}`).html).toBe(`${'<strong>'.repeat(32)}x${'</strong>'.repeat(32)}`);
    expect(once(deep(40), { components: { image: 'img' } }).reports).toEqual([]);
  });
});

describe('the component map', () => {
  it('renders a node as another element or as a component, with the entry\'s props on top', () => {
    const { html: markup } = once('**a** [b](/x)', {
      components: { strong: 'b', link: { component: Link, props: { rel: 'noopener' } } },
    });

    expect(markup).toBe('<b>a</b> <a data-link="" href="/x" rel="noopener">b</a>');
  });

  it('lets the usage outrank the config, and `null` unmap a node without a report', () => {
    const options = { components: { strong: 'b' } };

    expect(once('**a**', options, { components: { strong: 'em' } }).html).toBe('<em>a</em>');
    expect(once('**a**', options, { components: { strong: null } })).toMatchObject({ html: 'a', reports: [] });
    expect(once('**a**', { components: { strong: null } })).toMatchObject({ html: 'a', reports: [] });
  });

  it('reads an entry of `undefined` as none, so the entry of a lower layer applies', () => {
    expect(once('**a**', { components: { strong: 'b' } }, { components: { strong: undefined } }).html).toBe('<b>a</b>');
    expect(once('*a*', { components: { emphasis: undefined } }).html).toBe('<em>a</em>');
    expect(once('a\n\nb', { components: { paragraph: undefined } }).reports.map(({ code }) => code)).toEqual(['node-unmapped', 'node-unmapped']);
  });

  it('takes no prototype member for an entry', () => {
    const components = Object.create({ strong: 'b' }) as Options['components'];

    expect(once('**a**', { components }).html).toBe('<strong>a</strong>');
  });
});

describe('URLs from a translation', () => {
  it.each([
    ['/docs', true],
    ['#top', true],
    ['docs/page', true],
    ['https://example.com', true],
    ['HTTP://example.com', true],
    ['mailto:a@example.com', true],
    ['tel:+420123', true],
    ['javascript:alert(1)', false],
    ['JaVaScRiPt:alert(1)', false],
    ['java&#09;script:alert(1)', false],
    ['&#106;avascript:alert(1)', false],
    ['javascript&colon;alert(1)', false],
    ['<javascript:alert(1)>', false],
    ['&#x2068;javascript:alert(1)&#x2069;', false],
    ['data:text/html,x', false],
    ['vbscript:x', false],
  ])('gate the link to `%s` by its scheme (allowed: %s)', (href, allowed) => {
    const { html: markup, reports } = once(`[a](${href})`);

    expect(markup.includes('href')).toBe(allowed);
    expect(reports.map(({ code, node, attribute }) => [code, node, attribute])).toEqual(allowed ? [] : [['url-blocked', 'link', 'href']]);
  });

  it('gate an autolink as a link', () => {
    expect(once('<javascript:alert(1)>').html).toBe('<a>javascript:alert(1)</a>');
  });

  it.each([
    ['/i.png', true],
    ['https://example.com/i.png', true],
    ['mailto:a@example.com', false],
    ['tel:+420123', false],
    ['data:image/png;base64,x', false],
    ['javascript:alert(1)', false],
  ])('gate the image `%s` by its scheme (allowed: %s)', (src, allowed) => {
    const { html: markup, reports } = once(`![a](${src})`, { components: { image: 'img' } });

    expect(markup.includes('src')).toBe(allowed);
    expect(reports.map(({ code, node, attribute }) => [code, node, attribute])).toEqual(allowed ? [] : [['url-blocked', 'image', 'src']]);
  });
});

describe('reports', () => {
  it('survive a channel that throws', () => {
    expect(once('![a](/i)', { onReport: () => { throw new Error('channel'); } }).html).toBe('a');
  });

  it('reach a channel that writes state', () => {
    const reports = cell<Report[]>([]);
    const { html: markup } = once('![a](/i)', { onReport: (report) => { reports.value = [...reports.value, report]; } });

    expect(markup).toBe('a');
    expect(reports.value.map(({ code }) => code)).toEqual(['node-unmapped']);
  });

  it('go nowhere with `onReport: null`', () => {
    expect(once('![a](/i)', { onReport: null }).html).toBe('a');
  });

  it('name the key and the locale the message rendered in', () => {
    const reports: Report[] = [];
    const i18n = new I18n({
      ...CONFIG,
      translations: { ...CONFIG.translations, cs: { ...CONFIG.translations.cs, picture: '![a](/i)' } },
      extensions: [markdown({ onReport: (report) => reports.push(report) })],
    });

    render(i18n, () => ({ key: 'picture', locale: 'cs' })).destroy();

    expect(reports.map(({ code, node, key, locale }) => [code, node, key, locale])).toEqual([['node-unmapped', 'image', 'picture', 'cs']]);
  });
});

describe('composition', () => {
  type Composed = I18n & { T: Component<any> };

  // The pipe as an app types it is asserted in `types/props.ts`.
  const pipe = (extensions: unknown[], translations: Record<string, Record<string, string>> = {}, config: Partial<typeof CONFIG> = {}) => new I18n({
    ...CONFIG,
    ...config,
    translations: Object.fromEntries(Object.entries(CONFIG.translations).map(([locale, table]) => [locale, { ...table, ...translations[locale] }])),
    extensions: extensions as never,
  }) as unknown as Composed;

  const shown = (i18n: { T: Component<any> }, props: Record<string, unknown>) => {
    const page = render(i18n, () => props);
    const markup = page.html();

    page.destroy();

    return markup;
  };

  const GREETING = 'Hi <strong>Ann</strong>, read <a href="/docs">the docs</a>';
  const SOURCE = 'Hi **Ann**, read [the docs](/docs)';

  it('asks the format applied last first, in either order', () => {
    const before = pipe([markdown({ onReport: null }), other(['greeting'])]);
    const after = pipe([other(), markdown({ onReport: null, match: ['greeting'] })]);

    expect(shown(before, { key: 'greeting', params: { name: 'Ann' } })).toBe(`<span data-format="other">${SOURCE}</span>`);
    expect(shown(before, { key: 'plain' })).toBe('Hello!');
    expect(shown(after, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    expect(shown(after, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
  });

  it('refuses a format without `match` anywhere but first, as it would take every message', () => {
    const unmatched = /first in the pipe|`match`/;

    expect(() => pipe([markdown({ onReport: null }), other()])).toThrow(TypeError);
    expect(() => pipe([markdown({ onReport: null }), other()])).toThrow(unmatched);
    expect(() => pipe([other(), markdown({ onReport: null })])).toThrow(unmatched);
    expect(() => pipe([other(), markdown({ onReport: null, match: ['plain'] }), markdown({ onReport: null })])).toThrow(unmatched);
    expect(() => pipe([markdown({ onReport: null }), other(['plain']), markdown({ onReport: null })])).not.toThrow();
    expect(() => pipe([markdown({ onReport: null }), other([])])).not.toThrow();
  });

  it('renders with the format applied first a message no other one takes', () => {
    const i18n = pipe([markdown({ onReport: null }), other(['x']), other([/^y/], 'third')]);

    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
  });

  it('matches a key by a `RegExp`, without the state `g` gives it', () => {
    const i18n = pipe([other(), markdown({ onReport: null, match: [/^greet/g] })]);
    const props = cell<Record<string, unknown>>({ key: 'greeting', params: { name: 'Ann' } });
    const page = render(i18n, () => props.value);

    expect(page.html()).toBe(GREETING);

    props.value = { key: 'plain' };
    flushSync();
    expect(page.html()).toBe('<span data-format="other">Hello!</span>');

    props.value = { key: 'greeting', params: { name: 'Ann' } };
    flushSync();
    expect(page.html()).toBe(GREETING);
    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    page.destroy();
  });

  it('anchors a sticky `RegExp` at the start of the key, at every render', () => {
    const pattern = Object.freeze(/greet/y);
    const i18n = pipe([other(), markdown({ onReport: null, match: [pattern, /eet/y] })]);

    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    expect(pattern.lastIndex).toBe(0);

    const unanchored = pipe([other(), markdown({ onReport: null, match: [/eet/y] })]);

    expect(shown(unanchored, { key: 'greeting', params: { name: 'Ann' } })).toBe(`<span data-format="other">${SOURCE}</span>`);
  });

  it('takes a message by a predicate only when it returns `true`', () => {
    const truthy = pipe([other(), markdown({ onReport: null, match: [(() => 'yes') as never, (() => 1) as never] })]);
    const taking = pipe([other(), markdown({ onReport: null, match: [() => true] })]);

    expect(shown(truthy, { key: 'greeting', params: { name: 'Ann' } })).toBe(`<span data-format="other">${SOURCE}</span>`);
    expect(shown(taking, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
  });

  it('hands a predicate the key and the message with the payload made inert, made once, and only when one is reached', () => {
    const predicate = vi.fn<(key: string, message: string) => boolean>(() => false);
    const parse = vi.fn(parser.parse);
    const i18n = pipe([other(), markdown({ onReport: null, match: ['plain', predicate, predicate] })], {}, { parser: { parse } });

    expect(shown(i18n, { key: 'greeting', params: { name: '<i>' } })).toBe('<span data-format="other">Hi **&lt;i&gt;**, read [the docs](/docs)</span>');
    expect(predicate.mock.calls).toEqual([
      ['greeting', 'Hi **\uFDD8i\uFDD9**, read [the docs](/docs)'],
      ['greeting', 'Hi **\uFDD8i\uFDD9**, read [the docs](/docs)'],
    ]);
    // Once for the predicates, once for the render.
    expect(parse).toHaveBeenCalledTimes(2);

    parse.mockClear();
    predicate.mockClear();
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
    expect(predicate).not.toHaveBeenCalled();
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it('reads a predicate that throws as taking nothing', () => {
    const i18n = pipe([other(), markdown({ onReport: null, match: [() => { throw new Error('predicate'); }, 'plain'] })]);

    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(`<span data-format="other">${SOURCE}</span>`);
    expect(shown(i18n, { key: 'plain' })).toBe('Hello!');
  });

  it('chooses again as the key, the active locale and the tables change', async () => {
    const tagged = (_: string, message: string) => message.includes('**');
    const i18n = pipe([other(), markdown({ onReport: null, match: [tagged] })], { en: { k: 'plain' }, cs: { k: '**tučně**' } });
    const props = cell<Record<string, unknown>>({ key: 'plain' });
    const page = render(i18n, () => props.value);

    expect(page.html()).toBe('<span data-format="other">Hello!</span>');

    props.value = { key: 'greeting', params: { name: 'Ann' } };
    flushSync();
    expect(page.html()).toBe(GREETING);

    props.value = { key: 'k' };
    flushSync();
    expect(page.html()).toBe('<span data-format="other">plain</span>');

    await i18n.setLocale('cs');
    flushSync();
    expect(page.html()).toBe('<strong>tučně</strong>');

    i18n.addTranslations({ cs: { k: 'prostý' } });
    flushSync();
    expect(page.html()).toBe('<span data-format="other">prostý</span>');
    page.destroy();
  });

  it('composes with the formats of a `T` another copy of either package made, replacing its own where it stands', () => {
    const takesAll = vi.fn(() => true);
    const i18n = pipe([foreign([entry('markdown', takesAll), entry('other', (_, { key }) => key === 'plain')]), markdown({ onReport: null })]);

    expect(formatsOf(i18n)?.map(({ name, render }) => [name, render === Other])).toEqual([['markdown', false], ['other', true]]);
    expect(Object.isFrozen(formatsOf(i18n))).toBe(true);
    expect(shown(i18n, { key: 'plain' })).toBe('<span data-format="other">Hello!</span>');
    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    expect(takesAll).not.toHaveBeenCalled();
  });

  it('lists its format on a `T` of its own, under the registry', () => {
    const options = { onReport: null, match: ['plain'] };
    const i18n = pipe([markdown(options)]);

    expect(formatsOf(i18n)).toEqual([{ name: 'markdown', takes: expect.any(Function), render: expect.any(Function), options }]);
    expect(Object.isFrozen(formatsOf(i18n)?.[0])).toBe(true);
  });

  it('renders as one format would with a `T` of one format, and never evaluates its `match`', () => {
    const predicate = vi.fn(() => false);
    const i18n = pipe([markdown({ onReport: null, match: [predicate] })]);

    expect(shown(i18n, { key: 'greeting', params: { name: 'Ann' } })).toBe(GREETING);
    expect(predicate).not.toHaveBeenCalled();
    expect(shown(pipe([markdown({ onReport: null }), markdown({ onReport: null, match: [] })]), { key: 'plain' })).toBe('Hello!');
  });

  it('refuses a `T` whose registry holds something else', () => {
    const shaped = (value: unknown) => () => markdown({ onReport: null })(Object.assign(new I18n(CONFIG), {
      T: Object.defineProperty(() => undefined, FORMATS, { value }),
    }));

    expect(shaped(Object.freeze([{ name: 'x' }]))).toThrow(/update the format extensions to versions that compose/i);
    expect(shaped(Object.freeze([]))).toThrow(TypeError);
    expect(shaped([entry('x')])).toThrow(TypeError);
    expect(shaped(Object.freeze([entry('markdown')]))).not.toThrow();
  });

  it('hands a format its own options, whatever `options` `<T>` is given', () => {
    const props = { key: 'greeting', params: { name: 'Ann' } };
    const one = pipe([markdown({ onReport: null })]);
    const two = pipe([other(), markdown({ onReport: null, match: ['greeting'] })]);

    for (const i18n of [one, two]) {
      expect(shown(i18n, { ...props, options: undefined })).toBe(GREETING);
      expect(shown(i18n, { ...props, options: { onReport: null, components: { strong: null } } })).toBe(GREETING);
    }
  });

  it('refuses a `match` that is no list, or holds an entry that is no matcher', () => {
    expect(() => markdown({ onReport: null, match: 'plain' as never })).toThrow(TypeError);
    expect(() => markdown({ onReport: null, match: ['plain', 5] as never })).toThrow(TypeError);
    expect(() => markdown({ onReport: null, match: [null] as never })).toThrow(TypeError);
    expect(() => markdown({ onReport: null, match: ['plain', /^p/, () => true] })).not.toThrow();
  });
});
