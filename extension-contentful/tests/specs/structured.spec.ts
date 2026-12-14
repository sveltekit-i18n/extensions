import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// `extension-slate`, `extension-portable-text`, `extension-prosemirror` and `extension-contentful`
// render through the same modules: each package ships its own copy, and the copies stay one source.
const here = join(import.meta.dirname, '../../src/structured');
const slate = join(import.meta.dirname, '../../../extension-slate/src/structured');

// A checkout on Windows may turn line endings into CRLF.
const read = (file: string) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

describe('src/structured', () => {
  it('holds the modules extension-slate holds', () => {
    expect(readdirSync(here).sort()).toEqual(readdirSync(slate).sort());
  });

  it.each(readdirSync(here))('%s is extension-slate\'s, byte for byte', (file) => {
    expect(read(join(here, file))).toBe(read(join(slate, file)));
  });
});
