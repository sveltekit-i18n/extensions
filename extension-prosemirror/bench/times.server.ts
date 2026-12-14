import type { Measure } from '../../bench/bench.js';

import { check, composed, DOCUMENTS, first, FIRST, ROUTES, setup, SIZES } from './data.js';

/**
 * A server render of `<i18n.T>`, per kind of document, and the first one of a
 * document at two sizes: microseconds per render.
 */
const measure: Measure = ({ record, time }) => {
  check();

  const { reports, ssr } = setup();

  for (const kind of Object.keys(DOCUMENTS)) {
    record(`server render of <T>, ${kind}`, 'time', 'µs', 1_000 * time(() => ssr(kind), { inner: 200 }));
    reports.length = 0;
  }

  for (const size of SIZES) {
    record(`first server render of <T>, a document of ${size} nodes`, 'time', 'µs', 1_000 * time(first(size), FIRST));
  }

  for (const [way, match] of Object.entries(ROUTES)) {
    record(`server render of <T> of two formats, marks, a link over three text nodes and a payload, ${way}`, 'time', 'µs', 1_000 * time(composed(match), { inner: 200 }));
  }
};

export default measure;
