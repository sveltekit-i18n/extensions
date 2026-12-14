import { I18n } from '@sveltekit-i18n/base';
import type { Parser } from '@sveltekit-i18n/base';
import type { ComponentProps } from 'svelte';

import markdown from '../../../dist/index.js';

// The shipped declarations on the earliest core the peer range takes, which
// declares no schema registry. A program of its own, which
// `tests/specs/core.spec.ts` compiles with `@sveltekit-i18n/base` resolved to
// that core. Never run.

type Schema = { plain: void; greeting: { name: string } };

const parser: Parser.T<[payload?: Record<string, unknown>]> = { parse: (text) => String(text) };

export const typed = new I18n({ initLocale: 'en', parser, schema: {} as Schema, extensions: [markdown({ onReport: null })] });

export const accepted: ComponentProps<typeof typed.T>[] = [
  { key: 'plain' },
  { key: 'greeting', params: { name: 'Ann' }, locale: 'en' },
];

export const rejected: ComponentProps<typeof typed.T>[] = [
  // @ts-expect-error -- a key the schema lacks
  { key: 'nope' },
  // @ts-expect-error -- a payload left out
  { key: 'greeting' },
];

export const loose = new I18n({ initLocale: 'en', parser, extensions: [markdown({ onReport: null })] });

export const any: ComponentProps<typeof loose.T>[] = [
  { key: 'anything', params: { name: 'Ann' } },
];
