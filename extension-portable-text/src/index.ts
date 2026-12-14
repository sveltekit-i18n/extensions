import type { Extension, I18n } from '@sveltekit-i18n/base';

import { portableText as structure } from './portable-text.js';
import { documentsFactoryOf } from './structured/documents.js';
import { structured } from './structured/extension.js';
import type { DocumentsOptions, Options, WithPortableText, WithT } from './types.js';

export type { Components, DocumentsOptions, Entry, Mapping, Marks, Match, Node, Options, Part, Props, Report, Types, WithPortableText, WithT } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * The build-time half of the extension: tells a schema generator which values
 * of a catalogue are documents, by the shape the extension renders by, and
 * among the keys of `options.keys` alone when it is given.
 */
export const documentsFactory: Extension.DocumentsFactory<DocumentsOptions> = documentsFactoryOf(structure);

/**
 * Renders the Portable Text document a key holds as elements and components:
 * `<i18n.T key="article" params={{ name }} />`. The extension adds `T` to the
 * instance it receives and returns that instance, so it goes before any
 * extension whose output is no instance, such as `extension-stores`. On a
 * `T` another format added, it adds itself as a format of that `T`, which
 * renders the keys that hold a document, or those `match` takes.
 */
const portableText = structured(structure, ({ onReport, components, types, marks, match }: Options) => ({ onReport, components, elements: types, marks, match })) as (options: Options) => (<I extends AnyI18n>(i18n: I) => WithT<I>) & Extension.Generic<WithPortableText>;

export default portableText;
