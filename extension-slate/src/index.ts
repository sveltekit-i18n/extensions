import type { Extension, I18n } from '@sveltekit-i18n/base';

import { slate as structure } from './slate.js';
import { documentsFactoryOf } from './structured/documents.js';
import { structured } from './structured/extension.js';
import type { DocumentsOptions, Options, WithSlate, WithT } from './types.js';

export type { Components, DocumentsOptions, Elements, Entry, Mapping, Marks, Match, Node, Options, Part, Props, Report, WithSlate, WithT } from './types.js';

type AnyI18n = I18n<any, any, any, any>;

/**
 * The build-time half of the extension: tells a schema generator which values
 * of a catalogue are documents, by the shape the extension renders by, and
 * among the keys of `options.keys` alone when it is given.
 */
export const documentsFactory: Extension.DocumentsFactory<DocumentsOptions> = documentsFactoryOf(structure);

/**
 * Renders the Slate document a key holds as elements and components:
 * `<i18n.T key="article" params={{ name }} />`. The extension adds `T` to the
 * instance it receives and returns that instance, so it goes before any
 * extension whose output is no instance, such as `extension-stores`. On a
 * `T` `extension-html` or `extension-markdown` added, it adds itself as a
 * format of that `T`, which renders the keys that hold a document, or those
 * `match` takes.
 */
const slate = structured(structure, (options: Options) => options) as (options: Options) => (<I extends AnyI18n>(i18n: I) => WithT<I>) & Extension.Generic<WithSlate>;

export default slate;
