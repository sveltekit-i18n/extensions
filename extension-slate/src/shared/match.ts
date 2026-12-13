import type { I18n } from '@sveltekit-i18n/base';

import { asText } from './markup.js';
import type { Match } from './types.js';

/** What of `<T>`'s props names the message it renders. */
export type Message = { key: string; params?: unknown; args?: unknown[] | undefined; locale?: string | undefined };

/** Whether a format renders the message `props` name, on the instance `i18n`. */
export type Takes = (i18n: I18n<any, any, any, any>, props: Message) => boolean;

/**
 * The message `props` name as `t` returns it, or `l` for a `locale`, with the
 * payload as `payload` makes it; a payload that cannot be walked (a getter
 * that throws) is none.
 */
export const messageOf = (i18n: I18n<any, any, any, any>, { key, params, args = [], locale }: Message, payload: (value: unknown) => unknown) => {
  let made: unknown;

  try {
    made = payload(params);
  } catch {
    made = undefined;
  }

  return asText(locale === undefined
    ? (i18n.t as (key: string, ...params: unknown[]) => unknown)(key, made, ...args)
    : (i18n.l as (locale: string, key: string, ...params: unknown[]) => unknown)(locale, key, made, ...args));
};

// A `RegExp` with `g` or `y` tests from its `lastIndex` and moves it, so it is
// tested as a copy of its own, from index 0 each time, as the core reads a
// route: the consumer's pattern is never written to, and `y` stays anchored.
const stateful = (matcher: RegExp) => matcher.global || matcher.sticky;

const own = (matcher: Match) => (matcher instanceof RegExp && stateful(matcher)
  ? new RegExp(matcher.source, matcher.flags)
  : matcher);

const tests = (matcher: RegExp, key: string) => {
  if (stateful(matcher)) matcher.lastIndex = 0;

  return matcher.test(key);
};

/**
 * Whether a format of `match` renders a message, one a matcher takes, or
 * `undefined` without `match`, for a format that takes every message. A string and a `RegExp` read the
 * key alone; a predicate also gets the message, made with `payload` once per
 * call however many predicates read it, and only when one is reached. A
 * predicate takes a message only when it returns `true`, and one that throws
 * takes nothing; an entry that is no matcher throws here.
 */
export const takesOf = (name: string, match: readonly Match[] | undefined, payload: (value: unknown) => unknown): Takes | undefined => {
  if (match === undefined) return undefined;

  const valid = (matcher: unknown): boolean => typeof matcher === 'string' || matcher instanceof RegExp || typeof matcher === 'function';

  if (!Array.isArray(match) || !match.every(valid)) throw new TypeError(`${name}'s \`match\` is a list of strings, \`RegExp\`s and predicates: \`match: ['key', /^prefix\\./, (key, message) => …]\`.`);

  const matchers = match.map(own);

  return (i18n, props) => {
    let message: [string] | undefined;
    const value = () => (message ??= [messageOf(i18n, props, payload)])[0];

    return matchers.some((matcher) => {
      if (typeof matcher === 'string') return matcher === props.key;
      if (matcher instanceof RegExp) return tests(matcher, props.key);

      try {
        return matcher(props.key, value()) === true;
      } catch {
        return false;
      }
    });
  };
};
