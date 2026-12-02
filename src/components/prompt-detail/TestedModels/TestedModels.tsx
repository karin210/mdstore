import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { TestSetups } from "@/components/prompt-detail/TestSetups/TestSetups";
import type { TestSetup } from "@/lib/testRuns/testRuns";
import styles from "./TestedModels.module.css";

interface TestedModelsProps {
  /** The agents, models and effort of the live revision's runs that count; empty before any. */
  setups: TestSetup[];
  fileName: string;
}

/**
 * What a prompt was tested with: the agents, models and effort of the mdstore team's test runs (published with
 * publish-prompt-test, see docs/test-data.md). A prompt with no run that counts shows a note instead.
 */
export function TestedModels({ setups, fileName }: TestedModelsProps): ReactElement {
  const t = useTranslations("promptDetail.models");

  return (
    <section id="tested-models" className={styles.section} aria-labelledby="models-title">
      <header className={styles.header}>
        <h2 id="models-title" className={styles.title}>
          {t("title")}
        </h2>
        <p className={styles.note}>{setups.length > 0 ? t("note", { fileName }) : t("empty")}</p>
      </header>

      {setups.length > 0 && <TestSetups setups={setups} />}
    </section>
  );
}
