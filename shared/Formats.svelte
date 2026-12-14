<script lang="ts">
  import type { I18n } from '@sveltekit-i18n/base';

  import type { Format } from './component.js';
  import type { Message } from './match.js';

  type Props = Message & { i18n: I18n<any, any, any, any>; formats: readonly Format[]; components?: unknown };

  const { i18n, formats, ...props }: Props = $props();

  // Derived, so the choice follows the key, the locale and the tables.
  const format = $derived.by(() => {
    for (let index = formats.length - 1; index > 0; index -= 1) if (formats[index].takes(i18n, props)) return formats[index];

    return formats[0];
  });
</script>

<format.render {...props} {i18n} options={format.options} />
