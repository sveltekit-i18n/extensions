import { toDotNotation } from '@sveltekit-i18n/base/utils';
import { describe, expect, it } from 'vitest';

import { documentsFactory } from '../../src';
import { CONFIG, CONTENTFUL, TABLE_DOCUMENT } from '../data';

const context = (key: string) => ({ key, locale: 'en' });
const text = (value: string, marks: unknown[] = []) => ({ nodeType: 'text', value, marks, data: {} });
const node = (nodeType: string, ...content: unknown[]) => ({ nodeType, data: {}, content });
const doc = (...content: unknown[]) => ({ nodeType: 'document', data: {}, content });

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
      'content.0.content.0.value',
      'content.1.content.0.value',
      'content.1.content.1.content.0.value',
      'content.1.content.2.value',
    ]);
  });

  it('gives the keys the core dot-notates the text of a document under', () => {
    const document = doc(
      { nodeType: 'embedded-asset-block', data: { target: { sys: { id: 'a', type: 'Link', linkType: 'Asset' } } }, content: [] },
      node('paragraph', text('a'), { nodeType: 'embedded-entry-inline', data: {}, content: [] }, text('b', [{ type: 'bold' }])),
      node('unordered-list', node('list-item', node('paragraph', text('c')))),
    );
    const keys = Object.keys(toDotNotation({ k: document }) ?? {});
    const leaves = detect(document, context('k'));

    expect(leaves).toEqual(['content.1.content.0.value', 'content.1.content.2.value', 'content.2.content.0.content.0.content.0.value']);
    leaves?.forEach((leaf) => expect(keys).toContain(`k.${leaf}`));
    [TABLE_DOCUMENT, CONTENTFUL].forEach((value) => detect(value, context('k'))
      ?.forEach((leaf) => expect(Object.keys(toDotNotation({ k: value }) ?? {})).toContain(`k.${leaf}`)));
  });

  it('gives an empty list for a document without text', () => {
    expect(detect({ nodeType: 'document' }, context('k'))).toEqual([]);
    expect(detect(doc(), context('k'))).toEqual([]);
    expect(detect(doc(node('paragraph'), node('hr')), context('k'))).toEqual([]);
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
      { nodeType: 'paragraph', content: [text('a')] },
      { nodeType: 'document', content: 'none' },
      { nodeType: 'document', content: null },
      doc('a string'),
      doc(null),
      doc([]),
      doc({ content: [] }),
      doc({ nodeType: 7 }),
      doc(node('paragraph', { nodeType: 'text' })),
      doc(node('paragraph', { nodeType: 'text', value: 7 })),
      doc(node('paragraph', { nodeType: 'text', text: 'a ProseMirror text' })),
      doc({ nodeType: 'paragraph', content: {} }),
      Object.create(doc(node('paragraph', text('a')))),
      { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a ProseMirror document' }] }] },
      { type: 'doc', nodeType: 'document', content: [] },
      [{ type: 'paragraph', children: [{ type: 'text', text: 'a Slate document' }] }],
      [{ _type: 'block', children: [{ _type: 'span', text: 'a Portable Text document' }] }],
    ].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a value that holds one object twice, so its work is bounded by its objects', () => {
    const shared = text('a');
    const twice = node('paragraph', text('b'));
    const cyclic: { nodeType: string; content: unknown[] } = { nodeType: 'paragraph', content: [] };

    cyclic.content.push(cyclic);

    [doc(node('paragraph', shared, shared)), doc(twice, twice), doc(node('paragraph', shared), node('paragraph', shared)), doc(cyclic)]
      .forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a document that renders more than 32 elements deep', () => {
    const marked = (count: number) => doc(node('paragraph', text('x', Array.from({ length: count }, (_, index) => ({ type: `m${index}` })))));
    const table = (depth: number) => {
      const document = nested(depth);
      let inner = document.content[0] as { content: unknown[] };

      while ((inner.content[0] as { nodeType: string }).nodeType === 'blockquote') inner = inner.content[0] as { content: unknown[] };

      inner.content = [node('table', node('table-row', node('table-cell', text('x'))))];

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
    expect(detect(doc(node('paragraph', text('x', Array.from({ length: 10_000 }, () => ({ type: 'bold' }))))), context('k'))).toHaveLength(1);
  });

  it('reads a document of any width', () => {
    // Built without a spread, which would pass 200,000 arguments.
    const texts = { nodeType: 'document', content: [{ nodeType: 'paragraph', content: Array.from({ length: 200_000 }, () => text('a')) }] };
    const paragraphs = { nodeType: 'document', content: Array.from({ length: 200_000 }, () => node('paragraph', text('a'))) };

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
