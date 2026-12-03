import { notFound } from "next/navigation";

/**
 * Catch-all for every URL under a locale that no other route matches. The branded 404 lives in
 * ../not-found.tsx; without this route Next.js would show its default 404 for unmatched URLs,
 * because the root layout sits inside the [locale] segment.
 */

/**
 * Every URL here is a 404 (thrown by this page, or by the root layout for an unknown locale), so there is no
 * shell to validate for instant navigation; without this, `next dev` reports "Could not validate `instant`".
 */
export const instant = false;

export default function UnmatchedPage(): never {
  notFound();
}
