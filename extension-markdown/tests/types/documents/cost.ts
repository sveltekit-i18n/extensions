import { I18n } from '@sveltekit-i18n/base';
import type { Parser } from '@sveltekit-i18n/base';
import type { ComponentProps } from 'svelte';

import markdown from '../../../src';

// The probe `tests/specs/cost.spec.ts` counts the checker's work in once
// documents are registered, call by call: a program with `./cost.small.d.ts`
// and one with `./cost.large.d.ts`, whose keys include the small one's.
// Never run.

const parser: Parser.T<[payload?: Record<string, unknown>]> = { parse: (text) => String(text) };

const registered = new I18n({ parser, extensions: [markdown({ onReport: null })] });

declare function render(props: ComponentProps<typeof registered.T>): void;

type Keys = SvelteKitI18n.Register['schema'] & SvelteKitI18n.Register['documents'];

/** Props as a union of intersections, which TypeScript tries member by member. */
type Control = { [K in keyof Keys & string]: { key: K } & { params: Keys[K] } }[keyof Keys & string];

declare function control(props: Control): void;

// What the registration costs once, before the calls measured.
render({ key: 'ns.r90', params: { name: 'x' } });
render({ key: 'ns.v90' });
render({ key: 'doc.r90', params: { name: 'x' } });
render({ key: 'doc.v90' });
control({ key: 'doc.r90', params: { name: 'x' } });

// The last keys of each kind: a search member by member reaches them last.
render({ key: 'ns.r99', params: { name: 'x' } });
render({ key: 'ns.v99' });
render({ key: 'doc.r99', params: { name: 'x' } });
render({ key: 'doc.v99' });
control({ key: 'doc.r99', params: { name: 'x' } });
