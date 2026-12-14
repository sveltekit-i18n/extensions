<script lang="ts" module>
  // A tree is read once per format and options for as long as the instance
  // holds it: a table is replaced whole when it changes.
  const read = new WeakMap<object, WeakMap<Settings, Piece[]>>();

  const piecesOf = (tree: object, structure: Structure, stated: Settings) => {
    const known = read.get(tree) ?? new WeakMap<Settings, Piece[]>();
    const pieces = known.get(stated) ?? (structure.merges ? arrange(structure.read(tree, stated), [structure.marks, stated.marks]) : structure.read(tree, stated));

    read.set(tree, known.set(stated, pieces));

    return pieces;
  };
</script>

<script lang="ts">
  import type { I18n } from '@sveltekit-i18n/base';
  import { untrack } from 'svelte';

  import { messageOf } from '../shared/match.js';
  import type { Takes } from '../shared/match.js';
  import Parts from '../shared/Parts.svelte';
  import { names, resolve } from '../shared/resolve.js';
  import type { Layer } from '../shared/types.js';
  import { own } from './find.js';
  import type { Find } from './find.js';
  import { arrange, build, nests, textOf } from './render.js';
  import type { Instead } from './render.js';
  import type { Piece, Report, Settings, Structure } from './types.js';

  type Props = {
    i18n: I18n<any, any, any, any>;
    options: { stated: Settings; routed: Takes | undefined; structure: Structure; find: Find };
    key: string;
    params?: unknown;
    args?: unknown[];
    locale?: string;
    components?: Layer;
  };

  const { i18n, options, key, params, args = [], locale, components }: Props = $props();
  const { stated, routed, structure, find } = $derived(options);

  const found = $derived(find(i18n, key, locale));

  // A report channel is app code: a throwing one must not take a render down,
  // and one that reads or writes state must not tie the render to that state.
  const report = (entry: Omit<Report, 'key' | 'locale'>) => untrack(() => {
    try {
      stated.onReport?.({ key, locale: found?.locale ?? locale ?? i18n.locale, ...entry });
    } catch {
      return;
    }
  });

  const lookup = (name: string, custom: boolean, instead?: Instead) => {
    const resolved = resolve(name, [custom ? undefined : structure.components, stated.components, components]);
    // `null` unmaps a name on purpose: nothing to report.
    const named = [stated.components, components].some((layer) => names(layer, name));

    if (resolved !== undefined || named) return resolved;

    const replaced = instead?.lookup();

    report({
      code: 'node-unmapped',
      node: name,
      message: replaced === undefined
        ? `'${name}' in the document for key '${key}' is not mapped; its content was rendered without it.`
        : `'${name}' in the document for key '${key}' is not mapped; it was rendered as '${instead?.name}'.`,
    });

    return replaced;
  };

  const rendered = $derived.by(() => {
    if (found === undefined) {
      if (routed?.(i18n, { key, params, args, locale })) {
        report({
          code: 'document-missing',
          message: `Key '${key}' holds no document the locale renders; what \`t\` returns for it was rendered as text.`,
        });
      }

      return [messageOf(i18n, { key, params, args, locale }, (value) => value)];
    }

    const table: unknown = own(i18n.translations, found.locale);
    let raw = false;

    const nodes = build(piecesOf(found.tree, structure, stated), {
      elements: [structure.elements, stated.elements],
      marks: [structure.marks, stated.marks],
      merges: structure.merges,
      lookup,
      text: (path, text) => {
        const leaf = `${key}.${path}`;

        if (own(table, leaf) !== text) {
          raw = true;

          return text;
        }

        return messageOf(i18n, { key: leaf, params, args, locale: found.locale }, (value) => value);
      },
      drop: (dropped) => {
        const node = dropped.node === undefined ? 'An element without a type' : `'${dropped.node}'`;

        switch (dropped.code) {
          case 'url-blocked':
            return report({ ...dropped, message: `The URL in '${dropped.attribute}' of ${node} in the document for key '${key}' has a scheme that is not allowed; it was dropped.` });
          case 'attribute-dropped':
            return report({ ...dropped, message: `'${dropped.attribute}' of ${node} in the document for key '${key}' is no attribute its element takes from a translation, or its value is not one it takes; it was dropped.` });
          default:
            return report({ ...dropped, message: `${node} in the document for key '${key}' has no mapping that names what it renders as; its content was rendered without it.` });
        }
      },
    });

    if (raw) {
      report({
        code: 'text-raw',
        message: `The text of the document for key '${key}' is not among the translations under its dotted keys, as \`preprocess: 'full'\` leaves it; it was rendered as it is, without the parser.`,
      });
    }

    if (nests(nodes, structure.components)) return nodes;

    report({
      code: 'nesting-invalid',
      message: `The elements of the document for key '${key}', as the map renders them, would not parse back into the same tree; it was rendered as text.`,
    });

    return [textOf(nodes, structure.components)];
  });
</script>

<Parts nodes={rendered} />
