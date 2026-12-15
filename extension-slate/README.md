[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-slate.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-slate) [![Tests](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml/badge.svg)](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml)

# @sveltekit-i18n/extension-slate

Renders the [Slate](https://docs.slatejs.org) rich-text documents a catalogue holds — the trees a headless CMS such as [Strapi](https://docs.strapi.io/cms/features/content-type-builder#rich-text-blocks) delivers for a rich-text field — as elements and Svelte components, for [`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) v3. No `{@html}`: every element is created by Svelte, from a map the app controls, and each piece of text goes through the instance's parser.

## Install

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-slate
```

With [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib), install the extension alone — the core comes with it — and import `I18n` from `sveltekit-i18n` where a snippet here imports it from `@sveltekit-i18n/base`, so the instance gets its parser:

```sh
npm i @sveltekit-i18n/extension-slate
```

The extension needs base 3.5 or newer, which [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib) carries from 3.6.0. It has no runtime dependency of its own.

## Usage

Add the extension to `config.extensions`. It adds one member to the instance, the `T` component:

```ts
import I18n from '@sveltekit-i18n/base';
import slate from '@sveltekit-i18n/extension-slate';

export const i18n = new I18n({
  ...config,
  extensions: [slate({ onReport: console.warn })],
});
```

```json
{
  "article": [
    { "type": "heading", "level": 2, "children": [{ "type": "text", "text": "Hi {{name}}" }] },
    {
      "type": "paragraph",
      "children": [
        { "type": "text", "text": "Read " },
        { "type": "link", "url": "/docs", "children": [{ "type": "text", "text": "the docs", "bold": true }] },
        { "type": "text", "text": "." }
      ]
    }
  ]
}
```

```svelte
<i18n.T key="article" params={{ name }} />
```

renders

```html
<h2>Hi Ann</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>
```

`T` is a component, so it is used as `<i18n.T>`, or taken off the instance first (`const { T } = i18n`). `t()` and `l()` do not change.

The extension returns the instance it receives, so `new I18n(...)` stays the instance, `T` included. It can also be applied directly — `slate(options)(i18n)` — and applying it twice is harmless. `slate` is a factory of the options: `extensions: [slate]` and `slate()` throw.

### Props

| Prop | Description |
|------|-------------|
| `key` | The key that holds the document. A key that holds none renders what `t()` returns for it, as text. |
| `params` | The payload, handed to every text leaf of the document. |
| `args` | The parser's params after the payload, as an array. |
| `locale` | Renders in this locale rather than the active one, as `l()` does. |
| `components` | This usage's layer of the component map (see below). |

`<T>` follows its props, the active locale and the loaded translations, like `t()` in a template.

## What a document is

A document is a list of at least one element. An element is an object with a list of `children`, each an element or a leaf, and a leaf is an object without `children` whose `text` is a string. Elements nest at most 32 deep, and each element and leaf is an object of its own. Anything else — a string, a list of strings, a list holding a leaf at its root, an empty list, a value that holds one object twice or holds itself — is no document.

The extension tells a document by that shape, so a list that merely looks like one (a menu of `{ children: [{ text }] }` items) is rendered as one. The one exception is a value of the shape of a [Portable Text](https://www.portabletext.org) document — a list of objects that each carry a string `_type`, at least one of them a `block` with a list of `children`, whose children each carry a string `_type` too, and no member or child appearing twice — which is left to a format that renders Portable Text and is no document here. An element that merely carries `_type` is still an element.

`<T>` reads the document off `rawTranslations`, however the catalogue splits its key between flat names and levels — `{ page: { article: […] } }`, `{ 'page.article': […] }` and `{ 'page.home': { article: […] } }` alike — and renders it whole, from one locale: the one asked for, or else the first of its [fallback locales](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) that holds a document under the key. A locale that holds a string under the key has its own text: the search ends there, and the key renders as that message, never as the document of a later locale. So does a locale that holds a document another structured format would render (see [Several formats](#several-formats)): the key is that format's there. A locale that holds anything else under the key — nothing, a list that is no document, a value of a document's shape nested too deep to render — is passed over. It never mixes the elements of one locale with the text of another.

## Text and the parser

Only the text of a leaf is a message. Each one is interpolated by the instance's parser, through `l()`, under the key the core gives it: the document's key, then the path of the leaf, joined by dots (`article.1.children.1.children.0.text`). The payload of `<T>` reaches every leaf, and the parser's output renders as text, whatever it holds.

The fields that give a document its structure — `type`, `level`, `format`, `url`, an image's fields — never reach the parser: a placeholder in a `url` stays as it is written.

That key exists only under `preprocess: 'full'`, the core's default, which dot-notates lists as well as objects. Under any other `preprocess` the text renders as the catalogue holds it, without the parser, and the render reports `text-raw` once. A leaf of empty text renders nothing and asks no parser.

## Options

```ts
slate({
  onReport: (report) => console.warn(report.message),
  components: { link: Link, callout: Callout },
  elements: { callout: (node) => ({ name: 'callout', props: { tone: node.tone } }) },
  marks: { highlight: 'highlight' },
});
```

| Option | Description |
|--------|-------------|
| `onReport` | Required: where the reports of what a document could not render go (see [Reports](#reports)); `null` discards them. |
| `components` | The app's layer of the component map. |
| `elements` | How the app's own element types are read, over the defaults. |
| `marks` | The app's own marks, over and after the defaults. |
| `match` | The keys this format renders when `T` has another format too (see [Several formats](#several-formats)); every key that holds a document without it. |

## Vocabulary

Slate fixes the shape of a document and leaves its vocabulary — the `type` of an element, the fields that mark a leaf — to the editor. The defaults are those of Strapi's blocks.

### Elements

An element renders under a name of the component map. By default that name is its `type`; `elements` says otherwise for a type whose name or props depend on the node's fields:

| `type` | Name | Renders as |
|--------|------|------------|
| `paragraph` | `paragraph` | `<p>` |
| `heading`, `level` 1 to 6 | `heading1` to `heading6` | `<h1>` to `<h6>` |
| `list`, `format: 'ordered'` | `list-ordered` | `<ol>` |
| any other `list` | `list-unordered` | `<ul>` |
| `list-item` | `list-item` | `<li>` |
| `link` | `link` | `<a>`, with the node's `url` as `href` |
| `quote` | `quote` | `<blockquote>` |
| `code` | `code-block` | `<pre>` |
| `image` | `image` | `<img>`, with `src`, `alt`, `width` and `height` of the node's `image` (its `url`, `alternativeText`, `width` and `height`) |

An entry of `elements` is the name a type renders under, a function of the node that returns that name or `{ name, props }` with the props read off the node's fields, or `null`, which renders the children of that type alone. A function must be pure; one that throws, or returns no name, leaves the children in the element's place and is reported.

```ts
slate({
  onReport: console.warn,
  elements: {
    // an editor that spells its types differently
    'block-quote': 'quote',
    'bulleted-list': 'list-unordered',
    // a type of the app's own, with props off its fields
    callout: (node) => ({ name: 'callout', props: { tone: node.tone } }),
  },
  components: { callout: Callout },
});
```

A type no entry names renders under its own name, so a type of the app's own needs only an entry in the component map.

### Marks

A mark is a field of a leaf that is `true`. `marks` maps the field to a name of the component map; `null` drops a default mark.

| Field | Name | Renders as |
|-------|------|------------|
| `bold` | `bold` | `<strong>` |
| `italic` | `italic` | `<em>` |
| `underline` | `underline` | `<u>` |
| `strikethrough` | `strikethrough` | `<s>` |
| `code` | `code` | `<code>` |

Several marks of one leaf nest in the order of the map, the first outermost: the defaults in the order above, then the app's own.

## The component map

A name renders as whatever the map says for it. The map has three layers, and the highest that names a name decides:

1. the defaults, as the tables above give them;
2. the `components` option;
3. the `components` prop of a usage.

An entry is

- a tag name — `bold: 'b'` renders a bold leaf as `<b>`; it is read in lower case, as a browser reads it;
- a component — `link: Link` renders a link as `<Link>`, with the props read off the node and the content as `children`;
- either of them with props of the app's own, laid over the node's — `link: { component: 'a', props: { class: 'link' } }`;
- `null`, which unmaps a name a lower layer maps.

A layer's entry replaces a lower layer's entry whole, props included. An entry of `undefined` is none, so a lower layer's entry applies.

A name no layer maps is unwrapped — its content renders, the element does not — and reported; one a layer unmaps with `null` is unwrapped without a report. An element rendered as a void element, such as `<img>` or `<br>`, renders no children.

## Attributes and URLs

What a mapping reads off a node is consumer data, so a native element takes only the attributes its tag allows, each a string, a boolean or a finite number; anything else — an event handler, `class`, `style`, `id` — is dropped and reported. The app sets those through an entry's `props`. A component receives every prop its mapping reads, unchecked but for a URL (below), so a component should not spread its props onto an element.

| Element | Attributes |
|---------|------------|
| every element | `title`, `lang`, `dir` |
| `a` | `href`, `hreflang`, `target`, `rel` |
| `img` | `src`, `alt`, `width`, `height` |
| `ol` | `start`, `reversed`, `type` |
| `li` | `value` |
| `td`, `th` | `colspan`, `rowspan`, and `scope` on `th` |

An `href` or a `src` renders, on an element and on a component alike, only as a string with no scheme (`/docs`, `docs`, `#top`, `//example.com`) or with `http:`, `https:`, `mailto:` or `tel:`; any other — `javascript:`, `data:` — drops the prop and is reported. It is read without the bidi controls in it. A URL without a scheme is not necessarily on the same site: `//example.com` is not.

## Nesting

A document comes from an editor, and a map can render its elements as anything, so before rendering, the elements the map makes of a document are checked against what a browser would parse back: no block element inside a `<p>` or an inline element, no link, button or form inside one of its own kind, and no list item or description item inside one it would end, unless an element the browser stops its search for an open item at, such as a list or a `<section>`, lies between them (it looks past a `<div>`). A document that fails renders as its text, each block on a line of its own, and is reported, since the server-rendered page would not hydrate otherwise. Tables are not checked. A component is checked as the element its name renders as by default — a `link: Link` as an `<a>` — and one under a name of the app's own as no element: its own markup is the app's to place, so what it holds is checked where it stands, except that no list item or description item in it ends the element around it.

What the document cannot know is where it goes: a `<T>` inside a `<p>` renders the document's paragraphs inside it, which the browser moves out. Render a document where blocks may stand.

## Reports

```ts
type Report = {
  code: 'node-unmapped' | 'attribute-dropped' | 'url-blocked' | 'nesting-invalid' | 'text-raw' | 'document-missing';
  key: string;
  locale: string;
  node?: string;
  attribute?: string;
  message: string;
};
```

| Code | What happened |
|------|---------------|
| `node-unmapped` | An element or a mark whose name no layer maps, an element without a string `type`, or one whose mapping gave no name: its content rendered without it. A name a layer unmaps with `null` is not reported. |
| `attribute-dropped` | A prop the element does not take from a document, or a value it does not take. |
| `url-blocked` | An `href` or a `src` with a scheme that is not allowed, or one that is no string. |
| `nesting-invalid` | The elements the map makes of the document would not parse back into the same tree: the document rendered as its text. |
| `text-raw` | The document's text is not among the translations under its dotted keys, as any `preprocess` but `'full'` leaves it: it rendered as it is, without the parser. Once per render. |
| `document-missing` | `match` takes the key, and it holds no document the locale renders — none in the locale or its fallback locales, or a string or a document of another structured format before one: what `t()` returns for it rendered as text. |

`locale` is the locale the document was read in, or the one asked for when there is none. A report is made each time the document renders — on the server and again in the browser, and on every change of a prop, the locale or the translations — so a channel that counts should deduplicate. A channel that throws does not stop the render.

## Several formats

[`extension-html`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html), [`extension-markdown`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown), [`extension-portable-text`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-portable-text), [`extension-prosemirror`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-prosemirror) and [`extension-contentful`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-contentful) add a format to `T` too. With them in the pipe, `T` renders each key with one of the formats:

```ts
import html from '@sveltekit-i18n/extension-html';
import markdown from '@sveltekit-i18n/extension-markdown';
import slate from '@sveltekit-i18n/extension-slate';

export const i18n = new I18n({
  ...config,
  extensions: [
    html({ onReport: console.warn }),
    markdown({ onReport: console.warn, match: [/^docs\./] }),
    slate({ onReport: console.warn }),
  ],
});
```

Here every key that holds a document renders as one, every other key under `docs.` as Markdown, and the rest as HTML.

- **Without `match`, this format takes the keys that hold a document**, in the locale rendered or, where that locale holds neither a string nor a document of another structured format under the key, its fallback locales, and no other. A message of the string formats is a string, which is never a document, so `slate(…)` may stand anywhere in the pipe, first included.
- **Beside `extension-portable-text`, `extension-prosemirror` and `extension-contentful`, each takes the documents of its own shape.** A Portable Text document is none of this format's, and a document of this format is none of Portable Text's. A ProseMirror or a Contentful document is an object, where this format's and Portable Text's are lists. A locale that holds a document another of these formats renders under a key ends this format's search through the fallback locales, as a string does, whether or not that format is in the pipe.
- **With `match`, it takes the keys `match` names instead**: a string takes a key exactly, a `RegExp` a key it matches from its start, and a predicate `(key, message) => boolean` one it returns `true` for, given what `t()` returns for the key. A key it takes that holds no document renders as text and reports `document-missing`. See [`extension-html`'s README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html#several-formats) for the matchers, which the formats share.
- **Order.** `T` asks the formats from the one applied last to the first, and the first that takes the key renders it. A key none takes renders with the format applied first.
- **The map.** Each format's `components` option is its own. The `components` prop takes one map of the entries of every format; each format reads the names it renders, so an entry under `code` or `link` applies to this format's node of that name and to another format's alike.
- **Versions.** The packages compose only at versions that do: with one that does not, construction throws.

## Other extensions

An extension whose output is no instance — such as [`extension-stores`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores) — goes after this one, and `T` is then at `instance.T`. Put the other way round, `slate` throws at construction. [`extension-typed-access`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access) goes before the formats: `[typedAccess, slate(…), stores]`.

## Typed keys

[`@sveltekit-i18n/typegen`](https://github.com/sveltekit-i18n/typegen) types `key` and `params` of `<T>` for the documents of a catalogue. This package exports the detector it reads, `documentsFactory`, from its main entry; name the package in the plugin's `documents`:

```js
// vite.config.js
import { sveltekit } from '@sveltejs/kit/vite';
import { typegen } from '@sveltekit-i18n/typegen';

export default {
  plugins: [
    sveltekit(),
    typegen({
      config: 'src/lib/i18n.js',
      extractParams: { from: 'sveltekit-i18n' },
      documents: [{ from: '@sveltekit-i18n/extension-slate' }],
    }),
  ],
};
```

- **List this package in your app's own `dependencies` or `devDependencies`.** Typegen loads the detector inside your app's server, and the main entry imports a Svelte component, which that server compiles only for a package the app's `package.json` names. A package that reaches the app through another one is not enough.
- **Each document becomes one key of `<T>`**, registered beside the schema with the payload of all its text leaves together, and is no key of `t()`; its leaves stay keys of the schema.
- **The detector reads the shape `<T>` renders by**, so what is typed as a document is what renders as one. Where a list of another kind has that shape, name the documents instead: `documents: [{ from: '@sveltekit-i18n/extension-slate', options: { keys: ['article', 'legal.terms'] } }]`.
- **Documents need `preprocess: 'full'`**, here as in the render.

See [typegen's README](https://github.com/sveltekit-i18n/typegen#documents) for what it writes and reports.

## With SvelteKit

Put the extension in the config [`@sveltekit-i18n/base/kit`](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md#sveltekit) wires, and `data.i18n`, `use()` and `get()` carry `T`. With `sveltekit-i18n`, import `defineI18n` from `sveltekit-i18n/kit` instead. The server renders the elements, and the browser hydrates them.

## Strapi

A [Blocks field](https://docs.strapi.io/cms/features/content-type-builder#rich-text-blocks) of Strapi 5 holds a document of this shape, in Strapi's vocabulary, which is the default: put the field into the translations as it arrives, one locale per loader run, and `<T>` renders it with no option but `onReport`.

```ts
const STRAPI = 'https://cms.example.com';

export const i18n = new I18n({
  ...config,
  loaders: ['en', 'cs'].map((locale) => ({
    locale,
    namespace: 'about',
    // a single type `about` with a Blocks field `body`
    loader: async ({ locale }) => {
      const response = await fetch(`${STRAPI}/api/about?locale=${locale}`);
      if (!response.ok) return {};
      const { data } = await response.json();

      // `data` is null when the single type has no entry in the locale
      return data ? { body: data.body } : {};
    },
  })),
  extensions: [slate({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="about.body" />
```

Every block and modifier that the types of Strapi's own renderer name renders by default, as the tables under [Vocabulary](#vocabulary) give them: `paragraph`, `heading` of `level` 1 to 6, `list` of `format` `ordered` or `unordered` and a `list` nested in one, `list-item`, `quote`, `code`, `image`, `link`, and the modifiers `bold`, `italic`, `underline`, `strikethrough` and `code`. None is reported, but for a `link` or an `image` whose `url` has a scheme that [Attributes and URLs](#attributes-and-urls) does not allow, such as `sms:` or `ftp:`: the element renders without its `href` or `src`, and `url-blocked` is reported. The fields Strapi 5's editor writes beside them, a `code` block's `language` and a nested `list`'s `indentLevel`, change nothing. Neither do a `link`'s `rel` and `target`, which the editor writes, empty unless an editor fills them: the default renders `href` alone and reports nothing, as Strapi's own renderer does. A mapping keeps them, leaving out the empty ones:

```ts
slate({
  onReport: console.warn,
  elements: {
    link: (node) => ({
      name: 'link',
      props: { href: node.url, rel: node.rel || undefined, target: node.target || undefined },
    }),
  },
});
```

The empty text leaf an `image` holds renders nothing.

Two things Strapi leaves to the app:

- **A relative image `url`.** An upload kept by Strapi's local provider has a `url` such as `/uploads/cat.jpg`, which the `<img>` resolves against the app's origin, not Strapi's.
- **The responsive `formats`.** The default reads `url`, `alternativeText`, `width` and `height` of the node's `image` and nothing else.

Both take a mapping that hands the component the whole `image`:

```ts
slate({
  onReport: console.warn,
  elements: { image: (node) => ({ name: 'image', props: { image: node.image } }) },
  components: { image: StrapiImage },
});
```

Where the default markup differs from what [`@strapi/blocks-react-renderer`](https://github.com/strapi/blocks-react-renderer) 1.0.2 renders of the same document:

| Strapi's renderer | This extension |
|-------------------|----------------|
| A newline in text renders as `<br>`. | The text renders as it is: a newline is whitespace in a `<p>`, and a line break in a `<pre>`. |
| A paragraph of one empty text leaf renders as `<br>`. | It renders as `<p></p>`. |
| A `code` block renders its plain text as `<pre><code>…</code></pre>`, without modifiers or links. | It renders as `<pre>`, its leaves with their marks and its links as elsewhere. |
| `strikethrough` renders as `<del>`. | It renders as `<s>`. |
| A modifier applies when its field is truthy. | It applies only when its field is `true` (see [Marks](#marks)). |
| A leaf of empty text with a modifier renders the modifier's element empty, such as `<strong></strong>`. | It renders nothing. |
| A `heading` of a `level` outside 1 to 6 renders nothing, and so does a block of a type it has no component for, with a warning in the console. | Each renders its children without an element, and reports `node-unmapped`. |
| A leaf's modifiers nest in the order of its fields, the first innermost. | They nest in the order of the map, `bold` outermost (see [Marks](#marks)). |
| A link renders its `url` as `href`, as it is. | It renders `href` only when its scheme is allowed, and otherwise renders the `<a>` without it and reports `url-blocked` (see [Attributes and URLs](#attributes-and-urls)). |
| An image renders `src`, and `alt` only when `alternativeText` is set. | It renders `src`, `alt` (empty when `alternativeText` is not set), `width` and `height`, and drops a `src` whose scheme is not allowed. |
| Text renders as it is. | Each leaf is a message for the instance's parser (see [Text and the parser](#text-and-the-parser)), so a placeholder an editor types is the parser's syntax. |

Strapi's `<del>` is an entry of the component map away, `components: { strikethrough: 'del' }`, and its `<pre><code>` a component of the app's own under `code-block`.

## Limits

- **The document is data of the catalogue.** A loader delivers it as it delivers strings, so a document fetched from a CMS at request time is the loader's to fetch.
- **A custom `preprocess` that renames or drops keys** leaves the text without its keys: it renders raw (`text-raw`).
- **A locale is found by the name its table has**, exactly or without regard to case.
- **Elements nest at most 32 deep.** A deeper value is no document: the search goes on to the fallback locales past it.
- **No editor.** The extension renders a document; it ships nothing of Slate.

## Size

About 18 kB minified, 7 kB gzipped, with what it shares with the other formats included, and no dependency.

## Documentation

- 🌐 [sveltekit-i18n.github.io](https://sveltekit-i18n.github.io) – The documentation site, with a live playground
- 📖 [@sveltekit-i18n/base docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) – The core, and the `extensions` reference
- 📚 [Documentation Index](https://github.com/sveltekit-i18n/lib/tree/master/docs/INDEX.md) – Guides, tutorials and best practices

## Issues

This package is a part of the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem. Please report issues [here](https://github.com/sveltekit-i18n/lib/issues).

## License

[MIT](https://github.com/sveltekit-i18n/extensions/blob/master/extension-slate/LICENSE)
