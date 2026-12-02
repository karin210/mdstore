import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { TestSetup } from "@/lib/testRuns/testRuns";
import styles from "./TestSetups.module.css";

interface TestSetupsProps {
  /** The agent, model and effort combinations of the live revision's runs that count (summarize_test_runs). */
  setups: TestSetup[];
}

/**
 * The agents, models and effort the mdstore team ran a prompt with in its test runs, one row per combination.
 * Part of the listing's "Tested with" section.
 */
export function TestSetups({ setups }: TestSetupsProps): ReactElement {
  const t = useTranslations("promptDetail.models.setups");

  return (
    // Focusable so keyboard users can scroll the table on narrow screens
    <div className={styles.tableScroll} role="region" aria-labelledby="tested-setups-caption" tabIndex={0}>
      <table className={styles.table}>
        <caption id="tested-setups-caption" className={styles.caption}>
          {t("caption")}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t("agent")}</th>
            <th scope="col">{t("model")}</th>
            <th scope="col">{t("effort")}</th>
          </tr>
        </thead>
        <tbody>
          {setups.map((setup) => (
            <tr key={`${setup.agent} ${setup.model_id} ${setup.effort ?? ""}`}>
              <th scope="row">
                {setup.agent}
                {setup.agent_versions.length > 0 && (
                  <span className={styles.secondary}>
                    {" "}
                    {setup.agent_versions.map((version) => `v${version}`).join(", ")}
                  </span>
                )}
              </th>
              <td>
                {setup.model_name ?? setup.model_id}
                {setup.model_name && <code className={styles.modelId}>{setup.model_id}</code>}
              </td>
              <td>{setup.effort ?? t("noEffort")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
