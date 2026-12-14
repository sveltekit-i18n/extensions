// Copies the shared sources a package lists into its `src/`: run from a
// package directory, as its `prepare`, `prebuild`, `predev`, `pretypecheck`
// and `prelint` scripts do. The repository root keeps each of them once,
// `svelte-package` ships them from `src/` as the package's own modules, and the
// copies are gitignored. Node runs this file as it is, so it is plain
// JavaScript and imports nothing but Node's own modules: the repository root
// has no install.
//
// A package lists the directories of the root it takes in its `package.json`:
//
//   "sveltekit-i18n": { "sources": ["shared", "structured"] }
//
// Each one replaces `src/<name>` whole, so a module the root no longer holds
// leaves the package too.
import { cpSync, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = resolve('package.json');

if (!existsSync(pkg)) throw new Error(`${pkg} does not exist: run this from a package directory.`);

/** @type {unknown} */
let manifest;
try {
  manifest = JSON.parse(readFileSync(pkg, 'utf8'));
} catch (error) {
  throw new Error(`${pkg} is not valid JSON.`, { cause: error });
}
const sources = manifest?.['sveltekit-i18n']?.sources;

if (!Array.isArray(sources) || sources.length === 0) throw new Error(`${pkg} lists no "sveltekit-i18n"."sources".`);

for (const name of sources) {
  // A name is one directory of the root: anything else could reach past `src/`.
  if (typeof name !== 'string' || !/^[\w-]+$/.test(name)) throw new Error(`${pkg} lists ${JSON.stringify(name)}, which names no directory of the repository root.`);
  const from = join(ROOT, name);
  if (!existsSync(from) || !statSync(from).isDirectory()) throw new Error(`${pkg} lists ${name}, which the repository root does not hold.`);
  const to = resolve('src', name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}
