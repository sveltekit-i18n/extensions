# Benchmark

What `npm run bench` measured on `@sveltekit-i18n/extension-markdown` 3.0.0, written by the release that published it. A pull request compares its branch with its base in a comment; this file keeps the figures of each release beside its code.

Node v24.22.3, linux x64; times are medians of 11 processes, each the median of its rounds, and heap held is the median of as many processes again, each giving one reading per row. A spread leaves out a quarter of a row's samples, rounded down, at each end. Sizes include the extension's dependencies and leave out its peers.
It runs on @sveltekit-i18n/base 3.4.1, svelte 5.57.2, typescript 5.9.3.
Dependencies: character-entities 2.0.2.

## Sizes

Bytes of a browser bundle, the dependencies included and the peers left out: the same on every machine.

| Row | Value |
| --- | ---: |
| browser bundle, minified | 41,619 B |
| browser bundle, minified and gzipped | 17,389 B |

## Times

Microseconds and milliseconds, of one machine at one time: compare them only with figures measured beside them.

| Row | Median | Spread |
| --- | ---: | --- |
| server render of &lt;T&gt;, plain text | 5.03 µs | 4.45 µs to 6.4 µs |
| server render of &lt;T&gt;, inline nodes and a payload | 12.8 µs | 12.4 µs to 13.1 µs |
| server render of &lt;T&gt;, 10 paragraphs | 55.8 µs | 55.6 µs to 56.1 µs |
| server render of &lt;T&gt;, nodes it drops and reports | 9.84 µs | 8.91 µs to 10.4 µs |
| server render of &lt;T&gt;, a crafted message of 20,000 characters | 3,310 µs | 3,270 µs to 3,340 µs |
| server render of &lt;T&gt;, a crafted message of 40,000 characters | 7,430 µs | 7,320 µs to 7,440 µs |

## Heap

Bytes of the JavaScript heap an extension holds, the same on every run of one Node version, to a fraction of a byte.

| Row | Median | Spread |
| --- | ---: | --- |
| JS heap held per server render of &lt;T&gt;, over 10,000 renders | 0 B/render | 0 B/render |
