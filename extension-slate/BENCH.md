# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-slate` 3.0.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.56.9, typescript 5.9.3.
Dependencies: none.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 18,047 B |
| browser bundle, minified and gzipped | 6,860 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, a paragraph of plain text | 8.23 µs | 7.05 µs to 8.61 µs |
| server render of &lt;T&gt;, marks, a link and a payload | 17.4 µs | 16.3 µs to 17.9 µs |
| server render of &lt;T&gt;, a list of 10 items | 51.3 µs | 49.4 µs to 55.2 µs |
| server render of &lt;T&gt;, a document it drops from and reports | 7.65 µs | 7.41 µs to 8.93 µs |
| first server render of &lt;T&gt;, a document of 20 elements | 181 µs | 177 µs to 209 µs |
| first server render of &lt;T&gt;, a document of 200 elements | 2,020 µs | 1,980 µs to 2,040 µs |
| server render of &lt;T&gt; of two formats, marks, a link and a payload, taken by its shape | 11.9 µs | 11.8 µs to 12 µs |
| server render of &lt;T&gt; of two formats, marks, a link and a payload, matched by key | 11.6 µs | 11.3 µs to 11.7 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
