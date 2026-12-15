# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-html` 3.1.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.56.9, typescript 5.9.3.
Dependencies: parse5 8.0.1.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 160,922 B |
| browser bundle, minified and gzipped | 45,885 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, plain text | 16 µs | 15.1 µs to 16.6 µs |
| server render of &lt;T&gt;, inline elements and a payload | 63.2 µs | 59.8 µs to 64.3 µs |
| server render of &lt;T&gt;, a list of 10 items | 146 µs | 145 µs to 148 µs |
| server render of &lt;T&gt;, markup it drops and reports | 26.3 µs | 25.6 µs to 27.2 µs |
| server render of &lt;T&gt; of two formats, inline elements and a payload, matched by key | 47.9 µs | 46.9 µs to 49 µs |
| server render of &lt;T&gt; of two formats, inline elements and a payload, matched by a predicate | 47.4 µs | 46.8 µs to 47.8 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
