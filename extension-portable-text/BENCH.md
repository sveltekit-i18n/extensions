# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-portable-text` 3.0.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.56.9, typescript 5.9.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 18,672 B |
| browser bundle, minified and gzipped | 7,047 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 8.97 µs | 8.11 µs to 9.93 µs |
| server render of &lt;T&gt;, marks, a link over three spans and a payload | 23.4 µs | 21.9 µs to 25.2 µs |
| server render of &lt;T&gt;, a list of 10 items on two levels | 57.9 µs | 56.6 µs to 58.9 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 8.07 µs | 7.93 µs to 8.27 µs |
| first server render of &lt;T&gt;, a document of 20 blocks | 278 µs | 253 µs to 343 µs |
| first server render of &lt;T&gt;, a document of 200 blocks | 3,010 µs | 3,000 µs to 3,040 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three spans and a payload, taken by its shape | 17.4 µs | 17.4 µs to 17.5 µs |
| server render of &lt;T&gt; of two formats, marks, a link over three spans and a payload, matched by key | 16.9 µs | 16.8 µs to 17 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
