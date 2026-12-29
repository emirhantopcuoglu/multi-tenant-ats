/* Mirrors the backend's slug rules (Turkish letters folded to ASCII), so the preview matches what
   is stored. */
const turkishMap: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
};

/* Keeps a hyphen at the end, otherwise nobody could type the next word. */
export function slugifyWhileTyping(value: string): string {
  return (
    value
      // Lower-casing İ gives two characters, and the second one would become a hyphen.
      .replace(/İ/g, 'i')
      .toLowerCase()
      .replace(/[ışğüöç]/g, (char) => turkishMap[char] ?? char)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-/, '')
  );
}

export function slugify(value: string): string {
  return slugifyWhileTyping(value).replace(/-$/, '');
}
