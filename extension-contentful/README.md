[![npm version](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-contentful.svg)](https://badge.fury.io/js/@sveltekit-i18n%2Fextension-contentful) [![Tests](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml/badge.svg)](https://github.com/sveltekit-i18n/extensions/actions/workflows/tests.yml)

# @sveltekit-i18n/extension-contentful

Renders the [Contentful](https://www.contentful.com) Rich Text documents a catalogue holds — the JSON the [Content Delivery API](https://www.contentful.com/developers/docs/concepts/rich-text/) returns for a rich text field — as elements and Svelte components, for [`@sveltekit-i18n/base`](https://github.com/sveltekit-i18n/base) v3. No `{@html}`: every element is created by Svelte, from a map the app controls, and each piece of text goes through the instance's parser.

## Install

```sh
npm i @sveltekit-i18n/base @sveltekit-i18n/extension-contentful
```

With [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib), install the extension alone — the core comes with it — and import `I18n` from `sveltekit-i18n` where a snippet here imports it from `@sveltekit-i18n/base`, so the instance gets its parser:

```sh
npm i @sveltekit-i18n/extension-contentful
```

The extension needs base 3.5 or newer, which [`sveltekit-i18n`](https://github.com/sveltekit-i18n/lib) carries from 3.6.0. It has no runtime dependency of its own.

## Usage

Add the extension to `config.extensions`. It adds one member to the instance, the `T` component:

```ts
import I18n from '@sveltekit-i18n/base';
import contentful from '@sveltekit-i18n/extension-contentful';

export const i18n = new I18n({
  ...config,
  extensions: [contentful({ onReport: console.warn })],
});
```

```json
{
  "article": {
    "nodeType": "document",
    "data": {},
    "content": [
      { "nodeType": "heading-2", "data": {}, "content": [{ "nodeType": "text", "value": "Hi {{name}}", "marks": [], "data": {} }] },
      {
        "nodeType": "paragraph",
        "data": {},
        "content": [
          { "nodeType": "text", "value": "Read ", "marks": [], "data": {} },
          {
            "nodeType": "hyperlink",
            "data": { "uri": "/docs" },
            "content": [{ "nodeType": "text", "value": "the docs", "marks": [{ "type": "bold" }], "data": {} }]
          },
          { "nodeType": "text", "value": ".", "marks": [], "data": {} }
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
<h2>Hi Ann</h2><p>Read <a href="/docs"><strong>the docs</strong></a>.</p>
```

`T` is a component, so it is used as `<i18n.T>`, or taken off the instance first (`const { T } = i18n`). `t()` and `l()` do not change.

The extension returns the instance it receives, so `new I18n(...)` stays the instance, `T` included. It can also be applied directly — `contentful(options)(i18n)` — and applying it twice is harmless. `contentful` is a factory of the options: `extensions: [contentful]` and `contentful()` throw.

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

A document is an object whose `nodeType` is `document`, with a `content` that is a list of nodes, or none. A node is an object with a string `nodeType` and a `content` of its own, a list of nodes or none; a node whose `nodeType` is `text` has a string `value`. Each object is an object of its own, and the document renders at most 32 elements deep (see [Limits](#limits)). Anything else — a string, a list, an object of another `nodeType`, a `content` that is no list, a text node without `value`, a value that holds one object twice, a value that is also a ProseMirror document (an object whose `type` is `doc`) — is no document. A `document` without `content`, or with an empty one, is a document that renders nothing.

The extension tells a document by that shape alone; it needs no content model, and fields it does not read, such as the `data` of a paragraph, change nothing.

`<T>` reads the document off `rawTranslations`, however the catalogue splits its key between flat names and levels — `{ page: { article: {…} } }`, `{ 'page.article': {…} }` and `{ 'page.home': { article: {…} } }` alike — and renders it whole, from one locale: the one asked for, or else the first of its [fallback locales](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) that holds a document under the key. A locale that holds a string under the key has its own text: the search ends there, and the key renders as that message, never as the document of a later locale. So does a locale that holds a document another structured format would render (see [Several formats](#several-formats)). A locale that holds anything else under the key — nothing, a value that is no document, a value of a document's shape that is too deep to render — is passed over. It never mixes the nodes of one locale with the text of another.

## Text and the parser

Only the `value` of a text node is a message. Each one is interpolated by the instance's parser, through `l()`, under the key the core gives it: the document's key, then the path of the text node, joined by dots (`article.content.1.content.1.content.0.value`). The payload of `<T>` reaches every text node, and the parser's output renders as text, whatever it holds.

The fields that give a document its structure — `nodeType`, `data` and `marks` — never reach the parser: a placeholder in a hyperlink's `uri` stays as it is written.

That key exists only under `preprocess: 'full'`, the core's default, which dot-notates lists as well as objects. Under any other `preprocess` the text renders as the catalogue holds it, without the parser, and the render reports `text-raw` once. A text node of empty text renders nothing and asks no parser.

## Options

```ts
contentful({
  onReport: (report) => console.warn(report.message),
  components: { 'hyperlink': Link, 'embedded-entry-block': Entry, 'embedded-asset-block': Asset, 'entry-link': EntryLink },
  nodes: { 'entry-hyperlink': (node) => ({ name: 'entry-link', props: { target: (node.data as { target?: unknown }).target } }) },
  marks: { underline: null },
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

The defaults read the node types and marks of [`@contentful/rich-text-types`](https://www.npmjs.com/package/@contentful/rich-text-types):

### Nodes

| `nodeType` | Renders as |
|------------|------------|
| `paragraph` | `<p>` |
| `heading-1` to `heading-6` | `<h1>` to `<h6>` |
| `ordered-list` | `<ol>` |
| `unordered-list` | `<ul>` |
| `list-item` | `<li>` |
| `blockquote` | `<blockquote>` |
| `hr` | `<hr>` |
| `table` | `<table>`, its rows inside a `<tbody>` under the name `table-body` |
| `table-row` | `<tr>` |
| `table-cell`, `table-header-cell` | `<td>`, `<th>`, with `data.colspan` and `data.rowspan` where each is a whole number above 1 |
| `hyperlink` | `<a>`, with `data.uri` as its `href` |

A browser parses the rows of a table into a body even where the markup has none, so the rows render inside one, and the server-rendered table hydrates. The body renders under a name of its own, `table-body`: an entry for `table` keeps it inside, so a component under `table` receives it among its content and adds no `<tbody>` of its own, while an entry for `table-body`, in `nodes` or `components`, replaces it — one that renders no `<tbody>`, `null` included, leaves the rows outside a body, and the server-rendered table then does not hydrate. So does an entry for `table` of `null`, or of an element other than `<table>`: it leaves the `<tbody>` without a table around it, markup a browser parses again into something else, so map `table` to what renders a `<table>`.

### References

A reference to an entry, an asset or a resource — `entry-hyperlink`, `asset-hyperlink`, `resource-hyperlink`, `embedded-entry-block`, `embedded-entry-inline`, `embedded-asset-block`, `embedded-resource-block` and `embedded-resource-inline` — holds a link in its `data.target`, and what it shows is the app's to decide: an entry's fields, an asset's file. None has a default. Each renders only through an entry of the app's own under its `nodeType`, a component of which receives the node's `data` as the prop `data`; unmapped, it is reported (`node-unmapped`), and its content — the text of a hyperlink to an entry — renders without it. The `data` reaches the component as the document holds it, and nothing in it is checked: a URL inside it, such as an asset's `fields.file.url`, is the component's to check before it renders it.

```svelte
<!-- Asset.svelte -->
<script lang="ts">
  let { data }: { data: { target: { fields?: { title?: string; file?: { url: string } } } } } = $props();
</script>

{#if data.target.fields?.file}
  <img src={data.target.fields.file.url} alt={data.target.fields.title ?? ''} />
{/if}
```

```ts
contentful({ onReport: console.warn, components: { 'embedded-asset-block': Asset, 'entry-hyperlink': EntryLink } });
```

The Content Delivery API returns a reference as a link, `{ sys: { type: 'Link', linkType, id } }`, and the entries and assets it names apart, under `includes`. A loader that puts each one in its link's place hands the component what it shows (see [With Contentful](#with-contentful)).

### Marks

The `marks` of a text node each have a `type`:

| Mark | Renders as |
|------|------------|
| `bold` | `<strong>` |
| `italic` | `<em>` |
| `underline` | `<u>` |
| `code` | `<code>` |
| `superscript` | `<sup>` |
| `subscript` | `<sub>` |
| `strikethrough` | `<s>` |

Two marks are one when they render alike: under the same name, with props of the same names and each of the same value. A string, a number and a boolean are the same by their value, and anything else, an object or a list, only as the very same object; a prop of `undefined` or `null` is none. A mark of the table above renders with no prop, and so does a mark of the app's own unless its `marks` entry returns some, so two marks of one `type` are one mark whatever else either holds, and so are two of different types that a `marks` entry renders under one name. A mark a text node names twice is one mark. Consecutive text nodes that share a mark render inside one element of it while the marks around it go on too: a mark stays open from the text node that opens it until a text node that renders something lacks it, or a mark open outside it closes, and opens again after; a text node of no text splits no run, and neither does a mark that renders nothing, one mapped to `null`, one whose `marks` entry gives nothing it can render, or one nothing maps, which is outside no other mark. Of the marks a text node opens, the one that runs over the most text nodes from there is outermost, those of no text not counted, and of marks that run equally far, the one the text node names first. A mark already open stays outside the marks a text node opens, so `A` in bold, `B` in italic and bold, and `C` and `D` in italic render as `<strong>A<em>B</em></strong><em>CD</em>`. Marks never join across another node, a hyperlink included, nor across nodes of another parent.

### The app's own types

Anything else is a type of the app's own: a node type or a mark not in the tables above, the references among them. It renders under its `nodeType` or `type` only where the app maps that name: by the `components` option or prop, or by an entry of `nodes` or `marks`. The defaults never render it, whatever its name is, so a type of the app's own named `strong` is no `<strong>` until the app says so. Unmapped, it is reported (`node-unmapped`), and its content — the text it marks, the nodes of its `content` — renders without it.

A node of the app's own receives its `data` as the prop `data`, where it has any; a mark of the app's own receives no prop. A component under that name reads what it needs off `data`. A native element takes no `data` (see [Attributes and URLs](#attributes-and-urls)), so a node with any that the app maps to one, by name, reports `attribute-dropped`, and a `nodes` entry that returns `{ name, props }` hands it what it takes instead:

```ts
contentful({
  onReport: console.warn,
  components: {
    // { "nodeType": "embedded-entry-inline", "data": { "target": {...} }, "content": [] }
    'embedded-entry-inline': EntryChip,
    // the mark { "type": "highlight" }, which a custom editor app may add
    'highlight': 'mark',
  },
});
```

An entry of `nodes` or `marks` is the name to render under, a function of the node or the mark that returns that name or `{ name, props }`, or `null`, which renders the content alone and reports nothing. A function must be pure; one that throws, or returns no name, leaves the content in the element's place and is reported. A function of `marks` also decides which marks are one, by the name and the props it returns: a prop it makes anew on each call, an object or a list, is the same as no other, so the text nodes that share such a mark render each inside its own element.

```ts
contentful({
  onReport: console.warn,
  nodes: {
    // a hyperlink to an entry, as a link to the page of its slug
    'entry-hyperlink': (node) => {
      const slug = (node.data as { target?: { fields?: { slug?: string } } }).target?.fields?.slug;

      return slug === undefined ? null : { name: 'hyperlink', props: { href: `/${slug}` } };
    },
    // a hyperlink that opens a new tab
    'hyperlink': (node) => ({ name: 'hyperlink', props: { href: (node.data as { uri?: string }).uri, target: '_blank', rel: 'noopener' } }),
  },
  marks: {
    // drops a mark the app does not show
    underline: null,
  },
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
- a component — `hyperlink: Link` renders a hyperlink as `<Link>`, with the props read off the node and the content as `children`;
- either of them with props of the app's own, laid over the node's — `hyperlink: { component: 'a', props: { class: 'link' } }`;
- `null`, which unmaps a name a lower layer maps.

A layer's entry replaces a lower layer's entry whole, props included. An entry of `undefined` is none, so a lower layer's entry applies.

A name no layer maps is unwrapped — its content renders, the element does not — and reported; one a layer unmaps with `null` is unwrapped without a report. An element rendered as a void element, such as `<hr>` or `<img>`, renders no children.

## Attributes and URLs

What a mapping reads off a node is consumer data, so a native element takes only the attributes its tag allows, each a string, a boolean or a finite number; anything else — an event handler, `class`, `style`, `id` — is dropped and reported. The app sets those through an entry's `props`. A component receives every prop its mapping reads, and for a node of the app's own without a mapping function that is its `data`. Only a prop named `href` or `src` among them is checked, never a URL inside another prop such as `data`, so a component names the props it takes rather than spreading them onto an element.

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

A document comes from an editor, and a map can render its elements as anything, so before rendering, the elements the map makes of a document are checked against what a browser would parse back: no block element inside a `<p>` or an inline element, no link, button or form inside one of its own kind, and no list item or description item inside one it would end, unless an element the browser stops its search for an open item at, such as a list or a `<section>`, lies between them (it looks past a `<div>`). A document that fails renders as its text, each block on a line of its own, and is reported, since the server-rendered page would not hydrate otherwise. Tables are not checked. A component is checked as the element its name renders as by default — a `hyperlink: Link` as an `<a>` — and one under a name of the app's own as no element: its own markup is the app's to place, so what it holds is checked where it stands, except that no list item or description item in it ends the element around it.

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
| `node-unmapped` | A node type or a mark whose name no layer maps — a reference the app maps no entry for among them — or one whose mapping gave no name: its content rendered without it. A name a layer unmaps with `null` is not reported. |
| `attribute-dropped` | A prop the element does not take from a document, or a value it does not take. |
| `url-blocked` | An `href` or a `src` — a hyperlink's `data.uri` among them — with a scheme that is not allowed, or one that is no string. |
| `nesting-invalid` | The elements the map makes of the document would not parse back into the same tree: the document rendered as its text. |
| `text-raw` | The document's text is not among the translations under its dotted keys, as any `preprocess` but `'full'` leaves it: it rendered as it is, without the parser. Once per render. |
| `document-missing` | `match` takes the key, and it holds no document the locale renders — none in the locale or its fallback locales, or a string or a document of another structured format before one: what `t()` returns for it rendered as text. |

`locale` is the locale the document was read in, or the one asked for when there is none. A report is made each time the document renders — on the server and again in the browser, and on every change of a prop, the locale or the translations — so a channel that counts should deduplicate. A channel that throws does not stop the render.

## Several formats

[`extension-html`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html), [`extension-markdown`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-markdown), [`extension-slate`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-slate), [`extension-portable-text`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-portable-text) and [`extension-prosemirror`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-prosemirror) add a format to `T` too. With them in the pipe, `T` renders each key with one of the formats:

```ts
import html from '@sveltekit-i18n/extension-html';
import markdown from '@sveltekit-i18n/extension-markdown';
import contentful from '@sveltekit-i18n/extension-contentful';

export const i18n = new I18n({
  ...config,
  extensions: [
    html({ onReport: console.warn }),
    markdown({ onReport: console.warn, match: [/^docs\./] }),
    contentful({ onReport: console.warn }),
  ],
});
```

Here every key that holds a document renders as one, every other key under `docs.` as Markdown, and the rest as HTML.

- **Without `match`, this format takes the keys that hold a document**, in the locale rendered or, where that locale holds neither a string nor a document of another structured format under the key, its fallback locales, and no other. A message of the string formats is a string, which is never a document, so `contentful(…)` may stand anywhere in the pipe, first included.
- **Beside `extension-slate`, `extension-portable-text` and `extension-prosemirror`, each takes the documents of its own shape.** A document this format reads is an object, where Slate's and Portable Text's are lists, and a value that is also a ProseMirror document is ProseMirror's alone, so none of them takes another's. A locale that holds a document another format renders under a key ends this format's search through the fallback locales, as a string does, whether or not the other format is in the pipe.
- **With `match`, it takes the keys `match` names instead**: a string takes a key exactly, a `RegExp` a key it matches from its start, and a predicate `(key, message) => boolean` one it returns `true` for, given what `t()` returns for the key. A key it takes that holds no document renders as text and reports `document-missing`. See [`extension-html`'s README](https://github.com/sveltekit-i18n/extensions/tree/master/extension-html#several-formats) for the matchers, which the formats share.
- **Order.** `T` asks the formats from the one applied last to the first, and the first that takes the key renders it. A key none takes renders with the format applied first.
- **The map.** Each format's `components` option is its own. The `components` prop takes one map of the entries of every format; each format reads the names it renders, so an entry under `code` or `paragraph` applies to this format's node or mark of that name and to another format's alike.
- **Versions.** The packages compose only at versions that do: with one that does not, construction throws.

## Other extensions

An extension whose output is no instance — such as [`extension-stores`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-stores) — goes after this one, and `T` is then at `instance.T`. Put the other way round, `contentful` throws at construction. [`extension-typed-access`](https://github.com/sveltekit-i18n/extensions/tree/master/extension-typed-access) goes before the formats: `[typedAccess, contentful(…), stores]`.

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
      documents: [{ from: '@sveltekit-i18n/extension-contentful' }],
    }),
  ],
};
```

- **List this package in your app's own `dependencies` or `devDependencies`.** Typegen loads the detector inside your app's server, and the main entry imports a Svelte component, which that server compiles only for a package the app's `package.json` names. A package that reaches the app through another one is not enough.
- **Each document becomes one key of `<T>`**, registered beside the schema with the payload of all its text nodes together, and is no key of `t()`; its text nodes stay keys of the schema.
- **The detector reads the shape `<T>` renders by**, so what is typed as a document is what renders as one. Where an object of another kind has that shape, name the documents instead: `documents: [{ from: '@sveltekit-i18n/extension-contentful', options: { keys: ['article', 'legal.terms'] } }]`.
- **Documents need `preprocess: 'full'`**, here as in the render.

See [typegen's README](https://github.com/sveltekit-i18n/typegen#documents) for what it writes and reports.

## With Contentful

A document is data of the catalogue, so a loader delivers it, per locale, beside the strings or in a namespace of its own. Here the entry `about` holds a rich text field, `body`, in each locale of the space; the Content Delivery API returns its fields in the locale a request names, and the entries and assets its references link to under `includes`, which the loader puts in place of each link. An entry and an asset may share an id, so it keys them by type and id, as Contentful's own [`contentful-resolve-response`](https://github.com/contentful/contentful-resolve-response) does:

```ts
import I18n from '@sveltekit-i18n/base';
import contentful from '@sveltekit-i18n/extension-contentful';

const loader = (locale: string) => ({
  locale,
  namespace: 'about',
  loader: async () => {
    const search = new URLSearchParams({ 'sys.id': 'about', locale, include: '1' });
    const response = await fetch(`https://cdn.contentful.com/spaces/${space}/environments/master/entries?${search}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const { items, includes = {} } = await response.json();
    const linked = new Map<string, unknown>([...(includes.Entry ?? []), ...(includes.Asset ?? [])].map((item) => [`${item.sys.type}!${item.sys.id}`, item]));
    const resolve = (node: Record<string, any>): Record<string, any> => ({
      ...node,
      ...(node.data?.target?.sys?.type === 'Link' && { data: { ...node.data, target: linked.get(`${node.data.target.sys.linkType}!${node.data.target.sys.id}`) ?? node.data.target } }),
      ...(node.content && { content: node.content.map(resolve) }),
    });

    return { ...items[0].fields, body: resolve(items[0].fields.body) };
  },
});

export const i18n = new I18n({
  ...config,
  loaders: [loader('en-US'), loader('cs')],
  extensions: [contentful({ onReport: console.warn, components: { 'embedded-asset-block': Asset, 'embedded-entry-block': Entry } })],
});
```

```svelte
<i18n.T key="about.body" />
```

The other fields of the entry land under the key as well, and render with `t()` where they are strings.

## Beside `@contentful/rich-text-html-renderer`

Contentful's own [`@contentful/rich-text-html-renderer`](https://www.npmjs.com/package/@contentful/rich-text-html-renderer) turns a document into an HTML string, which a Svelte app then renders with `{@html}`. This extension renders elements and components instead, sends each text node through the instance's parser, and differs in what it renders by default:

- **Marks.** `bold` and `italic` render as `<strong>` and `<em>`, not `<b>` and `<i>`. Of the marks a text node opens, the one that runs furthest is outermost, and of those that run equally far the first it names, where the renderer puts that one innermost; adjacent text nodes that share a mark render inside one element of it, not each inside its own.
- **Tables.** The rows render inside a `<tbody>`, as a browser parses them, so the server markup hydrates. A cell's `colspan` and `rowspan` of 1 are left out, where the renderer writes them; like it, this extension leaves out one that is no positive whole number.
- **References.** The renderer has defaults for them: an embedded entry or resource as a `<div>` of its content, an embedded asset as an `<img>` of `fields.file.url`, an inline reference or a hyperlink to an entry, an asset or a resource as a `<span>` naming its type and its id or URN. Here none has a default: each renders through the app's entry, which receives the node's `data`, and is reported otherwise.
- **What it does not know.** A node type the renderer does not know renders as nothing, and a mark it does not know is passed over without a word. Here an unknown node type or mark is reported, and its content or its text still renders.
- **URLs.** A hyperlink's `uri` renders only with no scheme or with `http:`, `https:`, `mailto:` or `tel:`; any other is dropped and reported.
- **Whitespace.** A line break in a text node stays a character of the text; there is no `preserveWhitespace` and no `stripEmptyTrailingParagraph`.

## With SvelteKit

Put the extension in the config [`@sveltekit-i18n/base/kit`](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md#sveltekit) wires, and `data.i18n`, `use()` and `get()` carry `T`. With `sveltekit-i18n`, import `defineI18n` from `sveltekit-i18n/kit` instead. The server renders the elements, and the browser hydrates them.

## Limits

- **The document is data of the catalogue.** A loader delivers it as it delivers strings, so a document fetched from a CMS at request time is the loader's to fetch.
- **A custom `preprocess` that renames or drops keys** leaves the text without its keys: it renders raw (`text-raw`).
- **A locale is found by the name its table has**, exactly or without regard to case.
- **A document renders at most 32 elements deep**, counted as it would render by default: each node, the body of a table, and each distinct mark of a text node. A deeper value is no document: `<T>` passes it over for a fallback locale's, and the detector types no key for it.
- **Only the defaults' fields are read.** The other fields of a default node's `data` reach nothing until a `nodes` entry of the app's own reads them.
- **No client.** The extension renders a document; it ships nothing of Contentful, and resolves no reference: a loader does.

## Size

About 18 kB minified, 7 kB gzipped, with what it shares with the other formats included, and no dependency.

## Documentation

- 🌐 [sveltekit-i18n.github.io](https://sveltekit-i18n.github.io) – The documentation site, with a live playground
- 📖 [@sveltekit-i18n/base docs](https://github.com/sveltekit-i18n/base/blob/master/docs/README.md) – The core, and the `extensions` reference
- 📚 [Documentation Index](https://github.com/sveltekit-i18n/lib/tree/master/docs/INDEX.md) – Guides, tutorials and best practices

## Issues

This package is a part of the [sveltekit-i18n](https://github.com/sveltekit-i18n/lib) ecosystem. Please report issues [here](https://github.com/sveltekit-i18n/lib/issues).

## License

[MIT](https://github.com/sveltekit-i18n/extensions/blob/master/extension-contentful/LICENSE)
