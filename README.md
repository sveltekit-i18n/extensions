[![Tests](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml/badge.svg)](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml)

# sveltekit-i18n extensions

Official extensions for the [`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) `config.extensions` pipe.

An extension is a plain function `(input) => output`. The `I18n` constructor pipes the freshly configured instance through every extension in `config.extensions`, left to right, and `new I18n(config)` evaluates to the last extension's output:

```ts
import I18n from '@sveltekit-i18n/base';

const i18n = new I18n({
  ...config,
  extensions: [extensionA, extensionB],
}); // = extensionB(extensionA(instance))
```

An extension can augment the instance (attach new capabilities) or replace it entirely with a different consumption surface. The result type is inferred end to end — TypeScript folds the instance type through the `extensions` tuple.

The snippets below import `I18n` from `@sveltekit-i18n/base`. With [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib), import it from `sveltekit-i18n`, which brings the parser, and do not install base beside it: the app would end up with two copies of the core.

## Available Extensions

### [@sveltekit-i18n/extension-stores](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-stores.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-stores)

Replaces the runes-based instance with the Svelte-store surface known from sveltekit-i18n v2 (`$t`, `$locale`, `$loading`, ...), plus pass-through methods and an `instance` escape hatch.

```sh
npm i -D @sveltekit-i18n/base @sveltekit-i18n/extension-stores
```

```ts
import I18n from '@sveltekit-i18n/base';
import stores from '@sveltekit-i18n/extension-stores';

export const { t, locale, loading, loadTranslations } = new I18n({
  ...config,
  extensions: [stores],
});
```

See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores#readme) for the full output reference and v2 migration notes.

### [@sveltekit-i18n/extension-html](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-html.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-html)

Adds a `T` component that renders the markup a translation carries as elements and Svelte components — from an allowlist, with URLs gated by scheme and the payload escaped, no `{@html}`.

```sh
npm i -D @sveltekit-i18n/base @sveltekit-i18n/extension-html
```

```ts
import I18n from '@sveltekit-i18n/base';
import html from '@sveltekit-i18n/extension-html';

export const i18n = new I18n({
  ...config,
  extensions: [html({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="intro" params={{ name }} />
```

See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html#readme) for the component map, the allowlists and the parsers it works with.

### [@sveltekit-i18n/extension-markdown](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-markdown.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-markdown)

Adds a `T` component that renders the Markdown a translation carries — CommonMark's inline syntax: emphasis, code, links, images and line breaks — as elements and Svelte components, with URLs gated by scheme and the payload rendered as text, no `{@html}`.

```sh
npm i -D @sveltekit-i18n/base @sveltekit-i18n/extension-markdown
```

```ts
import I18n from '@sveltekit-i18n/base';
import markdown from '@sveltekit-i18n/extension-markdown';

export const i18n = new I18n({
  ...config,
  extensions: [markdown({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="intro" params={{ name }} />
```

With `extension-html` beside it, `T` renders each message with one of the two, as `match` routes it. See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown#readme) for the syntax, the component map and the parsers it works with.

### [@sveltekit-i18n/extension-slate](https://github.com/sveltekit-i18n/extensions/tree/master/extension-slate)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-slate.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-slate)

Adds a `T` component that renders the Slate rich-text documents a catalogue holds — the trees a headless CMS such as Strapi delivers — as elements and Svelte components: each text leaf goes through the parser, the element types and marks map to the app's own components, and URLs are gated by scheme, no `{@html}`.

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-slate
```

```ts
import I18n from '@sveltekit-i18n/base';
import slate from '@sveltekit-i18n/extension-slate';

export const i18n = new I18n({
  ...config,
  extensions: [slate({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="article" params={{ name }} />
```

With `extension-html` or `extension-markdown` beside it, `T` renders the keys that hold a document with this format and every other one with theirs. It also exports `documentsFactory`, the detector [`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) types those keys by. See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-slate#readme) for the vocabulary, the component map and the limits.

### [@sveltekit-i18n/extension-portable-text](https://github.com/sveltekit-i18n/extensions/tree/master/extension-portable-text)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-portable-text.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-portable-text)

Adds a `T` component that renders the [Portable Text](https://portabletext.org) documents a catalogue holds — the blocks Sanity delivers — as elements and Svelte components: each span goes through the parser, lists are grouped from their items, the styles, marks and custom types map to the app's own components, and URLs are gated by scheme, no `{@html}`.

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-portable-text
```

```ts
import I18n from '@sveltekit-i18n/base';
import portableText from '@sveltekit-i18n/extension-portable-text';

export const i18n = new I18n({
  ...config,
  extensions: [portableText({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="article" params={{ name }} />
```

It composes as `extension-slate` does, and beside it too: each of the two takes the documents of its own shape. It also exports `documentsFactory`, the detector [`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) types those keys by. See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-portable-text#readme) for the vocabulary, the component map and the limits.

### [@sveltekit-i18n/extension-prosemirror](https://github.com/sveltekit-i18n/extensions/tree/master/extension-prosemirror)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-prosemirror.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-prosemirror)

Adds a `T` component that renders the [ProseMirror](https://prosemirror.net) documents a catalogue holds — the JSON Tiptap returns and the rich text Storyblok delivers — as elements and Svelte components: each text node goes through the parser, adjacent text that shares a mark renders inside one element, the node types and marks outside Tiptap's defaults map to the app's own components, and URLs are gated by scheme, no `{@html}`.

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-prosemirror
```

```ts
import I18n from '@sveltekit-i18n/base';
import prosemirror from '@sveltekit-i18n/extension-prosemirror';

export const i18n = new I18n({
  ...config,
  extensions: [prosemirror({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="article" params={{ name }} />
```

It composes as `extension-slate` does, and beside it and `extension-portable-text` too: each takes the documents of its own shape. It also exports `documentsFactory`, the detector [`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) types those keys by. See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-prosemirror#readme) for the vocabulary, the component map and the limits.

### [@sveltekit-i18n/extension-contentful](https://github.com/sveltekit-i18n/extensions/tree/master/extension-contentful)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-contentful.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-contentful)

Adds a `T` component that renders the [Contentful](https://www.contentful.com) Rich Text documents a catalogue holds — the JSON the Content Delivery API returns for a rich text field — as elements and Svelte components: each text node goes through the parser, adjacent text that shares a mark renders inside one element, the references to entries, assets and resources render through the app's own components, which receive the node's `data`, and URLs are gated by scheme, no `{@html}`.

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-contentful
```

```ts
import I18n from '@sveltekit-i18n/base';
import contentful from '@sveltekit-i18n/extension-contentful';

export const i18n = new I18n({
  ...config,
  extensions: [contentful({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="article" params={{ name }} />
```

It composes as `extension-slate` does, and beside it, `extension-portable-text` and `extension-prosemirror` too: each takes the documents of its own shape. It also exports `documentsFactory`, the detector [`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) types those keys by. See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-contentful#readme) for the vocabulary, the component map, how it differs from Contentful's HTML renderer and the limits.

### [@sveltekit-i18n/extension-typed-access](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access)

[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-typed-access.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-typed-access)

Adds typed member access, `t.cart.summary.itemCount({ count: 3 })`, beside `t('cart.summary.itemCount', { count: 3 })`: the tree is typed from the app's schema and every call goes through the instance's own `t`.

```sh
npm i -D @sveltekit-i18n/base @sveltekit-i18n/extension-typed-access
```

```ts
import I18n from '@sveltekit-i18n/base';
import typedAccess from '@sveltekit-i18n/extension-typed-access';

export const i18n = new I18n({
  ...config,
  extensions: [typedAccess],
});
```

[`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) generates the schema, and from typegen 3.1 also registers its keys nested by segment, which the tree is read off instead of grouping the keys on every compile (see [Cost](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access#cost)).

It composes with `extension-stores` placed after it (`extensions: [typedAccess, stores]`). See the [package README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access#readme) for the reserved names, the pipe order and the output reference.

## Combining Extensions

`extension-stores` goes last, since its output is no instance and the others need one: `extensions: [typedAccess, html(…), stores]` hands out `$t` with the tree, `$t.home.title()`, and the `T` component at `instance.T`. `extension-markdown` goes beside `extension-html` there, `[typedAccess, html(…), markdown({ …, match: [/^docs\./] }), stores]`: `T` then asks the format applied last first whether it takes a message — by its key, exactly or by a `RegExp`, or by a predicate of the key and the message — and the format applied first renders every message no other one takes. `extension-slate`, `extension-portable-text`, `extension-prosemirror` and `extension-contentful` go anywhere among them, `[typedAccess, html(…), slate(…), portableText(…), prosemirror(…), contentful(…), stores]`: without `match` each takes the keys whose value is a document of its own shape, and no other.

## Creating Custom Extensions

You don't need this repository to write an extension — any function works:

```ts
import I18n, { type Extension } from '@sveltekit-i18n/base';

interface WithGreeting extends Extension.Operator {
  readonly output: this['input'] & { greet: () => string };
}

const withGreeting: Extension.Generic<WithGreeting> = (i18n: I18n) => Object.assign(i18n, {
  greet: () => `Hello from ${i18n.locale}!`,
});

// Typed as the instance & { greet: () => string } — schema and locales intact:
const i18n = new I18n({ ...config, extensions: [withGreeting] });
i18n.greet();
```

`Object.assign` augments the instance in place, so its members — `t`, `l`, `locale`, `loading` and the rest, getters on the class — keep working. A spread (`{ ...i18n, greet }`) copies none of them: they live on the prototype, not on the instance.

`Extension.Operator` types the output by the surface the extension receives, so the `schema` and the locale union the config narrowed survive the pipe. An extension typed by a fixed return type contributes that type and erases the instance's type parameters; a generic signature (`<T>(i18n: T) => …`) erases the whole surface, since the pipe reads it with `T` at its constraint.

Guidelines:

- Extensions run at construction time, once, after the synchronous prefix of the config load — they receive a configured instance (with synchronous `translations` and `initLocale`, the initial locale is already active).
- If your extension replaces the instance, expose the original one under an `instance` key so consumers keep an escape hatch to the full API.
- Memoize per instance (e.g. via a `WeakMap`) if your extension may be applied to the same instance more than once.

See the [`@sveltekit-i18n/base` docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) for the full `extensions` reference.

## Documentation

- 🌐 [sveltekit-i18n.github.io](https://sveltekit-i18n.github.io) – The documentation site, with a live playground
- 📖 [@sveltekit-i18n/base docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) – The core, and the `extensions` reference
- 📚 [Documentation Index](https://github.com/sveltekit-i18n/lib/tree/master/docs/INDEX.md) – Guides, tutorials and best practices
- 💡 [Examples](https://github.com/sveltekit-i18n/lib/tree/master/examples#extensions) – SvelteKit apps on the extensions

## Issues

This repository is a part of the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem. Please report issues [here](https://github.com/sveltekit-i18n/lib/issues).

## Sponsor

You can support the maintenance of these packages through
[GitHub Sponsors](https://github.com/sponsors/sveltekit-i18n).
