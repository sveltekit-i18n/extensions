# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-markdown` 3.1.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.5.1, svelte 5.57.2, typescript 5.9.3.
Dependencies: character-entities 2.0.2.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 43,515 B |
| browser bundle, minified and gzipped | 18,248 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, plain text | 4.72 µs | 3.63 µs to 4.89 µs |
| server render of &lt;T&gt;, inline nodes and a payload | 10.3 µs | 9.87 µs to 10.5 µs |
| server render of &lt;T&gt;, 10 paragraphs | 42.2 µs | 41.8 µs to 43.9 µs |
| server render of &lt;T&gt;, nodes it drops and reports | 7.06 µs | 6.97 µs to 7.56 µs |
| server render of &lt;T&gt;, a crafted message of 20,000 characters | 2,510 µs | 2,410 µs to 2,640 µs |
| server render of &lt;T&gt;, a crafted message of 40,000 characters | 5,840 µs | 5,690 µs to 6,120 µs |
| server render of &lt;T&gt; of two formats, inline nodes and a payload, matched by key | 10.7 µs | 10.3 µs to 10.9 µs |
| server render of &lt;T&gt; of two formats, inline nodes and a payload, matched by a predicate | 12.1 µs | 11.5 µs to 12.7 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
