# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-prosemirror` 3.0.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.56.9, typescript 5.9.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 19,268 B |
| browser bundle, minified and gzipped | 7,259 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 13.1 µs | 12.9 µs to 17.6 µs |
| server render of &lt;T&gt;, marks, a link over three text nodes and a payload | 37.7 µs | 35.7 µs to 44.1 µs |
| server render of &lt;T&gt;, a list of 10 items on two levels | 113 µs | 111 µs to 115 µs |
| server render of &lt;T&gt;, a table of 3 rows of 3 cells | 57 µs | 55.9 µs to 60.8 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 12.1 µs | 11.7 µs to 12.6 µs |
| first server render of &lt;T&gt;, a document of 20 nodes | 502 µs | 452 µs to 542 µs |
| first server render of &lt;T&gt;, a document of 200 nodes | 4,340 µs | 4,310 µs to 4,440 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, taken by its shape | 31.3 µs | 30.7 µs to 31.4 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three text nodes and a payload, matched by key | 30.4 µs | 29.9 µs to 30.6 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
