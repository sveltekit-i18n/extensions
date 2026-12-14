import { toDotNotation } from '@sveltekit-i18n/base/utils';
import { describe, expect, it } from 'vitest';

import { documentsFactory } from '../../src';
import { CONFIG, TABLE_DOCUMENT } from '../data';

const context = (key: string) => ({ key, locale: 'en' });
const text = (value: string, marks: unknown[] = []) => ({ type: 'text', text: value, marks });
const node = (type: string, ...content: unknown[]) => ({ type, content });
const doc = (...content: unknown[]) => ({ type: 'doc', content });

/** A document nested `count` blockquotes deep around a paragraph. */
const nested = (count: number) => {
  let inner: unknown = node('paragraph', text('x'));

  for (let index = 0; index < count; index += 1) inner = node('blockquote', inner);

  return doc(inner);
};

describe('documentsFactory', () => {
  const detect = documentsFactory();

  it('gives the dotted paths of the text of a document, relative to it and in its order', () => {
    expect(detect(CONFIG.translations.en.article, context('article'))).toEqual([
      'content.0.content.0.text',
      'content.1.content.0.text',
      'content.1.content.1.text',
      'content.1.content.2.text',
    ]);
  });

  it('gives the keys the core dot-notates the text of a document under', () => {
    const document = doc(
      { type: 'image', attrs: { src: '/a.png', alt: 'no text' } },
      node('paragraph', text('a'), { type: 'hardBreak', text: 'no text either' }, text('b', [{ type: 'link', attrs: { href: '/a' } }])),
      node('bulletList', node('listItem', node('paragraph', text('c')))),
    );
    const keys = Object.keys(toDotNotation({ k: document }) ?? {});
    const leaves = detect(document, context('k'));

    expect(leaves).toEqual(['content.1.content.0.text', 'content.1.content.2.text', 'content.2.content.0.content.0.content.0.text']);
    leaves?.forEach((leaf) => expect(keys).toContain(`k.${leaf}`));
    detect(TABLE_DOCUMENT, context('k'))?.forEach((leaf) => expect(Object.keys(toDotNotation({ k: TABLE_DOCUMENT }) ?? {})).toContain(`k.${leaf}`));
  });

  it('gives an empty list for a document without text', () => {
    expect(detect({ type: 'doc' }, context('k'))).toEqual([]);
    expect(detect(doc(), context('k'))).toEqual([]);
    expect(detect(doc(node('paragraph'), { type: 'horizontalRule' }), context('k'))).toEqual([]);
  });

  it('gives `null` for anything else, and never throws', () => {
    [
      undefined,
      null,
      'text',
      7,
      {},
      [],
      CONFIG.translations.en,
      { type: 'paragraph', content: [text('a')] },
      { type: 'doc', content: 'none' },
      { type: 'doc', content: null },
      doc('a string'),
      doc(null),
      doc([]),
      doc({ content: [] }),
      doc({ type: 7 }),
      doc(node('paragraph', { type: 'text' })),
      doc(node('paragraph', { type: 'text', text: 7 })),
      doc({ type: 'paragraph', content: {} }),
      Object.create(doc(node('paragraph', text('a')))),
      [{ type: 'paragraph', children: [{ type: 'text', text: 'a Slate document' }] }],
      [{ _type: 'block', children: [{ _type: 'span', text: 'a Portable Text document' }] }],
    ].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a value that holds one object twice, so its work is bounded by its objects', () => {
    const shared = text('a');
    const twice = node('paragraph', text('b'));
    const cyclic: { type: string; content: unknown[] } = { type: 'paragraph', content: [] };

    cyclic.content.push(cyclic);

    [doc(node('paragraph', shared, shared)), doc(twice, twice), doc(node('paragraph', shared), node('paragraph', shared)), doc(cyclic)]
      .forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a document that renders more than 32 elements deep', () => {
    const marked = (count: number) => doc(node('paragraph', text('x', Array.from({ length: count }, (_, index) => ({ type: `m${index}` })))));
    const table = (depth: number) => {
      const document = nested(depth);
      let inner = document.content[0] as { content: unknown[] };

      while ((inner.content[0] as { type: string }).type === 'blockquote') inner = inner.content[0] as { content: unknown[] };

      inner.content = [node('table', node('tableRow', node('tableCell', text('x'))))];

      return document;
    };

    expect(detect(nested(31), context('k'))).toHaveLength(1);
    expect(detect(nested(32), context('k'))).toBeNull();
    expect(detect(nested(10_000), context('k'))).toBeNull();
    expect(detect(marked(31), context('k'))).toHaveLength(1);
    expect(detect(marked(32), context('k'))).toBeNull();
    // A table, its body, its row and its cell are four levels.
    expect(detect(table(28), context('k'))).toHaveLength(1);
    expect(detect(table(29), context('k'))).toBeNull();
    // Each mark a text node names counts, one it names twice too: which marks are one is the mappings' to say.
    expect(detect(doc(node('paragraph', text('x', Array.from({ length: 31 }, () => ({ type: 'bold' }))))), context('k'))).toHaveLength(1);
    expect(detect(doc(node('paragraph', text('x', Array.from({ length: 32 }, () => ({ type: 'bold' }))))), context('k'))).toBeNull();
    expect(detect(doc(node('paragraph', text('x', Array.from({ length: 10_000 }, () => ({ type: 'link', attrs: { href: '/a' } }))))), context('k'))).toBeNull();
  });

  it('never throws on a mark whose attributes hold a list with a hole, and reads no length of it', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(detect(doc(node('paragraph', text('a', [{ type: 'x', attrs: { list: [, 1] } }]))), context('k'))).toHaveLength(1);
    expect(detect(doc(node('paragraph', text('a', [{ type: 'x', attrs: { list: new Array(2) } }]))), context('k'))).toHaveLength(1);
    expect(detect(doc(node('paragraph', text('a', [{ type: 'x', attrs: { list: new Array(1e8) } }]))), context('k'))).toHaveLength(1);
  });

  it('reads a document of any width', () => {
    // Built without a spread, which would pass 200,000 arguments.
    const texts = { type: 'doc', content: [{ type: 'paragraph', content: Array.from({ length: 200_000 }, () => text('a')) }] };
    const paragraphs = { type: 'doc', content: Array.from({ length: 200_000 }, () => node('paragraph', text('a'))) };

    expect(detect(texts, context('k'))).toHaveLength(200_000);
    expect(detect(paragraphs, context('k'))).toHaveLength(200_000);
  });

  it('takes only the keys of `keys` when it is given, and of those only a document', () => {
    const listed = documentsFactory({ keys: ['article', 'plain'] });
    const { article } = CONFIG.translations.en;

    expect(listed(article, context('article'))).toHaveLength(4);
    expect(listed(article, context('other'))).toBeNull();
    expect(listed({ not: 'a document' }, context('plain'))).toBeNull();
    expect(documentsFactory({ keys: [] })(article, context('article'))).toBeNull();
  });

  it('reads options that are none as no options', () => {
    const { article } = CONFIG.translations.en;

    expect(documentsFactory(undefined)(article, context('article'))).toHaveLength(4);
    expect(documentsFactory({ keys: 'article' as never })(article, context('article'))).toHaveLength(4);
    expect(documentsFactory()(article, undefined as never)).toHaveLength(4);
  });
});
