import { createRequire } from 'node:module';
import { dirname } from 'node:path';

import { describe, expect, it } from 'vitest';

import { compile, diagnostics } from '../program';

const require = createRequire(import.meta.url);
const manifest = require.resolve('@sveltekit-i18n/base-3.0/package.json');

describe('the shipped declarations on a 3.0 core', () => {
  it('compile where the core declares no schema registry', () => {
    const { program } = compile('tests/types/core-3.0/props.ts', {
      skipLibCheck: false,
      paths: { '@sveltekit-i18n/base': [dirname(manifest)] },
    });
    const cores = program.getSourceFiles().map(({ fileName }) => /\/node_modules\/(@sveltekit-i18n\/base[^/]*)\//.exec(fileName)?.[1]).filter(Boolean);

    expect((require(manifest) as { version: string }).version).toBe('3.0.0');
    expect([...new Set(cores)]).toEqual(['@sveltekit-i18n/base-3.0']);
    expect(diagnostics(program)).toEqual([]);
  }, 60_000);
});
