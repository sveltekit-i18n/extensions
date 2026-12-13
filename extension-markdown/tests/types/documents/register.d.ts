// The shape of the artifact a generator writes: a global script, with no
// top-level import or export.

interface TranslationSchema {
  'intro.title': never;
  'intro.greeting': { name: string };
  'intro.welcome.0.children.0.text': { name: string };
  'intro.terms.0.children.0.text': never;
}

interface TranslationDocuments {
  'intro.welcome': { name: string };
  'intro.terms': never;
}

declare namespace SvelteKitI18n {
  interface Register {
    schema: TranslationSchema;
    documents: TranslationDocuments;
  }
}
