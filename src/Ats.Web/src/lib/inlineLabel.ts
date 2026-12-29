/* Labels start with a capital for selects; in the middle of a line they shouldn't. */
export function inlineLabel(label: string, language: string): string {
  return label.toLocaleLowerCase(language);
}
