import type { Extension } from '@sveltekit-i18n/base';

import type { DocumentsOptions, Structure } from './types.js';

/**
 * The build-time half of a format: tells a schema generator which values of a
 * catalogue are documents, by the shape the extension renders by, and among
 * the keys of `options.keys` alone when it is given.
 */
export const documentsFactoryOf = (structure: Structure): Extension.DocumentsFactory<DocumentsOptions> => (options) => {
  const keys = Array.isArray(options?.keys) ? new Set<unknown>(options.keys) : undefined;

  return (value, context) => (keys === undefined || keys.has(context?.key) ? structure.leavesOf(value) : null);
};
