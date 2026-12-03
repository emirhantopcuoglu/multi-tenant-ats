import type { TFunction } from 'i18next';

/* Mirrors CoverLetterRules on the server; keep them in sync. Shared by the profile and the apply form. */
export const COVER_LETTER_MIN_LENGTH = 50;
export const COVER_LETTER_MAX_LENGTH = 1000;

/* Half the minimum, so a letter can't be mostly digits or symbols. */
const COVER_LETTER_MIN_LETTERS = 25;

const LETTER = /\p{L}/gu;

/* Control characters other than line breaks and tabs, and format characters such as right-to-left
   overrides, which make the text read differently from what is stored. */
const HIDDEN_CHARACTER = /(?![\t\n\r])\p{Cc}|\p{Cf}/u;

/* Null when a non-empty, trimmed letter is acceptable, otherwise a message saying why it isn't. */
export function coverLetterError(letter: string, t: TFunction): string | null {
  if (letter.length < COVER_LETTER_MIN_LENGTH) {
    return t('validation.minLength', { count: COVER_LETTER_MIN_LENGTH });
  }
  if (letter.length > COVER_LETTER_MAX_LENGTH) {
    return t('validation.maxLength', { count: COVER_LETTER_MAX_LENGTH });
  }
  if ((letter.match(LETTER) ?? []).length < COVER_LETTER_MIN_LETTERS) {
    return t('validation.coverLetterFewLetters');
  }
  if (HIDDEN_CHARACTER.test(letter)) {
    return t('validation.hiddenCharacters');
  }
  return null;
}
