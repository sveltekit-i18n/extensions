import { I18n } from '@sveltekit-i18n/base';
import prosemirror from '@sveltekit-i18n/extension-prosemirror';
import type { Report } from '@sveltekit-i18n/extension-prosemirror';
import type { Component } from 'svelte';
import { render } from 'svelte/server';

const text = (value: string, marks: unknown[] = []) => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
const node = (type: string, content: unknown[], attrs?: Record<string, unknown>) => ({ type, ...(attrs && { attrs }), content });
const doc = (...content: unknown[]) => ({ type: 'doc', content });
const link = (href: string) => ({ type: 'link', attrs: { href, target: null, rel: null, class: null } });

/**
 * One document per kind, with its payload and what a server render of
 * `<i18n.T key={kind} params={params} />` must give for it, Svelte's comments
 * left out; and the reports it must make.
 */
export const DOCUMENTS: Record<string, { document: unknown; params?: Record<string, string>; body: string; reports?: string[] }> = {
  'a paragraph of plain text': {
    document: doc(node('paragraph', [text('Welcome back.')])),
    body: '<p>Welcome back.</p>',
  },
  'marks, a link over three text nodes and a payload': {
    document: doc(node('paragraph', [
      text('Hi '), text('{name}', [{ type: 'bold' }]), text(', read '),
      text('the ', [link('/docs')]), text('whole', [link('/docs'), { type: 'italic' }]), text(' guide', [link('/docs')]), text('.'),
    ])),
    params: { name: '<i>Ann</i>' },
    body: '<p>Hi <strong>&lt;i>Ann&lt;/i></strong>, read <a href="/docs">the <em>whole</em> guide</a>.</p>',
  },
  'a list of 10 items on two levels': {
    document: doc(node('bulletList', [0, 5].map((first) => node('listItem', [
      node('paragraph', [text('Item '), text(`${first}`, [{ type: 'italic' }])]),
      node('bulletList', [1, 2, 3, 4].map((i) => node('listItem', [node('paragraph', [text('Item '), text(`${first + i}`, [{ type: 'italic' }])])]))),
    ])))),
    body: `<ul>${[0, 5].map((first) => `<li><p>Item <em>${first}</em></p><ul>${[1, 2, 3, 4].map((i) => `<li><p>Item <em>${first + i}</em></p></li>`).join('')}</ul></li>`).join('')}</ul>`,
  },
  'a table of 3 rows of 3 cells': {
    document: doc(node('table', [0, 1, 2].map((row) => node('tableRow', [0, 1, 2].map((column) => node(row === 0 ? 'tableHeader' : 'tableCell', [node('paragraph', [text(`${row}${column}`)])], { colspan: 1, rowspan: 1, colwidth: null })))))),
    body: `<table><tbody>${[0, 1, 2].map((row) => `<tr>${[0, 1, 2].map((column) => (row === 0 ? `<th><p>${row}${column}</p></th>` : `<td><p>${row}${column}</p></td>`)).join('')}</tr>`).join('')}</tbody></table>`,
  },
  'a document it drops from and reports': {
    document: doc(
      node('x', [], { title: 'a' }),
      node('paragraph', [text('b', [{ type: 'link', attrs: { href: 'javascript:x' } }])]),
    ),
    body: '<p><a>b</a></p>',
    reports: ['node-unmapped', 'url-blocked'],
  },
};

/** A parser that fills `{name}` placeholders, and returns everything else as it is. */
const parser = {
  parse: (value: unknown, [payload]: unknown[]) => (typeof value === 'string'
    ? value.replace(/\{(\w+)\}/g, (_, name: string) => (payload as Record<string, string> | undefined)?.[name] ?? '')
    : value),
};

const translations = { en: Object.fromEntries(Object.entries(DOCUMENTS).map(([kind, { document }]) => [kind, document])) };

/** An instance holding every document, which counts the reports it is made. */
export const setup = () => {
  const reports: Report[] = [];
  const i18n = new I18n({
    initLocale: 'en',
    parser,
    log: { level: 'error' },
    translations,
    extensions: [prosemirror({ onReport: (report) => { reports.push(report); } })],
  });
  const ssr = (kind: string) => render(i18n.T, { props: { key: kind, params: DOCUMENTS[kind].params } }).body;

  return { reports, ssr };
};

/** What a render must give, checked before anything is measured. */
export const check = () => {
  const { reports, ssr } = setup();

  for (const [kind, { body, reports: expected = [] }] of Object.entries(DOCUMENTS)) {
    const actual = ssr(kind).replace(/<!--[^>]*-->/g, '');

    if (actual !== body) throw new Error(`The render of ${kind} gave ${actual}, not ${body}.`);

    const codes = reports.splice(0).map(({ code }) => code);

    if (codes.join() !== expected.join()) throw new Error(`The render of ${kind} reported ${codes.join() || 'nothing'}, not ${expected.join() || 'nothing'}.`);
  }
};

/** The sizes a first render is timed at, in nodes of the document's root. */
export const SIZES = [20, 200];

/** The rounds of a first render, and the trees they read: `time`'s rounds, its three of warm-up and the check's. */
export const FIRST = { inner: 10, samples: 15 };
const TREES = FIRST.inner * (FIRST.samples + 3) + 1;

/** A document of `size` nodes: paragraphs of marks under a link, every fourth node a list of one item. */
const sized = (size: number) => doc(...Array.from({ length: size }, (_, i) => (i % 4 === 3
  ? node('bulletList', [node('listItem', [node('paragraph', [text('Item '), text(`${i}`, [{ type: 'italic' }])])])])
  : node('paragraph', [text('Read '), text('the ', [link('/docs')]), text('whole', [link('/docs'), { type: 'italic' }]), text(` guide ${i}`, [link('/docs')]), text('.')]))));

const bodyOf = (size: number) => Array.from({ length: size }, (_, i) => (i % 4 === 3
  ? `<ul><li><p>Item <em>${i}</em></p></li></ul>`
  : `<p>Read <a href="/docs">the <em>whole</em> guide ${i}</a>.</p>`)).join('');

/**
 * A server render of a document of `size` nodes that no render has read:
 * each call renders a tree of its own, so none meets what an earlier one
 * kept. The last tree is rendered here, and checked.
 */
export const first = (size: number) => {
  const i18n = new I18n({
    initLocale: 'en',
    parser,
    log: { level: 'error' },
    translations: { en: Object.fromEntries(Array.from({ length: TREES }, (_, index) => [`tree${index}`, sized(size)])) },
    extensions: [prosemirror({ onReport: null })],
  });
  const ssr = (index: number) => {
    if (index >= TREES) throw new Error(`A first render asked for tree ${index} of ${TREES}.`);

    return render(i18n.T, { props: { key: `tree${index}` } }).body;
  };
  const actual = ssr(TREES - 1).replace(/<!--[^>]*-->/g, '');

  if (actual !== bodyOf(size)) throw new Error(`The first render of ${size} nodes gave ${actual}, not ${bodyOf(size)}.`);

  return ssr;
};

const FORMATS = Symbol.for('sveltekit-i18n.extension.T@1');

/**
 * The `T` another package adds, as the registry lists it, of a format that
 * takes every message; it is first, so it renders none the extension takes.
 */
const another = <I extends object>(i18n: I) => Object.assign(i18n, {
  T: Object.defineProperty(() => undefined, FORMATS, { value: Object.freeze([{ name: 'another', takes: () => true, render: () => undefined, options: {} }]) }),
});

const COMPOSED = 'marks, a link over three text nodes and a payload';

/** The ways a `T` of two formats is routed to this one: by the shape of the key's value, or by `match`. */
export const ROUTES = {
  'taken by its shape': undefined,
  'matched by key': [COMPOSED],
};

/**
 * A server render of one document through a `T` of two formats, routed to
 * this one, checked before anything is measured.
 */
export const composed = (match: (typeof ROUTES)[keyof typeof ROUTES]) => {
  const i18n = new I18n({
    initLocale: 'en',
    parser,
    log: { level: 'error' },
    translations,
    extensions: [another, prosemirror({ onReport: null, ...(match && { match }) })],
  });

  const { T } = i18n as unknown as { T: Component<any> };
  const ssr = () => render(T, { props: { key: COMPOSED, params: DOCUMENTS[COMPOSED].params } }).body;
  const actual = ssr().replace(/<!--[^>]*-->/g, '');

  if (actual !== DOCUMENTS[COMPOSED].body) throw new Error(`The composed render of ${COMPOSED} gave ${actual}, not ${DOCUMENTS[COMPOSED].body}.`);

  return ssr;
};
