/**
 * A listing's version: the version the mdstore staff tested, one to three dot-separated whole numbers without
 * leading zeros ("1", "3.1", "3.1.2"). The same format the posted_prompts table checks (is_version in
 * supabase/migrations/20261202000000_add_tested_version.sql), compared the same way: part by part, as numbers.
 */
const version_pattern = /^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){0,2}$/;

export function is_version(value: unknown): value is string {
  return typeof value === "string" && version_pattern.test(value);
}

/**
 * A version from the API or a lockfile. Older servers and lockfiles wrote whole numbers (1, 2…), which read as
 * the same version in text; null when the value is neither.
 */
export function read_version(value: unknown): string | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return String(value);
  return is_version(value) ? value : null;
}

/**
 * Negative when `first` is older, positive when it is newer, 0 when equal. Part by part as numbers, so 3.10 is
 * newer than 3.9; a missing part comes first, so 3.1 is older than 3.1.0 (as in the database).
 */
export function compare_versions(first: string, second: string): number {
  const first_parts = first.split(".").map(Number);
  const second_parts = second.split(".").map(Number);
  const length = Math.max(first_parts.length, second_parts.length);
  for (let index = 0; index < length; index += 1) {
    const a = first_parts[index];
    const b = second_parts[index];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    if (a !== b) return a - b;
  }
  return 0;
}
