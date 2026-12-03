import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";
import { TranslateAgainButton } from "@/components/prompt-detail/TranslateAgainButton/TranslateAgainButton";
import { Link } from "@/i18n/navigation";
import { get_review_access, visitor_is_admin } from "@/server/reviews/reviewData";
import styles from "./AuthorBar.module.css";

/**
 * On a live posted prompt, a bar for its authors and the admins that leads to its review, plus, for admins,
 * a button that translates the listing again (docs/translations.md). Reads the session, so it renders inside
 * its own <Suspense>: the rest of the page stays cacheable.
 */
export async function AuthorBar({ slug }: { slug: string }): Promise<ReactElement | null> {
  const access = await get_review_access(slug);
  if (!access) return null;
  const t = await getTranslations("promptDetail.authorBar");
  // An admin can also be an author of the post; the button follows the role, not the bar's message.
  const is_admin = access === "admin" || (await visitor_is_admin());

  return (
    <p className={styles.bar}>
      <span>{t(access)}</span>
      <span className={styles.actions}>
        {is_admin && <TranslateAgainButton slug={slug} />}
        <Link className={styles.link} href={`/prompts/${slug}/review`}>
          {t("action")}
        </Link>
      </span>
    </p>
  );
}
