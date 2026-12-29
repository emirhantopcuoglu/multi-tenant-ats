export const PASSWORD_MIN_LENGTH = 8;

/* Mirrors ASP.NET Identity's rules, which only company accounts have. */
const REQUIRED_CHARACTERS = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/];

export function hasRequiredCharacters(password: string): boolean {
  return REQUIRED_CHARACTERS.every((pattern) => pattern.test(password));
}
