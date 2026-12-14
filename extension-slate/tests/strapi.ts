// Written from the node types of `@strapi/blocks-react-renderer` 1.0.2, not exported from a Strapi instance,
// but for the fields of `EDITOR`, which the source of Strapi 5's Blocks editor writes and those types do not name.

const text = (value: string, modifiers: Record<string, boolean> = {}) => ({ type: 'text', text: value, ...modifiers });

/** One document per block type, as a Blocks field holds it. */
export const BLOCKS = {
  paragraph: [{ type: 'paragraph', children: [text('A paragraph.')] }],
  empty: [{ type: 'paragraph', children: [text('')] }],
  headings: [1, 2, 3, 4, 5, 6].map((level) => ({ type: 'heading', level, children: [text(`Level ${level}`)] })),
  unordered: [{
    type: 'list',
    format: 'unordered',
    children: [
      { type: 'list-item', children: [text('One')] },
      {
        type: 'list',
        format: 'ordered',
        children: [{ type: 'list-item', children: [text('Nested')] }],
      },
      { type: 'list-item', children: [text('Two')] },
    ],
  }],
  ordered: [{
    type: 'list',
    format: 'ordered',
    children: [
      { type: 'list-item', children: [text('First '), { type: 'link', url: 'https://strapi.io', children: [text('linked')] }] },
      { type: 'list-item', children: [text('Second')] },
    ],
  }],
  quote: [{ type: 'quote', children: [text('A quote, '), text('emphasized', { italic: true })] }],
  code: [{ type: 'code', children: [text('const a = 1;\nconst b = 2;')] }],
  link: [{
    type: 'paragraph',
    children: [
      text('Read '),
      { type: 'link', url: '/docs', children: [text('the docs', { bold: true })] },
      text('.'),
    ],
  }],
  image: [{
    type: 'image',
    image: {
      name: 'cat.jpg',
      alternativeText: 'A cat',
      url: '/uploads/cat_1a2b3c.jpg',
      caption: null,
      width: 800,
      height: 600,
      formats: {
        thumbnail: { name: 'thumbnail_cat.jpg', hash: 'thumbnail_cat_1a2b3c', ext: '.jpg', mime: 'image/jpeg', width: 208, height: 156, size: 6.2, url: '/uploads/thumbnail_cat_1a2b3c.jpg' },
      },
      hash: 'cat_1a2b3c',
      ext: '.jpg',
      mime: 'image/jpeg',
      size: 48.1,
      previewUrl: null,
      provider: 'local',
      provider_metadata: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    children: [text('')],
  }],
  imageWithoutAlt: [{
    type: 'image',
    image: {
      name: 'dog.png',
      alternativeText: null,
      url: 'https://cdn.example.com/dog.png',
      width: 320,
      height: 240,
      hash: 'dog',
      ext: '.png',
      mime: 'image/png',
      size: 12,
      provider: 'aws-s3',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    children: [text('')],
  }],
  modifiers: [{
    type: 'paragraph',
    children: [
      text('bold', { bold: true }),
      text(' '),
      text('italic', { italic: true }),
      text(' '),
      text('underline', { underline: true }),
      text(' '),
      text('strikethrough', { strikethrough: true }),
      text(' '),
      text('code', { code: true }),
      text(' '),
      text('all', { code: true, strikethrough: true, underline: true, italic: true, bold: true }),
      text(' '),
      text('unset', { bold: false }),
    ],
  }],
  newline: [{ type: 'paragraph', children: [text('One line\nanother')] }],
};

/** The blocks of `BLOCKS` with the fields Strapi 5's editor adds: a code block's `language`, a nested list's `indentLevel`. */
export const EDITOR = {
  code: [{ type: 'code', language: 'plaintext', children: [text('const a = 1;\nconst b = 2;')] }],
  unordered: [{
    type: 'list',
    format: 'unordered',
    children: [
      { type: 'list-item', children: [text('One')] },
      {
        type: 'list',
        format: 'ordered',
        indentLevel: 1,
        children: [{ type: 'list-item', children: [text('Nested')] }],
      },
      { type: 'list-item', children: [text('Two')] },
    ],
  }],
  link: [{
    type: 'paragraph',
    children: [
      text('Read '),
      { type: 'link', url: '/docs', rel: '', target: '', children: [text('the docs', { bold: true })] },
      text('.'),
    ],
  }],
};

/** A link an editor filled `rel` and `target` of. */
export const LINK_FIELDS = [{
  type: 'paragraph',
  children: [{ type: 'link', url: 'https://example.com', rel: 'nofollow sponsored', target: '_blank', children: [text('partner')] }],
}];

/** The markup the default vocabulary renders of each document of `BLOCKS`. */
export const MARKUP: Record<keyof typeof BLOCKS, string> = {
  paragraph: '<p>A paragraph.</p>',
  empty: '<p></p>',
  headings: '<h1>Level 1</h1><h2>Level 2</h2><h3>Level 3</h3><h4>Level 4</h4><h5>Level 5</h5><h6>Level 6</h6>',
  unordered: '<ul><li>One</li><ol><li>Nested</li></ol><li>Two</li></ul>',
  ordered: '<ol><li>First <a href="https://strapi.io">linked</a></li><li>Second</li></ol>',
  quote: '<blockquote>A quote, <em>emphasized</em></blockquote>',
  code: '<pre>const a = 1;\nconst b = 2;</pre>',
  link: '<p>Read <a href="/docs"><strong>the docs</strong></a>.</p>',
  image: '<img src="/uploads/cat_1a2b3c.jpg" alt="A cat" width="800" height="600">',
  imageWithoutAlt: '<img src="https://cdn.example.com/dog.png" alt="" width="320" height="240">',
  modifiers: '<p><strong>bold</strong> <em>italic</em> <u>underline</u> <s>strikethrough</s> <code>code</code> '
    + '<strong><em><u><s><code>all</code></s></u></em></strong> unset</p>',
  newline: '<p>One line\nanother</p>',
};

/** Documents of the shape Strapi's renderer types, which the default renders otherwise than it does. */
export const DIFFERENCES = {
  urlScheme: [{
    type: 'paragraph',
    children: [
      { type: 'link', url: 'sms:+1', children: [text('Text us')] },
      text(' '),
      { type: 'link', url: 'ftp://h/f', children: [text('the file')] },
    ],
  }],
  imageScheme: [{
    type: 'image',
    image: { name: 'cat.jpg', alternativeText: 'A cat', url: 'ftp://h/cat.jpg', width: 800, height: 600 },
    children: [text('')],
  }],
  emptyModified: [{ type: 'paragraph', children: [text('A'), text('', { bold: true }), text('B')] }],
  headingLevel: [{ type: 'heading', level: 7, children: [text('Level 7')] }],
  unknownType: [{ type: 'callout', children: [text('A callout')] }],
  truthyModifier: [{ type: 'paragraph', children: [{ type: 'text', text: 'not bold', bold: 1, italic: 'yes' }] }],
};
