"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactElement } from "react";
import { translate_listing_again } from "@/server/translations/actions";
import type { TranslationOutcome } from "@/server/translations/refreshListingTranslation";
import styles from "./TranslateAgainButton.module.css";

/**
 * Admins only (AuthorBar decides): translates the live listing again, for posts approved before translations
 * existed or after a failed run. The page refreshes with the new translation when it works.
 */
export function TranslateAgainButton({ slug }: { slug: string }): ReactElement {
  const t = useTranslations("promptDetail.translation");
  const [outcome, set_outcome] = useState<TranslationOutcome | null>(null);
  const [is_pending, start_transition] = useTransition();

  function translate(): void {
    set_outcome(null);
    start_transition(async () => set_outcome(await translate_listing_again(slug)));
  }

  return (
    <span className={styles.control}>
      <button type="button" className={styles.button} onClick={translate} disabled={is_pending}>
        {is_pending ? t("busy") : t("again")}
      </button>
      <span className={styles.status} role="status" data-outcome={outcome ?? undefined}>
        {outcome && t(`results.${outcome}`)}
      </span>
    </span>
  );
}
