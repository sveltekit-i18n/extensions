# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-html` 3.1.1, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.24.0, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.6.0, svelte 5.62.0, typescript 6.0.3.
Dependencies: parse5 8.1.1.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 175,345 B |
| browser bundle, minified and gzipped | 47,633 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, plain text | 8.59 µs | 8.43 µs to 8.72 µs |
| server render of &lt;T&gt;, inline elements and a payload | 25.9 µs | 25.1 µs to 27.7 µs |
| server render of &lt;T&gt;, a list of 10 items | 67.8 µs | 67.3 µs to 68.1 µs |
| server render of &lt;T&gt;, markup it drops and reports | 12.5 µs | 12.2 µs to 12.7 µs |
| server render of &lt;T&gt; of two formats, inline elements and a payload, matched by key | 19.8 µs | 19.6 µs to 19.9 µs |
| server render of &lt;T&gt; of two formats, inline elements and a payload, matched by a predicate | 20.8 µs | 20.6 µs to 20.9 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
