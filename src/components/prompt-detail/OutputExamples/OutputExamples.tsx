"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState, type ReactElement } from "react";
import { OutputExampleLightbox } from "@/components/prompt-detail/OutputExampleLightbox/OutputExampleLightbox";
import type { OutputExample } from "@/data/prompts";
import utility_styles from "@/styles/utilities.module.css";
import styles from "./OutputExamples.module.css";

interface OutputExamplesProps {
  examples: OutputExample[];
  fileName: string;
}

/** Slots shown while a listing has no screenshots yet, so the section keeps its final layout. */
const PLACEHOLDER_COUNT = 3;

/**
 * Screenshots of what the prompt produces, each opening full size in OutputExampleLightbox; empty slots until the
 * seller uploads them. A client component for the lightbox's state; PromptListing renders it on the server and,
 * in the upload preview, in the browser.
 */
export function OutputExamples({ examples, fileName }: OutputExamplesProps): ReactElement {
  const t = useTranslations("promptDetail.examples");
  const hasExamples = examples.length > 0;
  const [open_index, set_open_index] = useState<number | null>(null);

  return (
    <section id="output-examples" className={styles.section} aria-labelledby="examples-title">
      <header className={styles.header}>
        <h2 id="examples-title" className={styles.title}>
          {t("title")}
        </h2>
        <p className={styles.note}>{hasExamples ? t("withExamples", { fileName }) : t("comingSoon", { fileName })}</p>
      </header>

      <ul className={styles.grid}>
        {hasExamples
          ? examples.map((example, index) => (
              <li key={example.src}>
                <figure className={styles.figure}>
                  <button
                    type="button"
                    className={`${styles.frame} ${styles.open}`}
                    aria-label={t("open", { number: index + 1 })}
                    aria-haspopup="dialog"
                    onClick={() => set_open_index(index)}
                  >
                    <Image
                      src={example.src}
                      alt={example.alt}
                      fill
                      sizes="(min-width: 60rem) 24rem, 90vw"
                      className={styles.image}
                      // Storage URLs are on another origin (and, locally, a private address the optimizer refuses);
                      // the upload preview shows picked images as blob: URLs, which only the browser can read.
                      unoptimized={!example.src.startsWith("/")}
                    />
                  </button>
                  {example.caption && <figcaption className={styles.caption}>{example.caption}</figcaption>}
                </figure>
              </li>
            ))
          : Array.from({ length: PLACEHOLDER_COUNT }, (_, index) => (
              <li key={index}>
                <figure className={styles.figure}>
                  <div className={styles.frame} data-placeholder="true">
                    <span className={styles.placeholderLabel} aria-hidden="true">
                      {`example-${index + 1}.png`}
                    </span>
                  </div>
                  <figcaption className={styles.caption}>
                    {t("placeholder", { number: index + 1 })}
                    <span className={utility_styles.visuallyHidden}>{t("placeholderHidden")}</span>
                  </figcaption>
                </figure>
              </li>
            ))}
      </ul>

      {hasExamples && (
        <OutputExampleLightbox
          examples={examples}
          open_index={open_index}
          on_navigate={set_open_index}
          on_close={() => set_open_index(null)}
        />
      )}
    </section>
  );
}
