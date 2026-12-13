<!--
  The render of a format another package adds to `T`: the message as text, in
  an element that names the format.
-->
<script lang="ts">
  import type { I18n } from '@sveltekit-i18n/base';

  const { i18n, options, key, params, locale }: {
    i18n: I18n<any, any, any, any>;
    options: { name: string };
    key: string;
    params?: unknown;
    locale?: string;
  } = $props();
</script>

<span data-format={options.name}>{locale === undefined ? i18n.t(key, params) : i18n.l(locale, key, params)}</span>
