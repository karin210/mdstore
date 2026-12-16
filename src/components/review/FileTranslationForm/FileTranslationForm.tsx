"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ChangeEvent, type FormEvent, type ReactElement } from "react";
import { FormAlert } from "@/components/shared/FormAlert/FormAlert";
import { SubmitButton } from "@/components/shared/SubmitButton/SubmitButton";
import { routing, type Locale } from "@/i18n/routing";
import type { FileTranslations } from "@/lib/translations/fileTranslations";
import { MAX_FILE_BYTES } from "@/lib/validation/promptPost";
import { save_file_translation, type ReviewActionResult } from "@/server/reviews/actions";
import review_styles from "@/styles/review.module.css";
import form_styles from "@/styles/form.module.css";
import styles from "./FileTranslationForm.module.css";

interface FileTranslationFormProps {
  revision_id: string;
  slug: string;
  file_name: string;
  /** The extra file it translates (src/lib/listingFiles.ts); null for the main file. */
  path: string | null;
  /** This revision's saved translations of that file. */
  translations: FileTranslations;
}

/**
 * An admin adds, replaces or removes the translation of one of a revision's files (the main file or an extra file)
 * into a site language, pasted or loaded from a .md file. The listing page shows it to readers in that language
 * once the revision is live.
 */
export function FileTranslationForm({
  revision_id,
  slug,
  file_name,
  path,
  translations,
}: FileTranslationFormProps): ReactElement {
  const t = useTranslations("review");
  const ui_locale = useLocale();
  const router = useRouter();
  const id = useId();
  const language_names = new Intl.DisplayNames([ui_locale], { type: "language" });
  const language_name = (locale: Locale): string => language_names.of(locale) ?? locale;
  const saved_locales = routing.locales.filter((locale) => translations[locale] !== undefined);

  // Admins usually translate into the language they aren't reading the site in.
  const [locale, set_locale] = useState<Locale>(
    saved_locales[0] ?? routing.locales.find((candidate) => candidate !== ui_locale) ?? routing.defaultLocale,
  );
  const [drafts, set_drafts] = useState<FileTranslations>(translations);
  const [guidance, set_guidance] = useState("");
  const [result_message, set_result_message] = useState("");
  const [error_message, set_error_message] = useState("");
  const [is_sending, start_sending] = useTransition();
  const draft = drafts[locale] ?? "";
  const content_id = `${id}-content`;

  function set_draft(value: string): void {
    set_drafts((current) => ({ ...current, [locale]: value }));
    set_guidance("");
    set_result_message("");
  }

  async function load_file(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error("too large");
      set_draft(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
    } catch {
      set_guidance(t("fileTranslation.loadError"));
    }
  }

  function send(content: string, done_message: string): void {
    set_error_message("");
    set_result_message("");
    start_sending(async () => {
      const result: ReviewActionResult = await save_file_translation(revision_id, locale, content, slug, path);
      if (result.status === "ok") {
        set_result_message(done_message);
        router.refresh();
        return;
      }
      set_error_message(t(`errors.${result.error_key}`, { requestId: result.request_id ?? "" }));
    });
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (draft.trim() === "") {
      set_guidance(t("fileTranslation.required"));
      document.getElementById(content_id)?.focus();
      return;
    }
    if (draft.length > MAX_FILE_BYTES) {
      set_guidance(t("fileTranslation.tooLong"));
      document.getElementById(content_id)?.focus();
      return;
    }
    send(draft, t("fileTranslation.savedResult"));
  }

  function remove(): void {
    set_drafts((current) => ({ ...current, [locale]: "" }));
    set_guidance("");
    send("", t("fileTranslation.removedResult"));
  }

  return (
    <form className={review_styles.card} noValidate onSubmit={submit} aria-labelledby={`${id}-title`}>
      <header className={styles.header}>
        <h2 id={`${id}-title`} className={review_styles.cardTitle}>
          {t("fileTranslation.title")}
        </h2>
        <p className={review_styles.muted}>{t("fileTranslation.lead", { fileName: file_name })}</p>
        <p className={review_styles.muted}>
          {saved_locales.length > 0
            ? t("fileTranslation.saved", { languages: saved_locales.map(language_name).join(", ") })
            : t("fileTranslation.none")}
        </p>
      </header>

      <div className={form_styles.field}>
        <label htmlFor={`${id}-language`} className={form_styles.label}>
          {t("fileTranslation.language")}
        </label>
        <select
          id={`${id}-language`}
          className={`${form_styles.input} ${styles.language}`}
          value={locale}
          onChange={(event) => {
            set_locale(event.target.value as Locale);
            set_guidance("");
            set_result_message("");
          }}
        >
          {routing.locales.map((option) => (
            <option key={option} value={option}>
              {language_name(option)}
            </option>
          ))}
        </select>
      </div>

      <div className={form_styles.field}>
        <label htmlFor={content_id} className={form_styles.label}>
          {t("fileTranslation.content")}
        </label>
        <textarea
          id={content_id}
          className={`${form_styles.input} ${styles.content}`}
          rows={14}
          spellCheck={false}
          value={draft}
          aria-invalid={guidance !== ""}
          aria-describedby={`${id}-hint ${id}-guidance`}
          onChange={(event) => set_draft(event.target.value)}
        />
        <p id={`${id}-hint`} className={form_styles.hint}>
          {t("fileTranslation.contentHint")}
        </p>
        <p id={`${id}-guidance`} className={form_styles.guidance} aria-live="polite" hidden={guidance === ""}>
          {guidance}
        </p>
        <label className={styles.load}>
          <input type="file" accept=".md,.markdown,text/markdown,text/plain" onChange={load_file} />
          <span className={review_styles.textButton}>{t("fileTranslation.load")}</span>
        </label>
      </div>

      {error_message && <FormAlert tone="error">{error_message}</FormAlert>}
      <div className={review_styles.formActions}>
        <SubmitButton label={t("fileTranslation.save")} busyLabel={t("fileTranslation.busy")} isBusy={is_sending} />
        {translations[locale] !== undefined && (
          <button type="button" className={review_styles.textButton} disabled={is_sending} onClick={remove}>
            {t("fileTranslation.remove", { language: language_name(locale) })}
          </button>
        )}
        <p className={styles.result} role="status">
          {result_message}
        </p>
      </div>
    </form>
  );
}
