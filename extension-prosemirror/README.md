[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-prosemirror.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-prosemirror) [![Tests](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml/badge.svg)](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml)

# @sveltekit-i18n/extension-prosemirror

Renders the [ProseMirror](https://prosemirror.net) documents a catalogue holds — the JSON an editor such as [Tiptap](https://tiptap.dev) returns from `editor.getJSON()`, and the rich text a headless CMS such as [Storyblok](https://www.storyblok.com/docs/concepts/fields#rich-text) delivers — as elements and Svelte components, for [`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) v3. No `{@html}`: every element is created by Svelte, from a map the app controls, and each piece of text goes through the instance's parser.

## Install

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-prosemirror
```

With [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib), install the extension alone — the core comes with it — and import `I18n` from `sveltekit-i18n` where a snippet here imports it from `@sveltekit-i18n/base`, so the instance gets its parser:

```sh
npm i @sveltekit-i18n/extension-prosemirror
```

The extension needs base 3.5 or newer, which [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib) carries from 3.6.0. It has no runtime dependency of its own.

## Usage

Add the extension to `config.extensions`. It adds one member to the instance, the `T` component:

```ts
import I18n from '@sveltekit-i18n/base';
import prosemirror from '@sveltekit-i18n/extension-prosemirror';

export const i18n = new I18n({
  ...config,
  extensions: [prosemirror({ onReport: console.warn })],
});
```

```json
{
  "article": {
    "type": "doc",
    "content": [
      { "type": "heading", "attrs": { "level": 2 }, "content": [{ "type": "text", "text": "Hi {{name}}" }] },
      {
        "type": "paragraph",
        "content": [
          { "type": "text", "text": "Read " },
          { "type": "text", "text": "the docs", "marks": [{ "type": "bold" }, { "type": "link", "attrs": { "href": "/docs" } }] },
          { "type": "text", "text": "." }
        ]
      }
    ]
  }
}
```

```svelte
<i18n.T key="article" params={{ name }} />
```

renders

```html
<h2>Hi Ann</h2><p>Read <strong><a href="/docs">the docs</a></strong>.</p>
```

`T` is a component, so it is used as `<i18n.T>`, or taken off the instance first (`const { T } = i18n`). `t()` and `l()` do not change.

The extension returns the instance it receives, so `new I18n(...)` stays the instance, `T` included. It can also be applied directly — `prosemirror(options)(i18n)` — and applying it twice is harmless. `prosemirror` is a factory of the options: `extensions: [prosemirror]` and `prosemirror()` throw.

### Props

| Prop | Description |
|------|-------------|
| `key` | The key that holds the document. A key that holds none renders what `t()` returns for it, as text. |
| `params` | The payload, handed to every text node of the document. |
| `args` | The parser's params after the payload, as an array. |
| `locale` | Renders in this locale rather than the active one, as `l()` does. |
| `components` | This usage's layer of the component map (see below). |

`<T>` follows its props, the active locale and the loaded translations, like `t()` in a template.

## What a document is

A document is an object whose `type` is `doc`, with a `content` that is a list of nodes, or none. A node is an object with a string `type` and a `content` of its own, a list of nodes or none; a node whose `type` is `text` has a string `text`. Each object is an object of its own, and the document renders at most 32 elements deep (see [Limits](#limits)). Anything else — a string, a list, an object of another `type`, a `content` that is no list, a text node without `text`, a value that holds one object twice — is no document. A `doc` without `content`, or with an empty one, is a document that renders nothing.

The extension tells a document by that shape alone; it needs no schema of the editor, and fields it does not read, such as Tiptap's `attrs` of a paragraph, change nothing.

`<T>` reads the document off `rawTranslations`, however the catalogue splits its key between flat names and levels — `{ page: { article: {…} } }`, `{ 'page.article': {…} }` and `{ 'page.home': { article: {…} } }` alike — and renders it whole, from one locale: the one asked for, or else the first of its [fallback locales](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) that holds a document under the key. A locale that holds a string under the key has its own text: the search ends there, and the key renders as that message, never as the document of a later locale. So does a locale that holds a document another structured format would render (see [Several formats](#several-formats)). A locale that holds anything else under the key — nothing, a value that is no document, a value of a document's shape that is too deep to render — is passed over. It never mixes the nodes of one locale with the text of another.

## Text and the parser

Only the `text` of a text node is a message. Each one is interpolated by the instance's parser, through `l()`, under the key the core gives it: the document's key, then the path of the text node, joined by dots (`article.content.1.content.1.text`). The payload of `<T>` reaches every text node, and the parser's output renders as text, whatever it holds.

The fields that give a document its structure — `type`, `attrs`, `marks` and the `attrs` of a mark — never reach the parser: a placeholder in an `href` stays as it is written.

That key exists only under `preprocess: 'full'`, the core's default, which dot-notates lists as well as objects. Under any other `preprocess` the text renders as the catalogue holds it, without the parser, and the render reports `text-raw` once. A text node of empty text renders nothing and asks no parser.

## Options

```ts
prosemirror({
  onReport: (report) => console.warn(report.message),
  components: { link: Link, image: Image, highlight: Highlight },
  nodes: { blok: (node) => ({ name: 'blok', props: { body: node.attrs } }) },
  marks: { textStyle: null },
});
```

| Option | Description |
|--------|-------------|
| `onReport` | Required: where the reports of what a document could not render go (see [Reports](#reports)); `null` discards them. |
| `components` | The app's layer of the component map. |
| `nodes` | How the app reads a node type, over the defaults. |
| `marks` | How the app reads a mark, over the defaults. |
| `match` | The keys this format renders when `T` has another format too (see [Several formats](#several-formats)); every key that holds a document without it. |

## Vocabulary

ProseMirror fixes the shape of a document and leaves its node types and marks to the schema of the editor. The defaults read those of Tiptap's StarterKit and its Link, Image, Subscript, Superscript and Table extensions, and the `snake_case` spellings Storyblok stores:

### Nodes

| `type` | Renders as |
|--------|------------|
| `paragraph` | `<p>` |
| `heading` of the `attrs.level` 1 to 6 | `<h1>` to `<h6>`, under the names `heading1` to `heading6` |
| `blockquote` | `<blockquote>` |
| `bulletList`, `bullet_list` | `<ul>`, under the name `bulletList` |
| `orderedList`, `ordered_list` | `<ol>`, under the name `orderedList`, with its `start` (`attrs.start`, Storyblok's `attrs.order`) where it is not 1 |
| `listItem`, `list_item` | `<li>`, under the name `listItem` |
| `codeBlock`, `code_block` | `<pre>`, under the name `codeBlock` |
| `horizontalRule`, `horizontal_rule` | `<hr>`, under the name `horizontalRule` |
| `hardBreak`, `hard_break` | `<br>`, under the name `hardBreak` |
| `image` | `<img>`, with its `src`, `alt` (empty where it states none) and `title`; its `width` and `height` are not read |
| `table` | `<table>`, its rows inside a `<tbody>` under the name `tableBody` |
| `tableRow` | `<tr>` |
| `tableCell`, `tableHeader` | `<td>`, `<th>`, with `colspan` and `rowspan` where they are not 1 |

A browser parses the rows of a table into a body even where the markup has none, so the rows render inside one, and the server-rendered table hydrates. The body renders under a name of its own, `tableBody`: an entry for `table` keeps it inside, so a component under `table` receives it among its content and adds no `<tbody>` of its own, while an entry for `tableBody`, in `nodes` or `components`, replaces it — one that renders no `<tbody>`, `null` included, leaves the rows outside a body, and the server-rendered table then does not hydrate. So does an entry for `table` of `null`, or of an element other than `<table>`: it leaves the `<tbody>` without a table around it, markup a browser parses again into something else, so map `table` to what renders a `<table>`. A `heading` of any other `level` renders under the name `heading`, which the defaults do not map. The `language` of a code block is not read: a `codeBlock` entry of the app's own reads it.

### Marks

The `marks` of a text node each have a `type` and, for some, `attrs`:

| Mark | Renders as |
|------|------------|
| `bold` | `<strong>` |
| `italic` | `<em>` |
| `underline` | `<u>` |
| `strike` | `<s>` |
| `code` | `<code>` |
| `subscript` | `<sub>` |
| `superscript` | `<sup>` |
| `link` | `<a>`, with its `href`, `target` and `rel`; an `href` of Storyblok's `linktype` `email` as a `mailto:` URL, and of `linktype` `story` with its `anchor` |

Storyblok stores an email link's address without its scheme, so the `href` of a link whose `linktype` is `email` renders with `mailto:` before it, and a story link's anchor apart from its path, so the `href` of a link whose `linktype` is `story` and whose `anchor` is a string other than `''` renders with `#` and that anchor after it — after nothing, where its `href` is no string — as Storyblok's own renderer does ([`@storyblok/richtext`](https://github.com/storyblok/richtext) 5.5.2). A link's other attributes — Tiptap's `class` and `title`, Storyblok's `uuid`, `custom` and the `anchor` of any other `linktype` — are not read; a `marks` entry of the app's own reads them (see below).

Two marks are one when they render alike: under the same name, with props of the same names and each of the same value. A string, a number and a boolean are the same by their value — `0` and `'0'` differ, `0` and `-0` do not — and anything else, an object or a list, only as the very same object; a prop of `undefined` or `null` is none. What a mark renders with is what its mapping reads: a link its `href`, `target` and `rel`, the other marks of the table nothing, and a mark of the app's own its `attrs`, or what its `marks` entry returns. So an attribute nothing reads decides nothing — two Storyblok links to one story are one link, whatever their `uuid` and `custom` hold — while a mark of the app's own whose `attrs` hold an object or a list is the same as no other until a `marks` entry reads a string off it. A mark a text node names twice is one mark. Consecutive text nodes that share a mark render inside one element of it while the marks around it go on too: a mark stays open from the text node that opens it until a text node that renders something lacks it, or a mark open outside it closes, and opens again after; a text node of no text splits no run, and neither does a mark that renders nothing, one mapped to `null`, one whose `marks` entry gives nothing it can render, or one nothing maps, which is outside no other mark. Of the marks a text node opens, the one that runs over the most text nodes from there is outermost, those of no text not counted, and of marks that run equally far, the one the text node names first. A mark already open stays outside the marks a text node opens, so `A` in bold, `B` linked and in bold, and `C` and `D` linked render as `<strong>A<a>B</a></strong><a>CD</a>`. Marks never join across another node, a `hardBreak` included, nor across nodes of another parent. The marks of a node other than a text node are not rendered.

### The app's own types

Anything else is a type of the app's own: a node type or a mark not in the tables above — Tiptap's `textStyle`, `highlight`, `taskList` and `taskItem`, Storyblok's `blok`, `emoji`, `anchor` and `styled` among them. It renders under its `type` only where the app maps that name: by the `components` option or prop, or by an entry of `nodes` or `marks`. The defaults never render it, whatever its name is, so a type of the app's own named `strong` is no `<strong>` until the app says so. Unmapped, it is reported (`node-unmapped`), and its content — the text it marks, the nodes of its `content` — renders without it.

A type of the app's own receives the fields of its `attrs` as props, all but `children`, which a native element takes only where its tag allows them (see [Attributes and URLs](#attributes-and-urls)). Svelte hands a component its content under `children`, so a `nodes` or `marks` entry reads a field of that name off the `attrs` and passes it under another:

```ts
prosemirror({
  onReport: console.warn,
  components: {
    // { "type": "callout", "attrs": { "tone": "info" }, "content": [...] }
    callout: Callout,
    // the mark { "type": "highlight", "attrs": { "color": "yellow" } }
    highlight: Highlight,
  },
});
```

An entry of `nodes` or `marks` is the name to render under, a function of the node or the mark that returns that name or `{ name, props }`, or `null`, which renders the content alone and reports nothing. A function must be pure; one that throws, or returns no name, leaves the content in the element's place and is reported. A function of `marks` also decides which marks are one, by the name and the props it returns: a prop it makes anew on each call, an object or a list, is the same as no other, so the text nodes that share such a mark render each inside its own element.

```ts
prosemirror({
  onReport: console.warn,
  nodes: {
    // a code block's language, as the class a highlighter reads
    codeBlock: (node) => ({ name: 'codeBlock', props: { language: (node.attrs as { language?: string })?.language } }),
  },
  marks: {
    // a Storyblok link to a story, with its anchor
    link: (mark) => {
      const { href, anchor, target } = (mark.attrs ?? {}) as { href?: string; anchor?: string; target?: string };

      return { name: 'link', props: { href: anchor ? `${href}#${anchor}` : href, target } };
    },
    // drops a mark the app does not show
    textStyle: null,
  },
  components: { codeBlock: CodeBlock },
});
```

Node types and marks share the names of the component map, so an entry of `components` under a name maps a node type and a mark of that name alike.

## The component map

A name renders as whatever the map says for it. The map has three layers, and the highest that names a name decides:

1. the defaults, as the tables above give them;
2. the `components` option;
3. the `components` prop of a usage.

An entry is

- a tag name — `bold: 'b'` renders the mark as `<b>`; it is read in lower case, as a browser reads it;
- a component — `link: Link` renders a link as `<Link>`, with the props read off the mark and the content as `children`;
- either of them with props of the app's own, laid over the node's — `link: { component: 'a', props: { class: 'link' } }`;
- `null`, which unmaps a name a lower layer maps.

A layer's entry replaces a lower layer's entry whole, props included. An entry of `undefined` is none, so a lower layer's entry applies.

A name no layer maps is unwrapped — its content renders, the element does not — and reported; one a layer unmaps with `null` is unwrapped without a report. An element rendered as a void element, such as `<img>`, `<br>` or `<hr>`, renders no children.

## Attributes and URLs

What a mapping reads off a node is consumer data, so a native element takes only the attributes its tag allows, each a string, a boolean or a finite number; anything else — an event handler, `class`, `style`, `id` — is dropped and reported. The app sets those through an entry's `props`. A component receives every prop its mapping reads, and for a type of the app's own without a mapping function that is every field of its `attrs` but `children`. Only a URL among them is checked, so a component names the props it takes rather than spreading them onto an element: an editor's `onclick` or `style` is among them.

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
| `node-unmapped` | A node type or a mark whose name no layer maps, or one whose mapping gave no name: its content rendered without it. A name a layer unmaps with `null` is not reported. |
| `attribute-dropped` | A prop the element does not take from a document, or a value it does not take. |
| `url-blocked` | An `href` or a `src` with a scheme that is not allowed, or one that is no string. |
| `nesting-invalid` | The elements the map makes of the document would not parse back into the same tree: the document rendered as its text. |
| `text-raw` | The document's text is not among the translations under its dotted keys, as any `preprocess` but `'full'` leaves it: it rendered as it is, without the parser. Once per render. |
| `document-missing` | `match` takes the key, and it holds no document the locale renders — none in the locale or its fallback locales, or a string or a document of another structured format before one: what `t()` returns for it rendered as text. |

`locale` is the locale the document was read in, or the one asked for when there is none. A report is made each time the document renders — on the server and again in the browser, and on every change of a prop, the locale or the translations — so a channel that counts should deduplicate. A channel that throws does not stop the render.

## Several formats

[`extension-html`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html), [`extension-markdown`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown), [`extension-slate`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-slate), [`extension-portable-text`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-portable-text) and [`extension-contentful`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-contentful) add a format to `T` too. With them in the pipe, `T` renders each key with one of the formats:

```ts
import html from '@sveltekit-i18n/extension-html';
import markdown from '@sveltekit-i18n/extension-markdown';
import prosemirror from '@sveltekit-i18n/extension-prosemirror';

export const i18n = new I18n({
  ...config,
  extensions: [
    html({ onReport: console.warn }),
    markdown({ onReport: console.warn, match: [/^docs\./] }),
    prosemirror({ onReport: console.warn }),
  ],
});
```

Here every key that holds a document renders as one, every other key under `docs.` as Markdown, and the rest as HTML.

- **Without `match`, this format takes the keys that hold a document**, in the locale rendered or, where that locale holds neither a string nor a document of another structured format under the key, its fallback locales, and no other. A message of the string formats is a string, which is never a document, so `prosemirror(…)` may stand anywhere in the pipe, first included.
- **Beside `extension-slate`, `extension-portable-text` and `extension-contentful`, each takes the documents of its own shape.** A document this format reads is an object, where Slate's and Portable Text's are lists, and a value that is also of Contentful's shape is this format's alone, so none of them takes another's. A locale that holds a document another format renders under a key ends this format's search through the fallback locales, as a string does, whether or not the other format is in the pipe.
- **With `match`, it takes the keys `match` names instead**: a string takes a key exactly, a `RegExp` a key it matches from its start, and a predicate `(key, message) => boolean` one it returns `true` for, given what `t()` returns for the key. A key it takes that holds no document renders as text and reports `document-missing`. See [`extension-html`'s README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html#several-formats) for the matchers, which the formats share.
- **Order.** `T` asks the formats from the one applied last to the first, and the first that takes the key renders it. A key none takes renders with the format applied first.
- **The map.** Each format's `components` option is its own. The `components` prop takes one map of the entries of every format; each format reads the names it renders, so an entry under `code` or `link` applies to this format's node of that name and to another format's alike.
- **Versions.** The packages compose only at versions that do: with one that does not, construction throws.

## Other extensions

An extension whose output is no instance — such as [`extension-stores`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores) — goes after this one, and `T` is then at `instance.T`. Put the other way round, `prosemirror` throws at construction. [`extension-typed-access`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access) goes before the formats: `[typedAccess, prosemirror(…), stores]`.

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
      documents: [{ from: '@sveltekit-i18n/extension-prosemirror' }],
    }),
  ],
};
```

- **List this package in your app's own `dependencies` or `devDependencies`.** Typegen loads the detector inside your app's server, and the main entry imports a Svelte component, which that server compiles only for a package the app's `package.json` names. A package that reaches the app through another one is not enough.
- **Each document becomes one key of `<T>`**, registered beside the schema with the payload of all its text nodes together, and is no key of `t()`; its text nodes stay keys of the schema.
- **The detector reads the shape `<T>` renders by**, so what is typed as a document is what renders as one. Where an object of another kind has that shape, name the documents instead: `documents: [{ from: '@sveltekit-i18n/extension-prosemirror', options: { keys: ['article', 'legal.terms'] } }]`.
- **Documents need `preprocess: 'full'`**, here as in the render.

See [typegen's README](https://github.com/sveltekit-i18n/typegen#documents) for what it writes and reports.

## With Tiptap

A document is data of the catalogue, so a loader delivers it, per locale, beside the strings or in a namespace of its own. What Tiptap's `editor.getJSON()` returns is a document as it is; kept in a JSON file per locale, a loader reads it:

```ts
import I18n from '@sveltekit-i18n/base';
import prosemirror from '@sveltekit-i18n/extension-prosemirror';

const loader = (locale: string) => ({
  locale,
  namespace: 'pages',
  loader: async () => (await import(`./${locale}/pages.json`)).default,
});

export const i18n = new I18n({
  ...config,
  loaders: [loader('en'), loader('cs')],
  extensions: [prosemirror({ onReport: console.warn })],
});
```

```svelte
<i18n.T key="pages.about" />
```

## With Storyblok

A rich-text field of a story is a document. Here the story `about` holds one, `body`, in each language of the space; the Content Delivery API returns the story in the language a request names:

```ts
const loader = (locale: string) => ({
  locale,
  namespace: 'about',
  loader: async () => {
    const search = new URLSearchParams({ token, language: locale, version: 'published' });
    const response = await fetch(`https://api.storyblok.com/v2/cdn/stories/about?${search}`);

    return (await response.json()).story.content;
  },
});

export const i18n = new I18n({
  ...config,
  loaders: [loader('en'), loader('cs')],
  extensions: [prosemirror({ onReport: console.warn, components: { blok: Blok } })],
});
```

```svelte
<i18n.T key="about.body" />
```

The other fields of the story land under the key as well, and render with `t()` where they are strings. A `blok` embedded in the rich text is a type of the app's own, with its `attrs` as the props of the component the app maps it to.

## With SvelteKit

Put the extension in the config [`@sveltekit-i18n/base/kit`](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md#sveltekit) wires, and `data.i18n`, `use()` and `get()` carry `T`. With `sveltekit-i18n`, import `defineI18n` from `sveltekit-i18n/kit` instead. The server renders the elements, and the browser hydrates them.

## Limits

- **The document is data of the catalogue.** A loader delivers it as it delivers strings, so a document fetched from a CMS at request time is the loader's to fetch.
- **A custom `preprocess` that renames or drops keys** leaves the text without its keys: it renders raw (`text-raw`).
- **A locale is found by the name its table has**, exactly or without regard to case.
- **A document renders at most 32 elements deep**, counted as it would render by default: each node, the body of a table, and each mark a text node names, one it names twice counted twice. A deeper value is no document: `<T>` passes it over for a fallback locale's, and the detector types no key for it.
- **Only the defaults' attributes are read.** A node's or a mark's other `attrs`, such as a code block's `language` or a cell's `colwidth`, reach nothing until a `nodes` or `marks` entry of the app's own reads them.
- **The marks of a node other than a text node are not rendered.**
- **No editor and no client.** The extension renders a document; it ships nothing of ProseMirror, Tiptap or Storyblok.

## Size

About 19 kB minified, 7 kB gzipped, with what it shares with the other formats included, and no dependency.

## Documentation

- 🌐 [sveltekit-i18n.github.io](https://sveltekit-i18n.github.io) – The documentation site, with a live playground
- 📖 [@sveltekit-i18n/base docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) – The core, and the `extensions` reference
- 📚 [Documentation Index](https://github.com/sveltekit-i18n/lib/tree/master/docs/INDEX.md) – Guides, tutorials and best practices

## Issues

This package is a part of the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem. Please report issues [here](https://github.com/sveltekit-i18n/lib/issues).

## License

[MIT](https://github.com/sveltekit-i18n/extensions/blob/master/extension-prosemirror/LICENSE)
