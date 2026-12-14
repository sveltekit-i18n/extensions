import { I18n } from '@sveltekit-i18n/base';
import { describe, expect, it } from 'vitest';

import slate from '../../src';
import type { Options, Report } from '../../src';
import { parser } from '../data';
import { render } from '../render';
import { BLOCKS, DIFFERENCES, EDITOR, LINK_FIELDS, MARKUP } from '../strapi';

const setup = (options: Omit<Options, 'onReport'> = {}) => {
  const reports: Report[] = [];
  const i18n = new I18n({
    initLocale: 'en',
    parser,
    log: { level: 'error' },
    translations: { en: { blocks: BLOCKS, editor: EDITOR, linkFields: LINK_FIELDS, differences: DIFFERENCES, page: Object.values(BLOCKS).flat() } },
    extensions: [slate({ ...options, onReport: (report) => reports.push(report) })],
  });

  const shown = (key: string) => {
    const page = render(i18n, () => ({ key }));
    const markup = page.html();

    page.destroy();

    return markup;
  };

  return { shown, reports };
};

describe('a Strapi Blocks document', () => {
  it.each(Object.keys(BLOCKS) as (keyof typeof BLOCKS)[])('renders `%s` with the default vocabulary, without a report', (name) => {
    const { shown, reports } = setup();

    expect(shown(`blocks.${name}`)).toBe(MARKUP[name]);
    expect(reports).toEqual([]);
  });

  it('renders every block of a field in one document, without a report', () => {
    const { shown, reports } = setup();

    expect(shown('page')).toBe(Object.values(MARKUP).join(''));
    expect(reports).toEqual([]);
  });

  it.each(Object.keys(EDITOR) as (keyof typeof EDITOR)[])('renders `%s` with the fields Strapi\'s editor adds as without them, without a report', (name) => {
    const { shown, reports } = setup();

    expect(shown(`editor.${name}`)).toBe(MARKUP[name]);
    expect(reports).toEqual([]);
  });

  it('renders a link\'s `rel` and `target` only through a mapping, which leaves out the empty ones the editor writes', () => {
    const plain = setup();

    expect(plain.shown('linkFields')).toBe('<p><a href="https://example.com">partner</a></p>');
    expect(plain.reports).toEqual([]);

    const mapped = setup({
      elements: {
        link: (node) => ({
          name: 'link',
          props: { href: node.url, rel: node.rel || undefined, target: node.target || undefined },
        }),
      },
    });

    expect(mapped.shown('linkFields')).toBe('<p><a href="https://example.com" rel="nofollow sponsored" target="_blank">partner</a></p>');
    expect(mapped.shown('editor.link')).toBe(MARKUP.link);
    expect(mapped.reports).toEqual([]);
  });
});

describe('a Strapi Blocks document the default renders otherwise than Strapi\'s renderer', () => {
  const codes = (reports: Report[]) => reports.map(({ code, node, attribute }) => ({ code, node, attribute }));

  it('renders a link whose `url` has a scheme that is not allowed without `href`, and reports it', () => {
    const { shown, reports } = setup();

    expect(shown('differences.urlScheme')).toBe('<p><a>Text us</a> <a>the file</a></p>');
    expect(codes(reports)).toEqual([
      { code: 'url-blocked', node: 'link', attribute: 'href' },
      { code: 'url-blocked', node: 'link', attribute: 'href' },
    ]);
  });

  it('renders an image whose `url` has a scheme that is not allowed without `src`, and reports it', () => {
    const { shown, reports } = setup();

    expect(shown('differences.imageScheme')).toBe('<img alt="A cat" width="800" height="600">');
    expect(codes(reports)).toEqual([{ code: 'url-blocked', node: 'image', attribute: 'src' }]);
  });

  it('renders nothing of a leaf of empty text with a modifier', () => {
    const { shown, reports } = setup();

    expect(shown('differences.emptyModified')).toBe('<p>AB</p>');
    expect(reports).toEqual([]);
  });

  it('renders the children of a heading of a level outside 1 to 6, and reports it', () => {
    const { shown, reports } = setup();

    expect(shown('differences.headingLevel')).toBe('Level 7');
    expect(codes(reports)).toEqual([{ code: 'node-unmapped', node: 'heading', attribute: undefined }]);
  });

  it('renders the children of a block of an unknown type, and reports it', () => {
    const { shown, reports } = setup();

    expect(shown('differences.unknownType')).toBe('A callout');
    expect(codes(reports)).toEqual([{ code: 'node-unmapped', node: 'callout', attribute: undefined }]);
  });

  it('applies a modifier only when it is `true`', () => {
    const { shown, reports } = setup();

    expect(shown('differences.truthyModifier')).toBe('<p>not bold</p>');
    expect(reports).toEqual([]);
  });
});
