// The shape of the artifact a generator writes: a global script, with no
// top-level import or export.

interface TranslationSchema {
  'intro.title': never;
  'intro.greeting': { name: string };
  'intro.welcome.content.0.content.0.value': { name: string };
  'intro.terms.content.0.content.0.value': never;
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
