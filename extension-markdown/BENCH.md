# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-markdown` 3.1.1, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.24.0, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.6.0, svelte 5.62.0, typescript 6.0.3.
Dependencies: character-entities 2.0.2.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 43,519 B |
| browser bundle, minified and gzipped | 18,238 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, plain text | 9.11 µs | 5.41 µs to 9.31 µs |
| server render of &lt;T&gt;, inline nodes and a payload | 18.9 µs | 18.3 µs to 19.3 µs |
| server render of &lt;T&gt;, 10 paragraphs | 63 µs | 62.4 µs to 64.1 µs |
| server render of &lt;T&gt;, nodes it drops and reports | 11.7 µs | 10.5 µs to 14.1 µs |
| server render of &lt;T&gt;, a crafted message of 20,000 characters | 4,780 µs | 4,720 µs to 4,810 µs |
| server render of &lt;T&gt;, a crafted message of 40,000 characters | 10,300 µs | 10,300 µs to 10,400 µs |
| server render of &lt;T&gt; of two formats, inline nodes and a payload, matched by key | 22.4 µs | 21.7 µs to 23.1 µs |
| server render of &lt;T&gt; of two formats, inline nodes and a payload, matched by a predicate | 23 µs | 22.5 µs to 23.5 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
