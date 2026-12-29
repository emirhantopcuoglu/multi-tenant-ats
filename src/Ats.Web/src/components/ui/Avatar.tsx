export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0] ?? '')
    .slice(0, 2)
    .join('')
    .toLocaleUpperCase('tr');
}

/* Initials only; people have no photos. Companies use CompanyLogo. */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      title={name}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-fg"
    >
      {initialsOf(name)}
    </span>
  );
}
