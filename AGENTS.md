# AGENTS.md

Behavioral guidelines for LLM coding assistants working on the
**sveltekit-i18n extensions** monorepo. Applies to anything that drives
commits, PRs, or file edits on this repo.

**Precedence:** These repo rules override individual LLM memory or personal
preference. If your own memory conflicts with this file, follow this file.

This repo follows the same working rules as
[`base`'s AGENTS.md](https://github.com/sveltekit-i18n/base/blob/master/AGENTS.md)
(sections 1-14: think before coding, simplicity first, surgical changes,
verify and review cycle with release planning, commit on approval, fixup
hygiene, branch & push discipline, PRs, docs track code, coding conventions,
security posture, English-only artifacts, test rules, terse output, no
emojis). What follows is only what differs here.

Those rules are not in this file, and nothing loads them for you: before any
change, read base's AGENTS.md in full — `../base/AGENTS.md` when `base` is
checked out beside this repository on an up-to-date `master`, otherwise
[the raw file](https://raw.githubusercontent.com/sveltekit-i18n/base/master/AGENTS.md)
— and follow it as fully as the rules below.

---

## The repository

Official extensions for the `config.extensions` pipe of
[`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) v3+. Part of
the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem
(`base` / `lib` / `parsers` / `extensions`).

- **Monorepo without workspaces** — like `parsers`: no root `package.json`;
  each `extension-*/` directory is its own npm package with its own
  `package.json`, lockfile, configs, tests, README, and LICENSE. A package
  that lists shared sources (below) installs and builds only inside this
  repository, since its `prepare` runs `../scripts/sync.mjs`; the tarball it
  publishes carries the copies and installs anywhere. There is no
  CHANGELOG file: release notes are the GitHub Releases `publish.yml` creates
  per package tag (`extension-stores@<version>`).
- The root holds only `README.md` (extension pipe overview + package index),
  this file, `CLAUDE.md`, `.gitignore`, `.github/`, `bench/`,
  `shared/`, `structured/` and `scripts/`.
- **`shared/` and `structured/` are shared source**, kept once here and
  shipped inside each package that lists them in its `package.json`
  (`"sveltekit-i18n": { "sources": ["shared", "structured"] }`).
  `scripts/sync.mjs` copies each directory a package lists into its `src/`,
  replacing what is there; the package's `prepare` (so `npm ci` and
  `npm install`), `prebuild`, `predev`, `pretypecheck` and `prelint` scripts run it, as
  `npm run sync`, and `pretest` runs it through the build. Like `bench/`, it
  is plain JavaScript that imports nothing but Node's own modules, and
  nothing type-checks or lints it. The copies are gitignored. `svelte-package`
  ships them in `dist/` as the package's own modules, and the package's
  ESLint, `tsc` and `svelte-check` read them in `src/`, where a module of the
  root resolves `svelte` and the core from the package's install and
  `structured/` imports `shared/` as its sibling. Edit the root, never a
  copy, which the next sync replaces: `npm run lint` fixes the copy only, so
  carry a fix it makes over to the root. `npm run dev` syncs once, as it starts, and does not
  watch the root: after a change there, run `npm run sync` in the package,
  and the watch rebuilds from the new copy. A `family.spec.ts` reads the
  packages beside its own from their source, as their last sync left it.
- **`bench/` is the shared benchmark** (base's §4, step 3), run from a
  package directory as `npm run bench`, or `npm run bench -- --compare <dir>`
  against the same package checked out and installed at `<dir>`. `run.mjs`
  and `measure.mjs` are plain JavaScript that import nothing but Node's own
  modules, but for `compare.ts`, which reads a row against the base: a copy of
  base's, byte for byte, changed there and tested there. Node runs them as
  they are, from 22.18 on, which strips the types, and nothing here
  type-checks or lints them — match the conventions by hand; `bench.d.ts` types what a package's
  modules receive. `run.mjs` builds each tree with its own toolchain and
  starts `measure.mjs` once per project and sample: counts and sizes once per
  side, times and heap in alternating processes. A package measures through
  `bench/counts.ts`, `times.ts` and `heap.ts`, each a default export of the
  `Measure` type, bundled per tree with the rolldown of vite's install and the
  `svelte` compiler — for the browser, or for the server when it is named
  `<project>.server.ts`. The package's own name resolves to the tree's
  `dist/`, its dependencies to the tree's install, and the core, `svelte` and
  the tools to the install of the package it runs from, so both sides run
  beside one copy of each and a difference between them is the tree's. Each
  package's size rows are a minified browser bundle of everything it exports,
  its dependencies included and its peers left out. `extension-typed-access`
  counts the checker's instantiations of a call through the tree, by key
  shape (flat keys, namespaces of 10 keys, one namespace) and size, on keys
  the extension groups and on the levels typegen registers, and times the
  proxy per segment; `extension-stores` counts the emissions a subscriber
  gets per update and times subscribing and an update reaching subscribers;
  `extension-html` and `extension-markdown` time a server render per kind of
  message, markdown's crafted ones at two sizes, so a step that grows faster
  than the message shows as a ratio, and one through a `T` of two formats
  that routes the message to the package's own by its key and by a
  predicate; `extension-slate`, `extension-portable-text`,
  `extension-prosemirror` and `extension-contentful` time a server render
  per kind of document, one
  through a `T` of two formats that takes the document by its shape and by
  its key, and the first render of a document at two sizes, each of a tree
  no render has read. Each package's
  heap rows run under `--expose-gc --max-opt=0` and are bounded — per call,
  per subscription, per render and per instance wrapped and dropped, after
  enough of them that a `WeakMap`'s table has grown to the size it is read
  at. Each reads the median of three rounds from a collected heap (`hold`), so
  a pointer kept per operation shows in every round while a one-off lands in
  one and drops out, and a row that reaches its bound fails the project after
  the rows are written. `bench-extension-<package>.yml`
  runs it on every pull request that changes the package's source, manifest,
  lockfile, `tsconfig.json` or `bench/`, or the shared `bench/`, and, for a
  package that lists shared sources, a directory of the root it lists or
  `scripts/`, through the
  reusable `bench.yml`, and posts the table as a comment per package with
  `GITHUB_TOKEN`. A project of the branch that fails fails the job; so does
  the comparison — a count that grew, a time slower by more than 10% with its
  whole 99.9% interval above zero, a row gone missing, a project of the
  base that failed, though a base over a heap bound is only reported — unless
  the pull request carries that package's `bench-accepted:<package>` label
  (`bench-label.yml` re-runs the job when the label changes). A size that
  grew, any other time slower by 5% or more with its whole 99% interval above zero, and
  heap held whose interval starts 2 B or more above zero are flagged for
  review; a row whose interval holds zero, or a time whose median moved by less
  than 3%, reads `within noise`. `publish.yml` writes the package's `BENCH.md` into the
  release commit.

## Tech stack (per package — same as `base`)

TypeScript ESM (`"type": "module"`, `strict`), npm with `package-lock.json`,
`svelte-package` build to `dist/`, Vitest + `vite-plugin-svelte`, ESLint 10
flat config, Node 22+, `svelte >=5` peer.

`tests.yml` runs each package through the family's matrix, base's reusable
`matrix.yml`: the suite on Linux on Node 22, 24 and 26 (no Bun or Deno leg), a
smoke test on macOS and on Windows on Node 24, the build and the package's
`tests/specs/index.spec.ts` (on a push to `master`, from `platforms.yml`, so
a macOS job GitHub finds no runner for leaves the `Tests` badge alone, and on
a release, never on a pull request, the macOS jobs one at a time per
repository), and on TypeScript 5.9 and 7 beside the lockfile's 6, on Linux. On 5.9
the whole suite runs; 7 ships no compiler API, which `svelte-package`'s
declarations, ESLint, svelte-check and the in-process programs use, so its
leg builds on the lockfile's TypeScript first and runs only what calls the
`tsc` binary, on Linux. Every package's
`npm test` and that leg compile its shipped declarations as a consumer's
program does (`npm run typecheck:shipped`: `tests/types/shipped/`, importing
the package by its name through `exports`, at `skipLibCheck: false`), a
program of its own outside `typecheck` and ESLint.

`extension-stores` imports `#subscribe`, which its own `imports` map resolves
by the `browser` condition. The map nests its `default` target
(`"default": { "default": … }`): `svelte-package` 3 and later rewrite a `#`
import whose `default` is a plain path to that path in `dist/`, here the server
file. Its other specs alias `#subscribe` to the source, so
`tests/specs/dist.spec.ts` runs the shipped `dist/` alone, in a vitest project
of its own that resolves as a browser build does.

## The `@sveltekit-i18n/base` dependency

`base` is a **peer dependency** — the consumer brings the instance an extension
wraps, so a package must never bundle its own copy. `devDependencies` carry
the current core to build and test against. The peer range is
`^3.1.0-next.0`: `extension-stores` and `extension-typed-access` pass through
`hydrate()` and `loadNamespace()`, which base 3.1 adds, so they take the
core's `3.1.0-next` line and every stable 3.x from 3.1.0, and no 3.0 core. The range stays once
3.1.0 is stable: narrowing it would fail an app still on one of those
prereleases. They also pass through `preload()`, which base 3.3 adds, and
`fallbackLocales()`, which base 3.5 adds, without raising the range:
`sveltekit-i18n` pins its core exactly, so npm refuses (`ERESOLVE`) to add a package whose peer range that core falls outside, and a
fresh install of both puts a second core beside the pinned one. On an earlier core
each member is `undefined` on `extension-stores`' output, whose `Output` types
it so, and absent from `extension-typed-access`' output and its types, which
read the core's own members — so a declaration never names a member the
consumer's core lacks.
`extension-html` and `extension-markdown` read the core's `Matcher` type,
which base 3.5 adds, and take `^3.5.0`. `extension-slate`,
`extension-portable-text`, `extension-prosemirror` and `extension-contentful`
read a missing document through
`fallbackLocales(locale)` and type their detector by
`Extension.DocumentsFactory`, both of base 3.5, the first core they run on.
`npm install` inside a package is the whole setup.

`extension-typed-access` also tests its composition with `extension-stores`
(`[typedAccess, stores]`), against the published stores its lockfile holds.
Before a release of `extension-stores`, run typed-access's suite against the
stores on `master`: `npm ci && npm run build && npm pack` in `extension-stores`,
then `npm i --no-save ../extension-stores/<tarball>` and `npm test` in
`extension-typed-access`.

`extension-typed-access` reads the levels `@sveltekit-i18n/typegen` registers
(`SvelteKitI18n.Register['tree']`: the literal `keys` and the `patterns` they
were built from, apart, and `next`, the root of
`SvelteKitI18n.Typegen.K<hash>.Level*` interfaces of `{ key?, open?, next? }`
nodes), and groups the keys itself whenever they are absent or either set
differs from the instance's schema's. The key sets compare by assignability
both ways, and the literals are read off the schema member by member only
where the tree has patterns, since `keyof` drops a literal a pattern matches:
an identity check of a large key set beside a pattern is quadratic, and no
counter of `cost.spec.ts` sees that, so measure the check time of a change to
the guard. Its `tests/types/tree/schema.d.ts` is typegen's output, pasted: when typegen's format changes, regenerate it with typegen's
`emit`, and before a release of either package, compile that program against
an artifact typegen's `master` emits.

A release is planned with the rest of the family, in the order its
dependency graph gives (base's §4, *Releases*): after `base` and the parsers,
which `extension-html` and `extension-markdown` test against;
`extension-typed-access` after `extension-html` and `extension-stores`; all
before `sveltekit-i18n`. Before a package's publish, every family package it
names that the plan released moves to its new version — the range's floor
and the lockfile — even when the package needs nothing that version brings.
Each package's `README.md` is its npm
page, so it describes the version being published, leaves out nothing it or
the family brings, and each of its links resolves.

`publish.yml` releases one package per run, by trusted publishing, which npm
configures only for a package that exists: a new package's first version is
published by hand (`npm publish --tag next` from its directory), its trusted
publisher is then set to `publish.yml`, and every later release runs the
workflow. It tests first, through the `package` input of `tests.yml`, the
package it releases and every package whose suite imports that package's
source — the `family.spec.ts` of `extension-slate`, `-portable-text`,
`-prosemirror` and `-contentful` imports `extension-html`, `-markdown` and
each of those four listed before its own — and no other, since each package adds a
macOS job to the repository's queue, the organization's few macOS runners
being shared by the family.

## Extension contract you must respect

- An extension is `(input) => output`, run **once, at construction time**, by
  the `I18n` constructor's left-to-right pipe. It receives a configured
  instance (after the synchronous prefix of the config load).
- An extension that replaces the instance must expose the original under an
  `instance` key as an escape hatch. One that augments it (`extension-html`,
  `extension-markdown`, `extension-slate`, `extension-portable-text`,
  `extension-prosemirror`, `extension-contentful`)
  goes before one whose output is no instance (`extension-stores`), since that
  copies a fixed surface; after one whose output still is one
  (`extension-typed-access`), it augments that output.
- A surface whose types follow the core's members forwards them the same
  way at runtime: `extension-typed-access` types every member of the core, so
  it forwards every member the instance has, own or inherited, never a list,
  and a member a core adds reaches it without a release.
- `extension-html`, `extension-markdown`, `extension-slate`,
  `extension-portable-text`, `extension-prosemirror` and
  `extension-contentful` are formats of one `T`. A `T`
  lists its formats under `Symbol.for('sveltekit-i18n.extension.T@1')`, a
  frozen list of `{ name, takes, render, options }` holding no instance, so
  any copy of any of them composes with it: a format replaces one of its
  own name where it stands, or is added last, and a `T` without that list
  throws. The version is a contract between the copies and changes whenever
  an entry does. With one format `T` is that format's render and `match` is
  never evaluated; with more, a dispatcher derives the format per render,
  asking from the last applied to the first, and the first renders a message
  none takes. A format without `match` takes every message, so it throws
  anywhere but first; `extension-slate`, `extension-portable-text`,
  `extension-prosemirror` and `extension-contentful` without
  `match` take the keys whose value is a document of their own shape, so
  they stand anywhere. What they render with lives once, in the root's
  `shared/`, which each of the six ships as its `src/shared/`. `<T>`'s props
  take the keys of the
  instance's schema and, for the registered schema, the keys of
  `SvelteKitI18n.Register['documents']`, which the core does not read; a
  type test of that registration is a program of its own
  (`tests/types/documents/`), outside `typecheck` and ESLint, and so is
  the probe `cost.spec.ts` counts a document key's cost in, once per
  registration (`cost.small.d.ts`, `cost.large.d.ts`).
- `extension-slate` renders a document, never a string: a list of elements
  it reads off `rawTranslations` and renders whole from one locale, each text
  leaf through `l()` under its dot-notated key, which only
  `preprocess: 'full'` leaves, and no structural field through the parser.
  One function (`leavesOf`) tells a document by its shape for the render, for
  the default `match` and for `documentsFactory`, the detector the main entry
  exports for `@sveltekit-i18n/typegen`, so what is typed as a document is
  what renders as one. Its nesting check is a rule of its own, no parser, and
  the package has no runtime dependency. Its `tests/specs/family.spec.ts`
  composes it with `extension-html` and `extension-markdown` from their
  source, so the suite needs their installs beside its own (`npm ci` in both,
  as its job of `tests.yml` runs).
- What of that reads no field of Slate lives in the root's `structured/`: the
  render, the nesting check, the search through the locales, the detector and
  the composition with `T`, driven by a `Structure` a format states — its
  name, `leavesOf`, `read`, which turns a document into elements, text leaves
  and the marks of each, its default mappings and component map, and whether
  adjacent leaves that share a mark render inside one element of it
  (`merges`). Which marks are one is the core's to decide, never a format's:
  `read` gives a mark per leaf that names it, the same object only where a
  format knows the mark for one by its own fields, and `arrange`, once per tree
  and options, makes one object of those the mark mappings render alike —
  under the same name of the same layers, with props of the same names and
  values, a string, a number or a boolean by its value and anything else
  only as the very same object. It reads the props a render reads and walks
  no field of a document, so a field no mapping reads decides nothing, a prop
  a native element then drops still tells two marks apart, and the work is
  bounded by the marks. A detector has no mappings, so it counts for
  the depth the marks a leaf names, which are never fewer than those it
  renders. `arrange` then puts outermost the mark the most leaves go on
  sharing, of the leaves that have text: one of empty text renders nothing,
  ends no run and counts in none. A mark that renders nothing, by its mapping
  or by the component map, is no element: `build` keeps it out of the open
  marks, so it ends no run of another, and, where a structure's marks merge,
  makes it once for the leaves next to each other that hold it.
  `extension-slate`, `extension-portable-text`, `extension-prosemirror` and
  `extension-contentful` each ship it as their `src/structured/`, beside
  `src/shared/`, which it imports. It also holds the shape of
  each structured format (`shapes.ts`), so a format leaves another's
  documents alone — Slate takes no value Portable Text's shape accepts, a
  ProseMirror and a Contentful document are objects where the other two are
  lists, and Contentful takes no value of ProseMirror's shape —
  and a locale that holds, under a key, a document another structured format
  renders ends the search through the fallback locales, as a string does
  (`isStructured`). A value of any of these shapes beyond its bounds is no
  format's document and ends nothing.
- `extension-portable-text` renders a Portable Text document by that core: a
  list of objects with a string `_type`, at least one of them a `block`,
  the only member read for `children`: what another member holds is its own.
  Its `read` groups consecutive list items into lists, one nesting step per item
  whatever `level` states, names a span's marks once each, the spans of a block
  sharing one object per name, which the core then keys once, and looks a
  block's `markDefs` up in a `Map`; the core then merges the marks of
  adjacent spans that render alike, two annotations of one `href` under
  different `_key`s included, the longest run outermost, a tie in the order
  of the toolkit's `sortMarks`. Its `leavesOf` (the core's `portableLeaves`) counts
  the lists, the items and the names a span states for its marks, each once,
  against the 32 levels, so the depth
  of a render follows the size of the document, never a number it states. A
  style, a list kind, a mark or a `_type` outside the default vocabulary is
  the app's own: it resolves through the app's mappings and component layers
  alone, never the defaults, and is reported `node-unmapped` otherwise, its
  content rendered without it — but a list kind's, which renders as `bullet`
  does, through `bullet`'s mapping too, so its items keep a list. Its
  `tests/specs/family.spec.ts` composes it with `extension-html`,
  `extension-markdown` and `extension-slate` from their source, so the suite
  needs their installs beside its own (`npm ci` in all three, as its job of
  `tests.yml` runs).
- `extension-prosemirror` renders a ProseMirror document, as Tiptap and
  Storyblok store it, by that core: an object whose `type` is `doc`, its
  nodes nested by their own `content` down to text nodes of a string `text`.
  Its `read` turns each `content` into elements, wraps the rows of a table
  in a body no document states, so the server markup is what a browser
  parses and hydrates, and gives a text node each mark it names: it compares
  no `attrs`, and the core merges the marks that render alike, so the
  `attrs` no mapping reads (Storyblok's `uuid` and `custom` on a link)
  decide nothing. Its `leavesOf` (the core's `proseMirrorLeaves`) counts
  each node, a table's body and each mark a text node names against the 32
  levels, one it names twice counted twice, and reads no `attrs` either.
  The defaults read Tiptap's StarterKit, Link, Image, Subscript, Superscript
  and Table, and the `snake_case` types Storyblok stores; a node type or a
  mark outside them is the app's own, with its `attrs` but `children` as
  props, and resolves as in `extension-portable-text`. The
  marks of a node other than a text node are not rendered. Its
  `tests/specs/family.spec.ts` composes it with `extension-html`,
  `extension-markdown`, `extension-slate` and `extension-portable-text` from
  their source, so the suite needs their installs beside its own (`npm ci` in
  all four, as its job of `tests.yml` runs).
- `extension-contentful` renders a Contentful Rich Text document by that
  core: an object whose `nodeType` is `document`, its nodes nested by their
  own `content` down to text nodes of a string `value`. Its `read` turns
  each `content` into elements, wraps the rows of a table in a body as
  `extension-prosemirror` does, and gives a text node a mark per `type` it
  names, the first of each: which marks of two text nodes are one is the
  core's to say. Its `leavesOf` (the core's `contentfulLeaves`) counts each
  node, a table's body and each distinct mark of a text node against the 32
  levels. The
  defaults read the blocks, the `hyperlink` and the marks of
  `@contentful/rich-text-types`; the references to an entry, an asset or a
  resource have none, so each renders through the app's entry alone, which
  receives the node's `data`, and any other node type or mark is the app's
  own too, a node with its `data` as its one prop, and resolves as in
  `extension-portable-text`. Its `tests/specs/family.spec.ts` composes it
  with `extension-html`, `extension-markdown`, `extension-slate`,
  `extension-portable-text` and `extension-prosemirror` from their source,
  so the suite needs their installs beside its own (`npm ci` in all five, as
  its job of `tests.yml` runs).
- Memoize per instance (`WeakMap`) so double application is harmless.
- Extension packages must not break when applied directly
  (`extension(new I18n(config))`) — tests call them that way.

## Comments

If you need a paragraph-long comment to justify why the workaround is OK,
the code is wrong — fix the code.
