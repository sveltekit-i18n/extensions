# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-portable-text` 3.0.1, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.24.0, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.6.0, svelte 5.62.0, typescript 6.0.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 19,002 B |
| browser bundle, minified and gzipped | 7,051 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 6.17 µs | 5.94 µs to 6.87 µs |
| server render of &lt;T&gt;, marks, a link over three spans and a payload | 21.2 µs | 19.1 µs to 22.8 µs |
| server render of &lt;T&gt;, a list of 10 items on two levels | 33.5 µs | 32.6 µs to 35 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 10.2 µs | 9.62 µs to 10.7 µs |
| first server render of &lt;T&gt;, a document of 20 blocks | 384 µs | 373 µs to 409 µs |
| first server render of &lt;T&gt;, a document of 200 blocks | 2,920 µs | 2,900 µs to 2,980 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three spans and a payload, taken by its shape | 15.8 µs | 15.6 µs to 16.4 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three spans and a payload, matched by key | 15.1 µs | 14.9 µs to 15.7 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
