/**
 * For tests: every plain string in a messages column, with its path, so a test
 * can say the English column holds English (no Cyrillic left behind) and no
 * word is empty. Functions are skipped; a test calls the ones it cares about.
 */
export function messageStrings(column: unknown, path = ""): [string, string][] {
  if (typeof column === "string") return [[path, column]];
  if (!column || typeof column !== "object") return [];
  return Object.entries(column).flatMap(([key, value]) => messageStrings(value, path ? `${path}.${key}` : key));
}

export const cyrillic = /[А-Яа-яЁё]/;
