/* Lower case without accents, so "İzmir", "izmir" and "Izmir" are the same. The dotless ı is a letter of
   its own, not an accent. */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('ı', 'i')
    .toLowerCase();
}
