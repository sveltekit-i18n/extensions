[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-portable-text.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-portable-text) [![Tests](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml/badge.svg)](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml)

# @sveltekit-i18n/extension-portable-text

Renders the [Portable Text](https://portabletext.org) documents a catalogue holds — the lists of blocks a headless CMS such as [Sanity](https://www.sanity.io/docs/block-content) delivers for a rich-text field — as elements and Svelte components, for [`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) v3. No `{@html}`: every element is created by Svelte, from a map the app controls, and each piece of text goes through the instance's parser.

## Install

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-portable-text
```

With [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib), install the extension alone — the core comes with it — and import `I18n` from `sveltekit-i18n` where a snippet here imports it from `@sveltekit-i18n/base`, so the instance gets its parser:

```sh
npm i @sveltekit-i18n/extension-portable-text
```

The extension needs base 3.5 or newer, which [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib) carries from 3.6.0. It has no runtime dependency of its own.

## Usage

Add the extension to `config.extensions`. It adds one member to the instance, the `T` component:

```ts
import I18n from '@sveltekit-i18n/base';
import portableText from '@sveltekit-i18n/extension-portable-text';

export const i18n = new I18n({
  ...config,
  extensions: [portableText({ onReport: console.warn })],
});
```

```json
{
  "article": [
    { "_type": "block", "style": "h2", "children": [{ "_type": "span", "text": "Hi {{name}}" }] },
    {
      "_type": "block",
      "style": "normal",
      "markDefs": [{ "_type": "link", "_key": "l1", "href": "/docs" }],
      "children": [
        { "_type": "span", "text": "Read " },
        { "_type": "span", "text": "the docs", "marks": ["strong", "l1"] },
        { "_type": "span", "text": "." }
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

The extension returns the instance it receives, so `new I18n(...)` stays the instance, `T` included. It can also be applied directly — `portableText(options)(i18n)` — and applying it twice is harmless. `portableText` is a factory of the options: `extensions: [portableText]` and `portableText()` throw.

### Props

| Prop | Description |
|------|-------------|
| `key` | The key that holds the document. A key that holds none renders what `t()` returns for it, as text. |
| `params` | The payload, handed to every span of the document. |
| `args` | The parser's params after the payload, as an array. |
| `locale` | Renders in this locale rather than the active one, as `l()` does. |
| `components` | This usage's layer of the component map (see below). |

`<T>` follows its props, the active locale and the loaded translations, like `t()` in a template.

## What a document is

A document is a list of objects that each carry a string `_type`, at least one of them a text block: an object whose `_type` is `block`, with a list of `children`. The `children` of a text block are objects with a string `_type` too, and one whose `_type` is `span` has a string `text`. Each member and each child of a text block is an object of its own, and the document renders at most 32 elements deep (see [Limits](#limits)). Anything else — a string, an empty list, a list without a text block, a `block` without `children`, a span without `text`, a value that holds a member or a child of a text block twice — is no document.

Only a text block is read for `children`. A member of any other `_type` is a type of the app's own, and what it holds is its own, a field named `children` included: `{ "_type": "gallery", "children": ["a.jpg"] }` beside a text block is a member of a document.

The extension tells a document by that shape alone. `_key` is not part of it: a document without keys renders as one with them.

`<T>` reads the document off `rawTranslations`, however the catalogue splits its key between flat names and levels — `{ page: { article: […] } }`, `{ 'page.article': […] }` and `{ 'page.home': { article: […] } }` alike — and renders it whole, from one locale: the one asked for, or else the first of its [fallback locales](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) that holds a document under the key. A locale that holds a string under the key has its own text: the search ends there, and the key renders as that message, never as the document of a later locale. So does a locale that holds a document another structured format would render (see [Several formats](#several-formats)). A locale that holds anything else under the key — nothing, a list that is no document, a value of a document's shape that is too deep to render — is passed over. It never mixes the blocks of one locale with the text of another.

## Text and the parser

Only the `text` of a span is a message. Each one is interpolated by the instance's parser, through `l()`, under the key the core gives it: the document's key, then the path of the span, joined by dots (`article.1.children.1.text`). The payload of `<T>` reaches every span, and the parser's output renders as text, whatever it holds.

The fields that give a document its structure — `_type`, `style`, `listItem`, `level`, `marks`, the fields of a `markDefs` entry or of a custom type — never reach the parser: a placeholder in an `href` stays as it is written.

That key exists only under `preprocess: 'full'`, the core's default, which dot-notates lists as well as objects. Under any other `preprocess` the text renders as the catalogue holds it, without the parser, and the render reports `text-raw` once. A span of empty text renders nothing and asks no parser.

## Options

```ts
portableText({
  onReport: (report) => console.warn(report.message),
  components: { link: Link, image: Image, highlight: 'mark' },
  types: { lead: 'normal' },
  marks: { internalLink: (def) => ({ name: 'link', props: { href: `/${def.slug}` } }) },
});
```

| Option | Description |
|--------|-------------|
| `onReport` | Required: where the reports of what a document could not render go (see [Reports](#reports)); `null` discards them. |
| `components` | The app's layer of the component map. |
| `types` | How the app reads a style, a list or a type of its own, over the defaults. |
| `marks` | How the app reads a decorator or an annotation, over the defaults. |
| `match` | The keys this format renders when `T` has another format too (see [Several formats](#several-formats)); every key that holds a document without it. |

## Vocabulary

Portable Text fixes the shape of a document and a small vocabulary, and leaves the rest — further styles, decorators, annotations and types — to the schema of the app.

### Blocks

A text block renders under the name of its `style`, `normal` when it states none:

| `style` | Renders as |
|---------|------------|
| `normal` | `<p>` |
| `h1` to `h6` | `<h1>` to `<h6>` |
| `blockquote` | `<blockquote>` |

### Lists

A text block with a `listItem` is an item of a list. Consecutive items of one `listItem` and `level` render in one list, under the name of their `listItem`, each item under `list-item`:

| Name | Renders as |
|------|------------|
| `bullet` | `<ul>` |
| `number` | `<ol>` |
| `list-item` | `<li>` |

An item of a deeper `level` starts a list inside the item before it, and one of a shallower `level` returns to the list of that level. A list nests one step per item however far `level` goes, so an item of `level: 5` after one of `level: 1` renders one list inside it; a `level` that is no number of 1 or more reads as 1. A block that is no item ends every list. An item of a style other than `normal` renders that style's element inside its `<li>`.

### Marks

The `marks` of a span name decorators, and annotations by the `_key` of an entry of the block's `markDefs`:

| Mark | Renders as |
|------|------------|
| `strong` | `<strong>` |
| `em` | `<em>` |
| `code` | `<code>` |
| `underline` | `<u>` |
| `strike-through` | `<s>` |
| an annotation whose `_type` is `link` | `<a>`, with the entry's `href` |

A decorator renders under its own name and an annotation under the `_type` of its entry. Of two `markDefs` entries of one `_key` the first counts.

Two marks are one when they render alike: under the same name, with props of the same names and each of the same value. A string, a number and a boolean are the same by their value, and anything else, such as the reference an annotation holds, only as the very same object, which the spans that name one `markDefs` entry all have; a prop of `undefined` or `null` is none. So a mark a span names twice is one mark, and two links of one `href` are one link whatever their `_key`s. What a mark renders with is what its mapping reads: a link its `href`, a decorator nothing, and an annotation of the app's own the fields its component receives, or what its `marks` entry returns. So the `_key` and a field nothing reads decide nothing, while a field a mapping reads tells two marks apart even where a native element then drops it.

Consecutive spans that share a mark render inside one element of it while the marks around it go on too: a mark stays open from the span that opens it until a span that renders something lacks it, or a mark open outside it closes, and opens again after; a span of empty text splits no run, and neither does a mark that renders nothing, one mapped to `null`, one whose `marks` entry gives nothing it can render, or one nothing maps, which is outside no other mark. Of the marks a span opens, the one that runs over the most spans from there is outermost, the spans of empty text not counted, and a mark already open stays outside them, so `A` in `strong`, `B` linked and in `strong`, and `C` and `D` linked render as `<strong>A<a>B</a></strong><a>CD</a>`. Of marks a span opens that run equally far, annotations and decorators of the app's own are outermost, in the order of their names — an annotation's is its `_key` — and then the decorators in the order of the table above, in whatever order the span names them. That is the order of [`@portabletext/toolkit`](https://github.com/portabletext/toolkit) 6.1.1, which Portable Text's own serializers nest by, except that it compares two names by the locale of the runtime and this extension by code unit, so the server and the browser agree. The link of the example above covers one span and so does `strong`, so the link is outside. Marks never join across blocks, nor across an inline object.

### The app's own types

Anything else is a type of the app's own: a member of the document or a child of a block whose `_type` is neither `block` nor `span`, a style or a `listItem` other than those above, an annotation whose `_type` is not `link`, and a mark that is neither a decorator above nor the `_key` of an entry. It renders under its name — the `_type`, the style, the `listItem`, the mark — only where the app maps that name: by the `components` option or prop, or by an entry of `types` or `marks`. The defaults never render it, whatever its name is, so an annotation whose `_type` is `strong` is no `<strong>` until the app says so. Unmapped, it is reported (`node-unmapped`), and its content — the text of the spans it marks or of the block it styles — renders without it, while its list renders as a `bullet` list does, by whatever maps `bullet`, so its items keep a list around them wherever they nest; an object of the app's own has no content. Mapped to `null`, it renders its content without it and is not reported, the items of a list included, so the items of such a list nested in another item fail the document (see [Nesting](#nesting)).

An object of the app's own — a member of the document or a child of a block — and an annotation receive their fields as props, all but `_type`, `_key` and `children`: Svelte hands a component its content under `children`, so a `types` or `marks` entry reads a field of that name off the node and passes it under another. A style, a `listItem` and a decorator have no fields of their own and receive no props; a `types` or `marks` entry reads the props of a style or a list off the block, which is the node it receives.

```ts
portableText({
  onReport: console.warn,
  components: {
    // { "_type": "image", "src": "/a.png", "alt": "A" } as a member of the document
    image: 'img',
    // a block of the style `lead`, and the decorator `highlight`
    lead: { component: 'p', props: { class: 'lead' } },
    highlight: 'mark',
    // a child of a block: { "_type": "mention", "user": "ann" }
    mention: Mention,
  },
});
```

An entry of `types` or `marks` is the name to render under, a function of the node that returns that name or `{ name, props }`, or `null`, which renders the content alone and reports nothing. For a style, a list or an item, the node is the text block; for a mark, it is the `markDefs` entry, and an empty object for a decorator. A function must be pure; one that throws, or returns no name, leaves the content in the element's place and is reported. A function of `marks` also decides which marks are one, by the name and the props it returns. The spans of a block that name one mark, a decorator or one `markDefs` entry, share it whatever its function returns, while two marks of different names are one only by what theirs return: a prop a function makes anew on each call, an object or a list, is the same as no other, so two `markDefs` entries that render with such a prop render each inside its own element.

```ts
portableText({
  onReport: console.warn,
  types: {
    // an image stored as a reference: the props are the app's to read
    image: (node) => ({ name: 'image', props: { src: urlOf(node.asset), alt: node.alt } }),
    // a style of the app's own that needs no element of its own
    small: 'normal',
  },
  marks: {
    internalLink: (def) => ({ name: 'link', props: { href: `/${def.slug}` } }),
    // drops a default decorator
    underline: null,
  },
  components: { image: 'img' },
});
```

Styles, lists, marks and types share the names of one map, so a `_type` of the app's own named as a style is mapped by the same entry.

## The component map

A name renders as whatever the map says for it. The map has three layers, and the highest that names a name decides:

1. the defaults, as the tables above give them;
2. the `components` option;
3. the `components` prop of a usage.

An entry is

- a tag name — `strong: 'b'` renders the decorator as `<b>`; it is read in lower case, as a browser reads it;
- a component — `link: Link` renders a link as `<Link>`, with the props read off the node and the content as `children`;
- either of them with props of the app's own, laid over the node's — `link: { component: 'a', props: { class: 'link' } }`;
- `null`, which unmaps a name a lower layer maps.

A layer's entry replaces a lower layer's entry whole, props included. An entry of `undefined` is none, so a lower layer's entry applies.

A name no layer maps is unwrapped — its content renders, the element does not — and reported, but for a list of the app's own kind whose name no layer maps, which renders as a `bullet` list does (see [The app's own types](#the-apps-own-types)); one a layer unmaps with `null` is unwrapped without a report. An element rendered as a void element, such as `<img>` or `<br>`, renders no children.

## Attributes and URLs

What a mapping reads off a node is consumer data, so a native element takes only the attributes its tag allows, each a string, a boolean or a finite number; anything else — an event handler, `class`, `style`, `id` — is dropped and reported. The app sets those through an entry's `props`. A component receives every prop its mapping reads, and for a type of the app's own without a mapping function that is every field of the node. Only a URL among them is checked, so a component names the props it takes rather than spreading them onto an element: an editor's `onclick` or `style` is among them.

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
| `node-unmapped` | A block, a list, a mark or a type of the app's own whose name no layer maps, or one whose mapping gave no name: its content rendered without it, or, for a list of the app's own kind whose name no layer maps, as a `bullet` list does. A name a layer unmaps with `null` is not reported. |
| `attribute-dropped` | A prop the element does not take from a document, or a value it does not take. |
| `url-blocked` | An `href` or a `src` with a scheme that is not allowed, or one that is no string. |
| `nesting-invalid` | The elements the map makes of the document would not parse back into the same tree: the document rendered as its text. |
| `text-raw` | The document's text is not among the translations under its dotted keys, as any `preprocess` but `'full'` leaves it: it rendered as it is, without the parser. Once per render. |
| `document-missing` | `match` takes the key, and it holds no document the locale renders — none in the locale or its fallback locales, or a string or a document of another structured format before one: what `t()` returns for it rendered as text. |

`locale` is the locale the document was read in, or the one asked for when there is none. A report is made each time the document renders — on the server and again in the browser, and on every change of a prop, the locale or the translations — so a channel that counts should deduplicate. A channel that throws does not stop the render.

## Several formats

[`extension-html`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html), [`extension-markdown`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown), [`extension-slate`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-slate), [`extension-prosemirror`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-prosemirror) and [`extension-contentful`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-contentful) add a format to `T` too. With them in the pipe, `T` renders each key with one of the formats:

```ts
import html from '@sveltekit-i18n/extension-html';
import markdown from '@sveltekit-i18n/extension-markdown';
import portableText from '@sveltekit-i18n/extension-portable-text';

export const i18n = new I18n({
  ...config,
  extensions: [
    html({ onReport: console.warn }),
    markdown({ onReport: console.warn, match: [/^docs\./] }),
    portableText({ onReport: console.warn }),
  ],
});
```

Here every key that holds a document renders as one, every other key under `docs.` as Markdown, and the rest as HTML.

- **Without `match`, this format takes the keys that hold a document**, in the locale rendered or, where that locale holds neither a string nor a document of another structured format under the key, its fallback locales, and no other. A message of the string formats is a string, which is never a document, so `portableText(…)` may stand anywhere in the pipe, first included.
- **Beside `extension-slate`, `extension-prosemirror` and `extension-contentful`, each takes the documents of its own shape.** A value of this format's shape is none of Slate's, and a Slate document is none of this format's, one whose elements merely carry a `_type` field included: it lacks a `block`, or a `_type` on an element of its root or on a child of a `block`. A ProseMirror or a Contentful document is an object, where this format's and Slate's are lists. A locale that holds a document another of these formats renders under a key ends this format's search through the fallback locales, as a string does, whether or not that format is in the pipe.
- **With `match`, it takes the keys `match` names instead**: a string takes a key exactly, a `RegExp` a key it matches from its start, and a predicate `(key, message) => boolean` one it returns `true` for, given what `t()` returns for the key. A key it takes that holds no document renders as text and reports `document-missing`. See [`extension-html`'s README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html#several-formats) for the matchers, which the formats share.
- **Order.** `T` asks the formats from the one applied last to the first, and the first that takes the key renders it. A key none takes renders with the format applied first.
- **The map.** Each format's `components` option is its own. The `components` prop takes one map of the entries of every format; each format reads the names it renders, so an entry under `code` or `link` applies to this format's node of that name and to another format's alike.
- **Versions.** The packages compose only at versions that do: with one that does not, construction throws.

## Other extensions

An extension whose output is no instance — such as [`extension-stores`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores) — goes after this one, and `T` is then at `instance.T`. Put the other way round, `portableText` throws at construction. [`extension-typed-access`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access) goes before the formats: `[typedAccess, portableText(…), stores]`.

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
      documents: [{ from: '@sveltekit-i18n/extension-portable-text' }],
    }),
  ],
};
```

- **List this package in your app's own `dependencies` or `devDependencies`.** Typegen loads the detector inside your app's server, and the main entry imports a Svelte component, which that server compiles only for a package the app's `package.json` names. A package that reaches the app through another one is not enough.
- **Each document becomes one key of `<T>`**, registered beside the schema with the payload of all its spans together, and is no key of `t()`; its spans stay keys of the schema.
- **The detector reads the shape `<T>` renders by**, so what is typed as a document is what renders as one. Where a list of another kind has that shape, name the documents instead: `documents: [{ from: '@sveltekit-i18n/extension-portable-text', options: { keys: ['article', 'legal.terms'] } }]`.
- **Documents need `preprocess: 'full'`**, here as in the render.

See [typegen's README](https://github.com/sveltekit-i18n/typegen#documents) for what it writes and reports.

## With Sanity

A document is data of the catalogue, so a loader delivers it, per locale, beside the strings or in a namespace of its own. Whatever the loader returns under a key is what `<T>` reads: a GROQ query that returns an object of documents by key is a catalogue. Here a `page` document holds two Portable Text fields, `intro` and `body`, and a `language` field:

```ts
import I18n from '@sveltekit-i18n/base';
import portableText from '@sveltekit-i18n/extension-portable-text';

const query = '*[_type == "page" && language == $locale][0]{ intro, body }';

const loader = (locale: string) => ({
  locale,
  namespace: 'page',
  loader: async () => {
    const search = new URLSearchParams({ query, $locale: JSON.stringify(locale) });
    const response = await fetch(`https://${projectId}.api.sanity.io/v2021-10-21/data/query/${dataset}?${search}`);

    return (await response.json()).result;
  },
});

export const i18n = new I18n({
  ...config,
  loaders: [loader('en'), loader('cs')],
  extensions: [portableText({ onReport: console.warn, components: { image: Image } })],
});
```

```svelte
<i18n.T key="page.body" />
```

The extension ships nothing of Sanity: an image is a type of the app's own, whose `asset` reference the app turns into a URL in a `types` entry or in its component.

## With SvelteKit

Put the extension in the config [`@sveltekit-i18n/base/kit`](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md#sveltekit) wires, and `data.i18n`, `use()` and `get()` carry `T`. With `sveltekit-i18n`, import `defineI18n` from `sveltekit-i18n/kit` instead. The server renders the elements, and the browser hydrates them.

## Limits

- **The document is data of the catalogue.** A loader delivers it as it delivers strings, so a document fetched from a CMS at request time is the loader's to fetch.
- **A custom `preprocess` that renames or drops keys** leaves the text without its keys: it renders raw (`text-raw`).
- **A locale is found by the name its table has**, exactly or without regard to case.
- **A document renders at most 32 elements deep**, counted as it would render by default: the element of a block, each list around an item and the item itself, the element of an item's style, and each mark of a span, or an inline object. A deeper value is no document: `<T>` passes it over for a fallback locale's, and the detector types no key for it.
- **A list nests one step per item.** A document whose first item states `level: 3` renders one list, not three.
- **Where the default markup differs from [`@portabletext/react`](https://github.com/portabletext/react-portabletext) 8.0.2.** A newline in a span stays text, which is whitespace in a `<p>`, where that renderer renders a `<br>`. A `level` that is no number, a string included, reads as 1, where that renderer takes such a block for no item of a list. The decorator `underline` renders `<u>` and `strike-through` renders `<s>`, where that renderer renders a `<span>` styled `text-decoration: underline` and a `<del>`. Two annotations that render alike, such as two links of one `href` under different `_key`s, render one element over the spans next to each other that name either, where that renderer renders an element per `_key`. A link whose `href` is blocked renders an `<a>` without `href` and is reported (`url-blocked`), where that renderer leaves the `<a>` out. Levels that fall back (1, 3, 2) nest the item of level 2 in a list of its own beside the item of level 3, where that renderer builds one list per level. A mark, a style or a type nothing maps renders its content alone, or nothing, and is reported (`node-unmapped`), where that renderer renders a `<span>` with an `unknown__pt__` class, a `<p>` or a hidden element.
- **No editor and no client.** The extension renders a document; it ships nothing of Sanity or of an editor.

## Size

About 18 kB minified, 7 kB gzipped, with what it shares with the other formats included, and no dependency.

## Documentation

- 🌐 [sveltekit-i18n.github.io](https://sveltekit-i18n.github.io) – The documentation site, with a live playground
- 📖 [@sveltekit-i18n/base docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) – The core, and the `extensions` reference
- 📚 [Documentation Index](https://github.com/sveltekit-i18n/lib/tree/master/docs/INDEX.md) – Guides, tutorials and best practices

## Issues

This package is a part of the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem. Please report issues [here](https://github.com/sveltekit-i18n/lib/issues).

## License

[MIT](https://github.com/sveltekit-i18n/extensions/blob/master/extension-portable-text/LICENSE)
