import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";
import { review_href } from "@/components/review/reviewHref/reviewHref";
import { SuggestionCard } from "@/components/review/SuggestionCard/SuggestionCard";
import { Link } from "@/i18n/navigation";
import { build_timeline, get_base_revision } from "@/lib/review/reviewView";
import { get_suggestion_view, revision_file_lines } from "@/lib/review/suggestions";
import type { Review, ReviewComment, Revision } from "@/lib/review/types";
import review_styles from "@/styles/review.module.css";
import styles from "./ReviewTimeline.module.css";

interface ReviewTimelineProps {
  slug: string;
  review: Review;
  is_latest: boolean;
  revisions: Revision[];
  comments: ReviewComment[];
  name_of: (user_id: string | null) => string;
  format_date: (iso: string) => string;
  /** The post's authors, while the review is in progress: they answer suggestions. */
  can_answer: boolean;
}

/** The conversation of one review: revisions pushed, comments (on the review or on a line) and decisions. */
export async function ReviewTimeline({
  slug,
  review,
  is_latest,
  revisions,
  comments,
  name_of,
  format_date,
  can_answer,
}: ReviewTimelineProps): Promise<ReactElement> {
  const t = await getTranslations("review.timeline");
  const items = build_timeline(review, revisions, comments);
  const revisions_by_id = new Map(revisions.map((revision) => [revision.id, revision]));
  const review_number = is_latest ? undefined : review.number;

  return (
    <ol className={review_styles.timeline}>
      {items.map((item) => {
        if (item.kind === "revision") {
          const { revision } = item;
          const applied_count = comments.filter((comment) => comment.applied_revision_id === revision.id).length;
          return (
            <li key={`revision-${revision.id}`} className={review_styles.event} data-kind="revision">
              <p className={review_styles.eventHeader}>
                <strong>{t("revision", { username: name_of(revision.created_by), number: revision.number })}</strong>
                <time dateTime={revision.created_at}>{format_date(revision.created_at)}</time>
              </p>
              {applied_count > 0 && (
                <p className={review_styles.muted}>{t("appliedSuggestions", { count: applied_count })}</p>
              )}
              <p className={styles.eventLinks}>
                <Link href={review_href(slug, { review: review_number, tab: "file", revision: revision.number })}>
                  {t("viewRevision")}
                </Link>
                <Link href={review_href(slug, { review: review_number, tab: "changes", revision: revision.number })}>
                  {t("viewChanges")}
                </Link>
              </p>
            </li>
          );
        }

        const { comment } = item;
        const username = name_of(comment.author_id);
        const suggestion = get_suggestion_view(comment, review, revisions);
        const line_revision = comment.revision_id ? revisions_by_id.get(comment.revision_id) : undefined;
        const is_old_side = comment.line_side === "old";
        // A removed line is quoted from the file the revision replaced (see get_base_revision).
        const quoted_file = line_revision
          ? is_old_side
            ? get_base_revision(line_revision, review, revisions)
            : line_revision
          : null;
        const line_text =
          quoted_file && comment.line_number
            ? (revision_file_lines(quoted_file, comment.file_path)?.[comment.line_number - 1] ?? null)
            : null;
        const heading = comment.decision
          ? t(`decision.${comment.decision}`, { username })
          : suggestion && line_revision
            ? t("suggestion", {
                username,
                count: suggestion.last_line - suggestion.first_line + 1,
                first: suggestion.first_line,
                last: suggestion.last_line,
                number: line_revision.number,
              })
            : line_revision && comment.line_number
              ? t(is_old_side ? "lineCommentOld" : "lineComment", {
                  username,
                  line: comment.line_number,
                  number: line_revision.number,
                })
              : t("comment", { username });

        return (
          <li
            key={`comment-${comment.id}`}
            className={review_styles.event}
            data-kind={comment.decision ? "decision" : "comment"}
            data-decision={comment.decision ?? undefined}
          >
            <p className={review_styles.eventHeader}>
              <strong>{heading}</strong>
              <time dateTime={comment.created_at}>{format_date(comment.created_at)}</time>
            </p>
            {comment.file_path && (
              <p className={review_styles.muted}>
                {t.rich("inFile", {
                  path: comment.file_path,
                  code: (chunks) => <code className={review_styles.fileName}>{chunks}</code>,
                })}
              </p>
            )}
            {!suggestion && line_text !== null && line_text !== undefined && line_revision && (
              <Link
                className={styles.quotedLine}
                data-side={comment.line_side}
                href={review_href(slug, {
                  review: review_number,
                  tab: is_old_side ? "changes" : "file",
                  revision: line_revision.number,
                  file: is_old_side ? undefined : comment.file_path,
                })}
              >
                <span className={styles.lineNumber}>{comment.line_number}</span>
                <code>{line_text || " "}</code>
              </Link>
            )}
            {comment.body && <p className={review_styles.body}>{comment.body}</p>}
            {suggestion && line_revision && (
              <>
                <SuggestionCard
                  review_id={review.id}
                  comment_id={comment.id}
                  view={suggestion}
                  resolved_by={comment.resolved_by ? name_of(comment.resolved_by) : null}
                  can_answer={can_answer}
                />
                <p className={styles.eventLinks}>
                  <Link
                    href={review_href(slug, {
                      review: review_number,
                      tab: "file",
                      revision: line_revision.number,
                      file: comment.file_path,
                    })}
                  >
                    {t("viewRevision")}
                  </Link>
                </p>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}
