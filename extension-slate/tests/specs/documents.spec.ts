import { describe, expect, it } from 'vitest';

import { compile, diagnostics } from '../program';

describe('`<T>` with registered documents', () => {
  it('takes a document by its key, beside the keys of the schema', () => {
    expect(diagnostics(compile('tests/types/documents/props.ts').program)).toEqual([]);
  }, 60_000);
});
