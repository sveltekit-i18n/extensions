// A registration of 300 keys and 200 documents for `./cost.ts`, in the shape of
// the artifact a generator writes: a global script.

type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

/** `v…` keys take no payload, `o…` an optional one and `r…` a required one. */
type Probe<N extends string> = {
  [K in N]: K extends `${string}.v${string}` ? never : K extends `${string}.o${string}` ? { name?: string } : { name: string }
};

type Width = Digit;

declare namespace SvelteKitI18n {
  interface Register {
    schema: Probe<`ns.${'v' | 'o' | 'r'}${Width}${Digit}`>;
    documents: Probe<`doc.${'v' | 'r'}${Width}${Digit}`>;
  }
}
