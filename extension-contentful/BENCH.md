# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-contentful` 3.0.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.56.9, typescript 5.9.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 18,548 B |
| browser bundle, minified and gzipped | 6,998 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 8.13 µs | 7.03 µs to 9.46 µs |
| server render of &lt;T&gt;, marks, a link over three text nodes and a payload | 23.7 µs | 22.2 µs to 24.9 µs |
| server render of &lt;T&gt;, a list of 10 items on two levels | 71.7 µs | 68.5 µs to 75.4 µs |
| server render of &lt;T&gt;, a table of 3 rows of 3 cells | 34.8 µs | 33.9 µs to 35 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 6.74 µs | 6.49 µs to 6.96 µs |
| first server render of &lt;T&gt;, a document of 20 nodes | 248 µs | 239 µs to 306 µs |
| first server render of &lt;T&gt;, a document of 200 nodes | 2,630 µs | 2,570 µs to 2,710 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, taken by its shape | 15.3 µs | 15.1 µs to 15.6 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, matched by key | 14.7 µs | 14.6 µs to 14.8 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
