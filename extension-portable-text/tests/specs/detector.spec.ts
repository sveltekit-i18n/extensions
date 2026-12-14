import { toDotNotation } from '@sveltekit-i18n/base/utils';
import { describe, expect, it } from 'vitest';

import { documentsFactory } from '../../src';
import { CONFIG } from '../data';

const context = (key: string) => ({ key, locale: 'en' });
const span = (text: string, marks: string[] = []) => ({ _type: 'span', text, marks });
const block = (...children: unknown[]) => ({ _type: 'block', children });

describe('documentsFactory', () => {
  const detect = documentsFactory();

  it('gives the dotted paths of the spans of a document, relative to it and in its order', () => {
    expect(detect(CONFIG.translations.en.article, context('article'))).toEqual([
      '0.children.0.text',
      '1.children.0.text',
      '1.children.1.text',
      '1.children.2.text',
    ]);
  });

  it('gives the keys the core dot-notates the text of a document under', () => {
    const document = [
      { _type: 'image', url: '/a.png', caption: 'no span' },
      { ...block(span('a'), { _type: 'badge', text: 'no span either' }, span('b', ['l'])), markDefs: [{ _type: 'link', _key: 'l', href: '/a' }] },
      { ...block(span('c')), listItem: 'bullet', level: 2 },
    ];
    const keys = Object.keys(toDotNotation({ k: document }) ?? {});
    const leaves = detect(document, context('k'));

    expect(leaves).toEqual(['1.children.0.text', '1.children.2.text', '2.children.0.text']);
    leaves?.forEach((leaf) => expect(keys).toContain(`k.${leaf}`));
  });

  it('gives an empty list for a document without text', () => {
    expect(detect([block()], context('k'))).toEqual([]);
    expect(detect([block({ _type: 'badge' }), { _type: 'image' }], context('k'))).toEqual([]);
  });

  it('gives the spans of the text blocks alone, whatever a member of another type holds', () => {
    expect(detect([{ _type: 'gallery', children: ['a.jpg'] }, block(span('a'))], context('k'))).toEqual(['1.children.0.text']);
    expect(detect([{ _type: 'table', children: [{ cells: ['x'] }] }, { _type: 'figure', children: [{ text: 'b' }] }, block(span('a'))], context('k'))).toEqual(['2.children.0.text']);
    expect(detect([block({ _type: 'badge', text: 'b', children: [span('c')] }, span('a'))], context('k'))).toEqual(['0.children.1.text']);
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
      ['a', 'b'],
      [{ _type: 'image' }],
      [{ _type: 'block' }],
      [block({ _type: 'span', text: 7 })],
      [block(null)],
      [block([])],
      [block(span('a')), { children: [] }],
      [Object.create(block(span('a')))],
      [{ type: 'paragraph', children: [{ type: 'text', text: 'a Slate document' }] }],
    ].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a value that holds one object twice, so its work is bounded by its objects', () => {
    const shared = span('a');
    const twice = block(span('b'));
    const cyclic: { _type: string; children: unknown[] } = { _type: 'block', children: [] };

    cyclic.children.push(cyclic);

    [[block(shared, shared)], [twice, twice], [block(shared), block(shared)], [cyclic]].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a document that renders more than 32 elements deep', () => {
    const rising = (count: number) => Array.from({ length: count }, (_, index) => ({ ...block(span('x')), listItem: 'bullet', level: index + 1 }));
    const marked = (count: number) => [block(span('x', Array.from({ length: count }, (_, index) => `m${index}`)))];

    expect(detect(rising(16), context('k'))).toHaveLength(16);
    expect(detect(rising(17), context('k'))).toBeNull();
    expect(detect(rising(10_000), context('k'))).toBeNull();
    expect(detect(marked(31), context('k'))).toHaveLength(1);
    expect(detect(marked(32), context('k'))).toBeNull();
    expect(detect([block(span('x', Array.from({ length: 10_000 }, () => 'strong')))], context('k'))).toHaveLength(1);
  });

  it('reads a document of any width', () => {
    const spans = [{ _type: 'block', children: Array.from({ length: 200_000 }, () => span('a')) }];
    const blocks = Array.from({ length: 200_000 }, () => ({ ...block(span('a')), listItem: 'bullet', level: 1e9 }));

    expect(detect(spans, context('k'))).toHaveLength(200_000);
    expect(detect(blocks, context('k'))).toHaveLength(200_000);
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
