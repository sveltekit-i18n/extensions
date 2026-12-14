import type { Config } from '@sveltekit-i18n/base';

/** A parser that fills `{name}` placeholders and returns everything else as it is. */
export const parser: Config.T['parser'] = {
  parse: (text, [payload], _locale, key) => (typeof text === 'string'
    ? text.replace(/\{(\w+)\}/g, (_, name: string) => String((payload as Record<string, string | number> | undefined)?.[name] ?? ''))
    : key),
};

const article = (title: string, read: string, docs: string) => [
  { _type: 'block', _key: 'a', style: 'h2', markDefs: [], children: [{ _type: 'span', _key: 'a0', text: title, marks: [] }] },
  {
    _type: 'block',
    _key: 'b',
    style: 'normal',
    markDefs: [{ _type: 'link', _key: 'l1', href: '/docs' }],
    children: [
      { _type: 'span', _key: 'b0', text: read, marks: [] },
      { _type: 'span', _key: 'b1', text: docs, marks: ['strong', 'l1'] },
      { _type: 'span', _key: 'b2', text: '.', marks: [] },
    ],
  },
];

export const CONFIG = {
  initLocale: 'en',
  parser,
  log: { level: 'error' },
  translations: {
    en: {
      plain: 'Hello!',
      article: article('Hi {name}', 'Read ', 'the docs'),
    },
    cs: {
      plain: 'Ahoj!',
      article: article('Ahoj {name}', 'Přečti si ', 'dokumentaci'),
    },
  },
} satisfies Config.T;

export const ARTICLE = '<h2>Hi Ann</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>';
export const ARTICLE_CS = '<h2>Ahoj Ann</h2><p>Přečti si <a href="/docs"><strong>dokumentaci</strong></a>.</p>';

/** `ARTICLE` as the server renders it, with the anchors hydration reads. */
export const ARTICLE_BODY = '<!--[--><!--[--><!--[--><!--[-1--><!----><h2><!--[--><!--[0-->Hi Ann<!--]--><!--]--><!----></h2><!----><!--]--><!--[-1--><!----><p><!--[--><!--[0-->Read <!--]--><!--[-1--><!----><a href="/docs"><!--[--><!--[-1--><!----><strong><!--[--><!--[0-->the docs<!--]--><!--]--><!----></strong><!----><!--]--><!--]--><!----></a><!----><!--]--><!--[0-->.<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!--]--><!--]-->';
