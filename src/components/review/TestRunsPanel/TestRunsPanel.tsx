"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent, type ReactElement } from "react";
import { UsagePerformance } from "@/components/prompt-detail/UsagePerformance/UsagePerformance";
import { FormAlert } from "@/components/shared/FormAlert/FormAlert";
import { SubmitButton } from "@/components/shared/SubmitButton/SubmitButton";
import { summarize_test_runs, type TestRun } from "@/lib/testRuns/testRuns";
import { set_test_runs_included } from "@/server/reviews/actions";
import review_styles from "@/styles/review.module.css";
import styles from "./TestRunsPanel.module.css";

/** How admins publish a version's runs, from the mdstore-tests folder (see docs/testing-procedure.md). A command, so not translated. */
const PUBLISH_COMMAND = String.raw`tools\publish-prompt-test.ps1 -Prompt <prompt-folder> -Version <version>`;

interface TestRunsPanelProps {
  slug: string;
  revision_id: string;
  revision_number: number;
  /** The version the runs were published as; approval makes it the listing's version. */
  version: string | null;
  file_name: string;
  /** The revision file's estimated size once loaded (estimate_context_tokens). */
  static_tokens: number;
  /** The revision's runs, published by the staff with publish-prompt-test. */
  runs: TestRun[];
  /** Admins choose which runs count; authors only read them. */
  can_choose: boolean;
}

/**
 * The Tests tab of a review: the figures the listing will show for this revision (the same block as the
 * listing's "Usage and performance"), and every run the staff published, which admins can leave out.
 */
export function TestRunsPanel({
  slug,
  revision_id,
  revision_number,
  version,
  file_name,
  static_tokens,
  runs,
  can_choose,
}: TestRunsPanelProps): ReactElement {
  const t = useTranslations("review.tests");
  const t_review = useTranslations("review");
  const format = useFormatter();
  const router = useRouter();
  const id = useId();
  const saved_ids = runs.filter((run) => run.included).map((run) => run.id);
  const [chosen, set_chosen] = useState<Set<string>>(() => new Set(saved_ids));
  const [error_message, set_error_message] = useState("");
  const [guidance, set_guidance] = useState("");
  const [is_saving, start_saving] = useTransition();
  const is_changed = chosen.size !== saved_ids.length || saved_ids.some((run_id) => !chosen.has(run_id));

  function toggle(run_id: string, is_chosen: boolean): void {
    const next = new Set(chosen);
    if (is_chosen) next.add(run_id);
    else next.delete(run_id);
    set_chosen(next);
    set_guidance("");
  }

  function save(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    set_error_message("");
    if (!is_changed) {
      set_guidance(t("unchanged"));
      return;
    }
    start_saving(async () => {
      const result = await set_test_runs_included(revision_id, [...chosen], slug);
      if (result.status === "ok") {
        router.refresh();
        return;
      }
      set_error_message(t_review(`errors.${result.error_key}`, { requestId: result.request_id ?? "" }));
    });
  }

  if (runs.length === 0) {
    return (
      <div className={review_styles.card}>
        <h2 className={review_styles.cardTitle}>{t("title", { number: revision_number })}</h2>
        <p className={review_styles.muted}>{t("empty")}</p>
        {can_choose && <p className={review_styles.muted}>{t("commandLead")}</p>}
        {can_choose && (
          <pre className={styles.command}>
            <code>{PUBLISH_COMMAND}</code>
          </pre>
        )}
      </div>
    );
  }

  const table = (
    // Focusable so keyboard users can scroll the table on narrow screens
    <div className={styles.tableScroll} role="region" aria-labelledby={`${id}-caption`} tabIndex={0}>
      <table className={styles.table}>
        <caption id={`${id}-caption`} className={styles.caption}>
          {t("table.caption", { count: runs.length })}
        </caption>
        <thead>
          <tr>
            {can_choose && <th scope="col">{t("table.counts")}</th>}
            <th scope="col">{t("table.test")}</th>
            <th scope="col">{t("table.setup")}</th>
            <th scope="col">{t("table.date")}</th>
            <th scope="col">{t("table.contextGrowth")}</th>
            <th scope="col">{t("table.totalTokens")}</th>
            <th scope="col">{t("table.runTime")}</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id} data-included={can_choose ? chosen.has(run.id) : run.included}>
              {can_choose && (
                <td>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={chosen.has(run.id)}
                    onChange={(event) => toggle(run.id, event.target.checked)}
                    aria-label={t("table.countsLabel", { test: run.test_id })}
                  />
                </td>
              )}
              <th scope="row">
                <code className={styles.testId}>{run.test_id}</code>
                <span className={styles.secondary}>{run.scenario}</span>
                {!can_choose && !run.included && <span className={styles.secondary}>{t("table.leftOut")}</span>}
              </th>
              <td>
                {run.agent}
                {run.agent_version && ` v${run.agent_version}`}
                <span className={styles.secondary}>
                  {run.model_name ?? run.model_id}
                  {run.effort && ` · ${run.effort}`}
                </span>
              </td>
              <td>
                {format.dateTime(new Date(`${run.run_date}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" })}
              </td>
              <td>{format.number(run.net_context_growth)}</td>
              <td>{format.number(run.total_tokens)}</td>
              <td>{t("minutes", { count: run.duration_minutes })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className={styles.panel}>
      <div className={review_styles.card}>
        <p className={review_styles.muted}>{t("lead", { number: revision_number })}</p>
        <p className={review_styles.muted}>
          {version === null ? t("noVersion") : t("version", { number: revision_number, version })}
        </p>
        <UsagePerformance summary={summarize_test_runs(runs)} static_tokens={static_tokens} fileName={file_name} />
      </div>

      {can_choose ? (
        <form className={review_styles.card} noValidate onSubmit={save}>
          <p className={review_styles.muted}>{t("chooseLead")}</p>
          {table}
          <p className={review_styles.muted} aria-live="polite">
            {guidance}
          </p>
          {error_message && <FormAlert tone="error">{error_message}</FormAlert>}
          <div className={review_styles.formActions}>
            <SubmitButton label={t("save")} busyLabel={t("saving")} isBusy={is_saving} />
          </div>
        </form>
      ) : (
        <div className={review_styles.card}>{table}</div>
      )}
    </div>
  );
}
