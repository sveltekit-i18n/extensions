import { I18n } from '@sveltekit-i18n/base';
import type { Extension } from '@sveltekit-i18n/base';
import html from '@sveltekit-i18n/extension-html';

const parser = { parse: (value: string) => value };

export type Inner<I> = { inner: I };

/** An extension after `html` whose output is no instance, as `extension-stores`' is. */
interface Wrap extends Extension.Operator {
  readonly output: Inner<this['input']>;
}

const wrap: Extension.Generic<Wrap> = ((input: unknown) => ({ inner: input })) as never;

export const wrapped = new I18n({ parser, translations: { en: { a: '<b>x</b>' } }, extensions: [html({ onReport: null }), wrap] });

type Schema = { a: never; b: { name: string } };

export const typed = new I18n({ parser, schema: {} as Schema, translations: { en: { a: '<b>x</b>', b: '<i>{name}</i>' } }, extensions: [html({ onReport: null }), wrap] });
