import type { Config } from '@sveltekit-i18n/base';

/** A parser that fills `{name}` placeholders and returns everything else as it is. */
export const parser: Config.T['parser'] = {
  parse: (text, [payload], _locale, key) => (typeof text === 'string'
    ? text.replace(/\{(\w+)\}/g, (_, name: string) => String((payload as Record<string, string | number> | undefined)?.[name] ?? ''))
    : key),
};

const article = (title: string, read: string, docs: string) => [
  { type: 'heading', level: 2, children: [{ type: 'text', text: title }] },
  {
    type: 'paragraph',
    children: [
      { type: 'text', text: read },
      { type: 'link', url: '/docs', children: [{ type: 'text', text: docs, bold: true }] },
      { type: 'text', text: '.' },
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
