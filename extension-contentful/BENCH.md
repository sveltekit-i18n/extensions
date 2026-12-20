# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-contentful` 3.0.1, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.24.0, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.6.0, svelte 5.62.0, typescript 6.0.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 18,846 B |
| browser bundle, minified and gzipped | 7,001 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 7.47 µs | 7.11 µs to 7.86 µs |
| server render of &lt;T&gt;, marks, a link over three text nodes and a payload | 23.4 µs | 21.6 µs to 24.8 µs |
| server render of &lt;T&gt;, a list of 10 items on two levels | 49.8 µs | 49.6 µs to 50.3 µs |
| server render of &lt;T&gt;, a table of 3 rows of 3 cells | 32 µs | 31.8 µs to 32.6 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 9.72 µs | 9.39 µs to 10.8 µs |
| first server render of &lt;T&gt;, a document of 20 nodes | 523 µs | 495 µs to 534 µs |
| first server render of &lt;T&gt;, a document of 200 nodes | 3,170 µs | 3,140 µs to 3,210 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, taken by its shape | 18.1 µs | 17.9 µs to 18.3 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, matched by key | 17.2 µs | 17.1 µs to 17.3 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
