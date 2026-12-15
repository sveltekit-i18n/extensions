import { cpSync, mkdtempSync, mkdirSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';

import { diagnostics } from '../program';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const app = mkdtempSync(join(tmpdir(), 'extension-html-'));

afterAll(() => rmSync(app, { recursive: true, force: true }));

describe('the declarations of an app', () => {
  it('name what an instance composed with html carries through the package entry', () => {
    const installed = join(app, 'node_modules/@sveltekit-i18n/extension-html');

    // An install of the shipped package, as an app has it: only what `exports` reaches has a specifier.
    cpSync(join(ROOT, 'dist'), join(installed, 'dist'), { recursive: true });
    cpSync(join(ROOT, 'package.json'), join(installed, 'package.json'));
    symlinkSync(realpathSync(join(ROOT, 'node_modules/@sveltekit-i18n/base')), join(app, 'node_modules/@sveltekit-i18n/base'), 'junction');
    symlinkSync(realpathSync(join(ROOT, 'node_modules/svelte')), join(app, 'node_modules/svelte'), 'junction');
    mkdirSync(join(app, 'src'));
    cpSync(join(ROOT, 'tests/types/declarations/app.ts'), join(app, 'src/app.ts'));

    const program = ts.createProgram({
      rootNames: [join(app, 'src/app.ts')],
      options: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        strict: true,
        declaration: true,
        emitDeclarationOnly: true,
        skipLibCheck: true,
        types: [],
      },
    });
    const emitted: string[] = [];

    program.emit(undefined, (_, text) => emitted.push(text));

    expect(diagnostics(program)).toEqual([]);
    expect(emitted.join('\n')).toContain('import("@sveltekit-i18n/extension-html").Layer');
  }, 60_000);
});
