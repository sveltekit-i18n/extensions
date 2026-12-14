import { describe, expect, it } from 'vitest';

import { documentsFactory } from '../../src';
import { CONFIG } from '../data';

const context = (key: string) => ({ key, locale: 'en' });

describe('documentsFactory', () => {
  const detect = documentsFactory();

  it('gives the dotted paths of the text leaves of a document, relative to it and in its order', () => {
    expect(detect(CONFIG.translations.en.article, context('article'))).toEqual([
      '0.children.0.text',
      '1.children.0.text',
      '1.children.1.children.0.text',
      '1.children.2.text',
    ]);
  });

  it('gives an empty list for a document without text', () => {
    expect(detect([{ type: 'paragraph', children: [] }], context('k'))).toEqual([]);
  });

  it('gives `null` for anything else, and never throws', () => {
    const cyclic: { type: string; children: unknown[] } = { type: 'quote', children: [] };

    cyclic.children.push(cyclic);

    [
      undefined,
      null,
      'text',
      7,
      {},
      [],
      CONFIG.translations.en,
      ['a', 'b'],
      [{ text: 'a leaf at the root' }],
      [{ children: [{ text: 7 }] }],
      [{ children: [null] }],
      [{ children: [[]] }],
      [cyclic],
      [Object.create({ children: [] })],
    ].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('gives `null` for a document Portable Text reads, and takes an element that merely carries `_type`', () => {
    const span = (value: string) => ({ _type: 'span', text: value });

    expect(detect([{ _type: 'block', children: [span('a')] }], context('k'))).toBeNull();
    expect(detect([{ _type: 'image' }, { _type: 'block', children: [span('a'), { _type: 'badge' }] }], context('k'))).toBeNull();
    expect(detect([{ _type: 'block', children: [] }], context('k'))).toBeNull();
    expect(detect([{ _type: 'figure', children: [{ text: 'a' }] }, { _type: 'block', children: [span('b')] }], context('k'))).toBeNull();

    expect(detect([{ _type: 'block', children: [{ text: 'a' }] }], context('k'))).toEqual(['0.children.0.text']);
    expect(detect([{ _type: 'x', type: 'paragraph', children: [span('a')] }], context('k'))).toEqual(['0.children.0.text']);
    expect(detect([{ _type: 'block', children: [{ _type: 'span', text: 'a' }] }, { type: 'paragraph', children: [] }], context('k'))).toEqual(['0.children.0.text']);
  });

  it('gives `null` for a value that holds one object twice, so its work is bounded by its objects', () => {
    let shared: unknown = { text: 'a' };

    for (let level = 0; level < 30; level += 1) shared = { type: 'quote', children: [shared, shared] };

    const cyclic: { type: string; children: unknown[] } = { type: 'quote', children: [] };
    const leaf = { text: 'a' };

    cyclic.children.push(cyclic, cyclic);

    [[shared], [cyclic], [{ type: 'paragraph', children: [leaf, leaf] }]].forEach((value) => expect(detect(value, context('k'))).toBeNull());
  });

  it('reads a document of any width by a stack of its own', () => {
    const wide = [{ type: 'paragraph', children: Array.from({ length: 200_000 }, () => ({ text: 'a' })) }];

    expect(detect(wide, context('k'))).toHaveLength(200_000);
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
