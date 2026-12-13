import type { Measure } from '../../bench/bench.js';

import { check, composed, MATCHES, MESSAGES, setup } from './data.js';

/**
 * A server render of `<i18n.T>`, per kind of message: microseconds per render.
 * The two crafted messages differ in size only, so a parse that is no longer
 * linear shows as a ratio above two between them.
 */
const measure: Measure = ({ record, time }) => {
  check();

  const { reports, ssr } = setup();

  for (const [kind, { renders = 200 }] of Object.entries(MESSAGES)) {
    record(`server render of <T>, ${kind}`, 'time', 'µs', 1_000 * time(() => ssr(kind), { inner: renders }));
    reports.length = 0;
  }

  for (const [way, match] of Object.entries(MATCHES)) {
    const ssr = composed(match);

    if (ssr) record(`server render of <T> of two formats, inline nodes and a payload, ${way}`, 'time', 'µs', 1_000 * time(ssr, { inner: 200 }));
  }
};

export default measure;
