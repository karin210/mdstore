import { useFormatter, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { TestSummary } from "@/lib/testRuns/testRuns";
import styles from "./UsagePerformance.module.css";

interface UsagePerformanceProps {
  /** What the staff measured on the live revision; null or absent when no run counts yet. */
  summary: TestSummary | null | undefined;
  /** The file's estimated size once loaded (estimate_context_tokens); null while the preview has no file. */
  static_tokens: number | null;
  fileName: string;
}

/**
 * What a prompt costs to run, from the mdstore team's test runs: the file's size, the context it adds and the
 * tokens processed on average, and how long a run takes. The agents, models and effort are under "Tested with"
 * (TestSetups in TestedModels).
 */
export function UsagePerformance({ summary, static_tokens, fileName }: UsagePerformanceProps): ReactElement {
  const t = useTranslations("promptDetail.performance");
  const format = useFormatter();
  const tokens = (count: number) => t("tokens", { count: format.number(count) });
  const minutes = (count: number) => t("minutes", { count });

  return (
    <section id="usage-performance" className={styles.section} aria-labelledby="performance-title">
      <header className={styles.header}>
        <h2 id="performance-title" className={styles.title}>
          {t("title")}
        </h2>
        <p className={styles.note}>
          {summary ? t("note", { fileName, runs: summary.run_count }) : t("empty", { fileName })}
        </p>
      </header>

      <dl className={styles.figures}>
        <div className={styles.figure}>
          <dt>{t("staticSize")}</dt>
          <dd>{static_tokens === null ? "–" : tokens(static_tokens)}</dd>
        </div>
        {summary && (
          <>
            <div className={styles.figure}>
              <dt>{t("contextGrowth")}</dt>
              <dd>{tokens(summary.average_net_context_growth)}</dd>
            </div>
            <div className={styles.figure}>
              <dt>{t("totalTokens")}</dt>
              <dd>{tokens(summary.average_total_tokens)}</dd>
            </div>
            <div className={styles.figure}>
              <dt>{t("runTime")}</dt>
              <dd>
                {t("runTimeValue", {
                  min: minutes(summary.duration.min),
                  average: minutes(summary.duration.average),
                  max: minutes(summary.duration.max),
                })}
              </dd>
            </div>
          </>
        )}
      </dl>
      <p className={styles.note}>{t("figuresNote")}</p>
    </section>
  );
}
