import type { Extension, I18n } from '@sveltekit-i18n/base';

import type { Entry, WithT } from '../../src/shared/types';

/** The map of a format another package adds. */
export type OtherComponents = { other?: Entry | undefined };

interface WithOther extends Extension.Operator {
  readonly output: this['input'] extends I18n<any, any, any, any> ? WithT<this['input'], OtherComponents> : this['input'];
}

/** A format another package adds, typed as each package types its own. Never run. */
export const other = ((i18n: unknown) => i18n) as ((i18n: unknown) => unknown) & Extension.Generic<WithOther>;
