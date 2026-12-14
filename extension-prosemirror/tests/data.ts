import type { Config } from '@sveltekit-i18n/base';

/** A parser that fills `{name}` placeholders and returns everything else as it is. */
export const parser: Config.T['parser'] = {
  parse: (text, [payload], _locale, key) => (typeof text === 'string'
    ? text.replace(/\{(\w+)\}/g, (_, name: string) => String((payload as Record<string, string | number> | undefined)?.[name] ?? ''))
    : key),
};

const text = (value: string, marks: unknown[] = []) => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });

const article = (title: string, read: string, docs: string) => ({
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [text(title)] },
    {
      type: 'paragraph',
      content: [
        text(read),
        text(docs, [{ type: 'bold' }, { type: 'link', attrs: { href: '/docs', target: null, rel: null, class: null } }]),
        text('.'),
      ],
    },
  ],
});

const cell = (type: string, value: string) => ({ type, attrs: { colspan: 1, rowspan: 1, colwidth: null }, content: [{ type: 'paragraph', content: [text(value)] }] });

/** A table as Tiptap stores it: rows straight inside the table. */
export const TABLE_DOCUMENT = {
  type: 'doc',
  content: [{
    type: 'table',
    content: [
      { type: 'tableRow', content: [cell('tableHeader', 'Name'), cell('tableHeader', 'Role')] },
      { type: 'tableRow', content: [cell('tableCell', '{name}'), cell('tableCell', 'Author')] },
    ],
  }],
};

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

export const ARTICLE = '<h2>Hi Ann</h2><p>Read <strong><a href="/docs">the docs</a></strong>.</p>';
export const ARTICLE_CS = '<h2>Ahoj Ann</h2><p>Přečti si <strong><a href="/docs">dokumentaci</a></strong>.</p>';

/** `ARTICLE` as the server renders it, with the anchors hydration reads. */
export const ARTICLE_BODY = '<!--[--><!--[--><!--[--><!--[-1--><!----><h2><!--[--><!--[0-->Hi Ann<!--]--><!--]--><!----></h2><!----><!--]--><!--[-1--><!----><p><!--[--><!--[0-->Read <!--]--><!--[-1--><!----><strong><!--[--><!--[-1--><!----><a href="/docs"><!--[--><!--[0-->the docs<!--]--><!--]--><!----></a><!----><!--]--><!--]--><!----></strong><!----><!--]--><!--[0-->.<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!--]--><!--]-->';

/** `TABLE` as the server renders it, with the anchors hydration reads. */
export const TABLE_BODY = '<!--[--><!--[--><!--[--><!--[-1--><!----><table><!--[--><!--[-1--><!----><tbody><!--[--><!--[-1--><!----><tr><!--[--><!--[-1--><!----><th><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Name<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></th><!----><!--]--><!--[-1--><!----><th><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Role<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></th><!----><!--]--><!--]--><!----></tr><!----><!--]--><!--[-1--><!----><tr><!--[--><!--[-1--><!----><td><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Ann<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></td><!----><!--]--><!--[-1--><!----><td><!--[--><!--[-1--><!----><p><!--[--><!--[0-->Author<!--]--><!--]--><!----></p><!----><!--]--><!--]--><!----></td><!----><!--]--><!--]--><!----></tr><!----><!--]--><!--]--><!----></tbody><!----><!--]--><!--]--><!----></table><!----><!--]--><!--]--><!--]--><!--]-->';

const link = (href: string) => ({ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow', class: null } });

/** A document as Tiptap's StarterKit, Link, Image and Table extensions store it. */
export const TIPTAP = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { textAlign: null, level: 1 }, content: [{ type: 'text', text: 'Release notes' }] },
    {
      type: 'paragraph',
      attrs: { textAlign: 'left' },
      content: [
        { type: 'text', text: 'What is ' },
        { type: 'text', marks: [{ type: 'bold' }, { type: 'italic' }], text: 'new' },
        { type: 'text', marks: [{ type: 'bold' }], text: ' in ' },
        { type: 'text', marks: [{ type: 'code' }], text: '3.0' },
        { type: 'hardBreak' },
        { type: 'text', text: 'See ' },
        { type: 'text', marks: [link('https://example.com')], text: 'the site' },
        { type: 'text', text: '.' },
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 1, type: null },
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', marks: [{ type: 'strike' }], text: 'Old' }] }] },
        {
          type: 'listItem',
          content: [
            { type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', marks: [{ type: 'underline' }], text: 'New' }] },
            { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', text: 'Nested' }] }] }] },
          ],
        },
      ],
    },
    { type: 'blockquote', content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', text: 'Quoted' }] }] },
    { type: 'codeBlock', attrs: { language: 'ts' }, content: [{ type: 'text', text: 'const a = 1;' }] },
    { type: 'horizontalRule' },
    { type: 'image', attrs: { src: '/a.png', alt: 'A diagram', title: null, width: null, height: null } },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            { type: 'tableHeader', attrs: { colspan: 2, rowspan: 1, colwidth: null }, content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', text: 'H' }] }] },
          ],
        },
        {
          type: 'tableRow',
          content: [
            { type: 'tableCell', attrs: { colspan: 1, rowspan: 1, colwidth: [100] }, content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', marks: [{ type: 'subscript' }], text: '2' }] }] },
            { type: 'tableCell', attrs: { colspan: 1, rowspan: 1, colwidth: null }, content: [{ type: 'paragraph', attrs: { textAlign: null }, content: [{ type: 'text', marks: [{ type: 'superscript' }], text: '3' }] }] },
          ],
        },
      ],
    },
  ],
};

export const TIPTAP_HTML = '<h1>Release notes</h1>'
  + '<p>What is <strong><em>new</em> in </strong><code>3.0</code><br>See <a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">the site</a>.</p>'
  + '<ol><li><p><s>Old</s></p></li><li><p><u>New</u></p><ul><li><p>Nested</p></li></ul></li></ol>'
  + '<blockquote><p>Quoted</p></blockquote><pre>const a = 1;</pre><hr><img src="/a.png" alt="A diagram">'
  + '<table><tbody><tr><th colspan="2"><p>H</p></th></tr><tr><td><p><sub>2</sub></p></td><td><p><sup>3</sup></p></td></tr></tbody></table>';

/** A rich text field as Storyblok's Management API returns it, in its `snake_case` spellings. */
export const STORYBLOK = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2, textAlign: null }, content: [{ type: 'text', text: 'About us' }] },
    {
      type: 'paragraph',
      attrs: { textAlign: null },
      content: [
        { type: 'text', text: 'Read ' },
        {
          type: 'text',
          marks: [{ type: 'link', attrs: { href: '/about', uuid: 'a1b2', anchor: null, target: '_self', linktype: 'story', custom: {} } }, { type: 'bold' }],
          text: 'our story',
        },
        { type: 'hard_break' },
        { type: 'text', marks: [{ type: 'italic' }], text: 'Since 1999' },
      ],
    },
    {
      type: 'bullet_list',
      content: [
        { type: 'list_item', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] }] },
        { type: 'list_item', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Two' }] }] },
      ],
    },
    { type: 'ordered_list', attrs: { order: 3 }, content: [{ type: 'list_item', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Three' }] }] }] },
    { type: 'code_block', attrs: { class: 'language-js' }, content: [{ type: 'text', text: 'run()' }] },
    { type: 'horizontal_rule' },
    {
      type: 'image',
      attrs: { id: 1, alt: 'Team', src: 'https://a.storyblok.com/f/1/team.jpg', title: 'The team', source: '', copyright: '', meta_data: {} },
    },
    { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'strike' }], text: 'Old' }] }] },
  ],
};

export const STORYBLOK_HTML = '<h2>About us</h2>'
  + '<p>Read <a href="/about" target="_self"><strong>our story</strong></a><br><em>Since 1999</em></p>'
  + '<ul><li><p>One</p></li><li><p>Two</p></li></ul><ol start="3"><li><p>Three</p></li></ol><pre>run()</pre><hr>'
  + '<img src="https://a.storyblok.com/f/1/team.jpg" alt="Team" title="The team">'
  + '<blockquote><p><s>Old</s></p></blockquote>';
