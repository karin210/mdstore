import { getTranslations } from "next-intl/server";
import { Fragment, type ReactElement } from "react";
import { DiffTable } from "@/components/review/DiffTable/DiffTable";
import type { LineComment } from "@/components/review/LineThread/LineThread";
import { count_hidden_after, diff_lines, group_into_hunks } from "@/lib/review/diffLines";
import { list_listing_files, read_extra_files, type NamedListingFile } from "@/lib/listingFiles";
import { diff_listing_fields, get_base_revision } from "@/lib/review/reviewView";
import type { Review, Revision } from "@/lib/review/types";
import { splitFileLines } from "@/lib/splitFileLines";
import review_styles from "@/styles/review.module.css";
import styles from "./RevisionChanges.module.css";

interface RevisionChangesProps {
  revision: Revision;
  review: Review;
  revisions: Revision[];
  /** The revision's line comments, on both sides and in every file. */
  comments: LineComment[];
  /** Authors and admins of a review in progress who have a username. */
  can_comment: boolean;
  /** The post's authors, while the review is in progress: they answer suggestions. */
  can_answer: boolean;
}

/** One file as it changed: in both revisions, only in the new one (added) or only in the old one (removed). */
interface FileChange {
  path: string | null;
  name: string;
  status: "changed" | "added" | "removed";
  before: string[];
  after: string[];
}

function files_of(revision: Revision): NamedListingFile[] {
  return list_listing_files(revision.file_name, revision.content, read_extra_files(revision.extra_files));
}

/**
 * The files a revision changed, compared with `base` (or with nothing, for a post's first revision): the main file
 * first, whatever its name, then the extra files by path. Files that didn't change are left out.
 */
function changed_files(revision: Revision, base: Revision | null): { changes: FileChange[]; unchanged: string[] } {
  const after = files_of(revision);
  const before = base ? files_of(base) : [];
  const key = (file: NamedListingFile): string => file.path ?? "";
  const before_by_key = new Map(before.map((file) => [key(file), file]));
  const after_keys = new Set(after.map(key));
  const changes: FileChange[] = [];
  const unchanged: string[] = [];

  for (const file of after) {
    const previous = before_by_key.get(key(file));
    if (previous && previous.content === file.content) {
      unchanged.push(file.name);
      continue;
    }
    changes.push({
      path: file.path,
      name: file.name,
      // On a post's first revision every file is new; later, only an extra file can be (the main file always has
      // its counterpart, whatever its name).
      status: previous || !base ? "changed" : "added",
      before: previous ? splitFileLines(previous.content) : [],
      after: splitFileLines(file.content),
    });
  }
  for (const file of before) {
    if (after_keys.has(key(file))) continue;
    changes.push({
      path: file.path,
      name: file.name,
      status: "removed",
      before: splitFileLines(file.content),
      after: [],
    });
  }
  return { changes, unchanged };
}

/**
 * What a revision changed: the listing fields that differ, then each file that changed as a unified diff with a few
 * unchanged lines around each change, where reviewers comment on lines as in a pull request. Compared with the
 * previous revision of the review, or with the live version for the first revision of a proposed change.
 */
export async function RevisionChanges({
  revision,
  review,
  revisions,
  comments,
  can_comment,
  can_answer,
}: RevisionChangesProps): Promise<ReactElement> {
  const t = await getTranslations("review");
  const base = get_base_revision(revision, review, revisions);
  const base_is_live = base !== null && base.review_id !== review.id;
  const field_changes = base ? diff_listing_fields(base, revision) : [];
  const { changes, unchanged } = changed_files(revision, base);

  return (
    <div className={styles.changes}>
      <p className={review_styles.muted}>
        {base === null
          ? t("changes.against.none", { number: revision.number })
          : t(base_is_live ? "changes.against.live" : "changes.against.previous", {
              number: revision.number,
              base: base.number,
            })}
      </p>

      {base && (
        <section className={review_styles.card} aria-labelledby="changes-fields-title">
          <h2 id="changes-fields-title" className={review_styles.cardTitle}>
            {t("changes.fieldsTitle")}
          </h2>
          {field_changes.length === 0 ? (
            <p className={review_styles.muted}>{t("changes.noFieldChanges")}</p>
          ) : (
            <dl className={styles.fieldChanges}>
              {field_changes.map((change) => (
                <Fragment key={change.field}>
                  <dt>{t(`file.fields.${change.field}`)}</dt>
                  <dd>
                    <p className={styles.fieldBefore}>
                      <span className={styles.fieldLabel}>{t("changes.before")}</span>
                      {change.before}
                    </p>
                    <p className={styles.fieldAfter}>
                      <span className={styles.fieldLabel}>{t("changes.after")}</span>
                      {change.after}
                    </p>
                  </dd>
                </Fragment>
              ))}
            </dl>
          )}
        </section>
      )}

      {changes.length === 0 && (
        <section className={review_styles.card} aria-labelledby="changes-file-title">
          <h2 id="changes-file-title" className={review_styles.cardTitle}>
            {t("changes.fileTitle")} <code className={review_styles.fileName}>{revision.file_name}</code>
          </h2>
          <p className={review_styles.muted}>{t("changes.noFileChanges")}</p>
        </section>
      )}

      {changes.map((change, index) => {
        const lines = diff_lines(change.before, change.after);
        // Unchanged lines with comments stay visible, so no thread hides in a collapsed stretch.
        const file_comments = comments.filter((comment) => comment.file_path === change.path);
        const commented_new_lines = new Set(
          file_comments.filter((comment) => comment.side === "new").map((comment) => comment.line_number),
        );
        const hunks = group_into_hunks(
          lines,
          3,
          (line) => line.kind === "same" && commented_new_lines.has(line.new_number),
        );
        const added = lines.filter((line) => line.kind === "added").length;
        const removed = lines.filter((line) => line.kind === "removed").length;
        const title_id = `changes-file-${index}-title`;
        return (
          <section key={change.path ?? ""} className={review_styles.card} aria-labelledby={title_id}>
            <h2 id={title_id} className={review_styles.cardTitle}>
              {t("changes.fileTitle")} <code className={review_styles.fileName}>{change.name}</code>
              {change.status !== "changed" && (
                <span className={styles.fileStatus} data-status={change.status}>
                  {t(`changes.fileStatus.${change.status}`)}
                </span>
              )}
            </h2>
            <p className={review_styles.muted}>{t("changes.summary", { added, removed })}</p>
            {can_comment && <p className={review_styles.muted}>{t("changes.lineHelp")}</p>}
            <DiffTable
              review_id={review.id}
              revision_id={revision.id}
              file_path={change.path}
              hunks={hunks}
              hidden_after={count_hidden_after(lines, hunks)}
              comments={file_comments}
              can_comment={can_comment}
              can_answer={can_answer}
              file_lines={change.after}
              label={change.name}
            />
          </section>
        );
      })}

      {unchanged.length > 0 && changes.length > 0 && (
        <p className={review_styles.muted}>
          {t("changes.unchangedFiles", { count: unchanged.length, files: unchanged.join(", ") })}
        </p>
      )}
    </div>
  );
}
