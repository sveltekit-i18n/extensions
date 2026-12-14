import type { Config } from '@sveltekit-i18n/base';

/** A parser that fills `{name}` placeholders and returns everything else as it is. */
export const parser: Config.T['parser'] = {
  parse: (text, [payload], _locale, key) => (typeof text === 'string'
    ? text.replace(/\{(\w+)\}/g, (_, name: string) => String((payload as Record<string, string | number> | undefined)?.[name] ?? ''))
    : key),
};

const text = (value: string, marks: string[] = []) => ({ nodeType: 'text', value, marks: marks.map((type) => ({ type })), data: {} });
const node = (nodeType: string, content: unknown[], data: Record<string, unknown> = {}) => ({ nodeType, data, content });

const article = (title: string, read: string, docs: string) => node('document', [
  node('heading-2', [text(title)]),
  node('paragraph', [text(read), node('hyperlink', [text(docs, ['bold'])], { uri: '/docs' }), text('.')]),
]);

const cell = (nodeType: string, value: string) => node(nodeType, [node('paragraph', [text(value)])]);

/** A table as Contentful stores it: rows straight inside the table. */
export const TABLE_DOCUMENT = node('document', [
  node('table', [
    node('table-row', [cell('table-header-cell', 'Name'), cell('table-header-cell', 'Role')]),
    node('table-row', [cell('table-cell', '{name}'), cell('table-cell', 'Author')]),
  ]),
]);

export const TABLE = '<table><tbody><tr><th><p>Name</p></th><th><p>Role</p></th></tr><tr><td><p>Ann</p></td><td><p>Author</p></td></tr></tbody></table>';

export const CONFIG = {
  initLocale: 'en',
  parser,
  log: { level: 'error' },
  translations: {
    en: {
      plain: 'Hello!',
      article: article('Hi {name}', 'Read ', 'the docs'),
      table: TABLE_DOCUMENT,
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

/** `TABLE` as the server renders it, with the anchors hydration reads. */
export const TABLE_BODY = '<!--[--><!--[--><!--[--><!--[-1--><!----><table><!--[--><!--[-1--><!----><tbody><!--[--><!--[-1--><!----><tr><!--[--><!--[-1--><!----><th><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Name<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></th><!----><!--]--><!--[-1--><!----><th><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Role<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></th><!----><!--]--><!--]--><!----></tr><!----><!--]--><!--[-1--><!----><tr><!--[--><!--[-1--><!----><td><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Ann<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></td><!----><!--]--><!--[-1--><!----><td><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Author<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></td><!----><!--]--><!--]--><!----></tr><!----><!--]--><!--]--><!----></tbody><!----><!--]--><!--]--><!----></table><!----><!--]--><!--]--><!--]--><!--]-->';

const link = (linkType: string, id: string) => ({ target: { sys: { id, type: 'Link', linkType } } });

/**
 * A rich text field as Contentful's Content Delivery API returns it, every
 * node with its `data` and every text node with its `marks`, the references
 * to an entry and an asset included.
 */
export const CONTENTFUL = node('document', [
  node('heading-1', [text('Release notes')]),
  node('paragraph', [
    text('What is '),
    text('new', ['bold', 'italic']),
    text(' in', ['bold']),
    text(' '),
    text('3.0', ['code']),
    text(' for '),
    node('entry-hyperlink', [text('the team')], link('Entry', 'team')),
    text('. See '),
    node('hyperlink', [text('the site')], { uri: 'https://example.com' }),
    text('.'),
  ]),
  node('ordered-list', [
    node('list-item', [node('paragraph', [text('Old', ['strikethrough'])])]),
    node('list-item', [
      node('paragraph', [text('New', ['underline'])]),
      node('unordered-list', [node('list-item', [node('paragraph', [text('Nested')])])]),
    ]),
  ]),
  node('blockquote', [node('paragraph', [text('Quoted')])]),
  node('hr', []),
  node('embedded-asset-block', [], link('Asset', 'diagram')),
  node('table', [
    node('table-row', [node('table-header-cell', [node('paragraph', [text('H')])], { colspan: 2, rowspan: 1 })]),
    node('table-row', [
      node('table-cell', [node('paragraph', [text('2', ['subscript'])])]),
      node('table-cell', [node('paragraph', [text('3', ['superscript'])])]),
    ]),
  ]),
  node('paragraph', [text('')]),
]);

export const CONTENTFUL_HTML = '<h1>Release notes</h1>'
  + '<p>What is <strong><em>new</em> in</strong> <code>3.0</code> for the team. See <a href="https://example.com">the site</a>.</p>'
  + '<ol><li><p><s>Old</s></p></li><li><p><u>New</u></p><ul><li><p>Nested</p></li></ul></li></ol>'
  + '<blockquote><p>Quoted</p></blockquote><hr>'
  + '<table><tbody><tr><th colspan="2"><p>H</p></th></tr><tr><td><p><sub>2</sub></p></td><td><p><sup>3</sup></p></td></tr></tbody></table>'
  + '<p></p>';
