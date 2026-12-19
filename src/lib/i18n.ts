/**
 * Lightweight i18n dictionary. UI copy is Romanian for now; components can
 * gradually migrate hardcoded strings to `t(...)` keys for future locales.
 */
export const messages = {
  "feed.tab.forYou": "Pentru tine",
  "feed.tab.following": "Urmărești",
  "feed.composer.placeholder":
    "La ce te gandesti? Folosește #hashtag sau @mention",
  "feed.composer.status.published": "Publicat",
  "feed.composer.status.draft": "Ciornă",
  "feed.composer.status.scheduled": "Programat",
  "feed.composer.emptyError": "Scrie ceva înainte de posta.",
  "feed.composer.scheduleError":
    "Alege o dată și o oră viitoare pentru programare.",
  "feed.composer.draftSaved": "Ciornă salvată în Creator Studio.",
  "feed.composer.scheduled":
    "Postare programată. Va fi publicată automat la ora aleasă.",
  "feed.composer.submit.published": "Posteaza",
  "feed.composer.submit.draft": "Salvează ciorna",
  "feed.composer.submit.scheduled": "Programează",
  "feed.composer.submitting": "Se salvează...",
  "feed.guest.title": "Navighezi ca vizitator",
  "feed.guest.description":
    "Poți vizualiza postările, profilurile și căutarea. Autentifică-te pentru a posta, aprecia, comenta, salva, urmări sau trimite mesaje.",
  "feed.upload.button": "Încarcă poza",
  "feed.upload.more": "Adaugă încă o poză",
  "feed.upload.limit": "Maximum 4 imagini",
  "a11y.skipToContent": "Sari la conținut",
} as const;

export type MessageKey = keyof typeof messages;

export function t(key: MessageKey): string {
  return messages[key];
}
