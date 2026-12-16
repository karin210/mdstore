import { getFormatter, getTranslations } from "next-intl/server";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PickUsernameForm } from "@/components/shared/PickUsernameForm/PickUsernameForm";
import { AuthorsPanel } from "@/components/review/AuthorsPanel/AuthorsPanel";
import { CommentForm } from "@/components/review/CommentForm/CommentForm";
import { DecisionForm } from "@/components/review/DecisionForm/DecisionForm";
import { FileTranslationForm } from "@/components/review/FileTranslationForm/FileTranslationForm";
import type { LineComment } from "@/components/review/LineThread/LineThread";
import { review_href, REVIEW_TABS, type ReviewTab } from "@/components/review/reviewHref/reviewHref";
import { RevisionChanges } from "@/components/review/RevisionChanges/RevisionChanges";
import { RevisionFile } from "@/components/review/RevisionFile/RevisionFile";
import { SuggestionBatch, type BatchSuggestion } from "@/components/review/SuggestionBatch/SuggestionBatch";
import { TestRunsPanel } from "@/components/review/TestRunsPanel/TestRunsPanel";
import { ReviewTimeline } from "@/components/review/ReviewTimeline/ReviewTimeline";
import { WithdrawButton } from "@/components/review/WithdrawButton/WithdrawButton";
import { PostPromptForm } from "@/components/upload/PostPromptForm/PostPromptForm";
import { to_tested_models } from "@/data/aiModels";
import { estimate_context_tokens } from "@/lib/estimateContextTokens";
import { Link } from "@/i18n/navigation";
import { list_listing_files, read_extra_files } from "@/lib/listingFiles";
import { output_example_url } from "@/lib/outputExamples";
import { get_review_revisions } from "@/lib/review/reviewView";
import { get_suggestion_view } from "@/lib/review/suggestions";
import { is_review_active, type Review, type Revision } from "@/lib/review/types";
import { splitFileLines } from "@/lib/splitFileLines";
import { extra_file_translations_of, read_file_translations } from "@/lib/translations/fileTranslations";
import { get_review_page } from "@/server/reviews/reviewData";
import review_page_styles from "@/styles/reviewPage.module.css";
import review_styles from "@/styles/review.module.css";
import section_styles from "@/styles/section.module.css";
import styles from "./ReviewBody.module.css";

interface ReviewBodyProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function read_number(value: string | string[] | undefined): number | undefined {
  const number = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
}

function read_text(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function read_tab(value: string | string[] | undefined): ReviewTab {
  const tab = Array.isArray(value) ? value[0] : value;
  return (REVIEW_TABS as readonly string[]).includes(tab ?? "") ? (tab as ReviewTab) : "conversation";
}

/** Everything on /prompts/[slug]/review that depends on the URL and the visitor's session. */
export async function ReviewBody({ params, searchParams }: ReviewBodyProps): Promise<ReactElement> {
  const { slug } = await params;
  const query = await searchParams;
  const data = await get_review_page(slug);
  if (!data) notFound();

  const t = await getTranslations("review");
  const format = await getFormatter();
  const format_date = (iso: string): string =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
  const name_of = (user_id: string | null): string => (user_id && data.usernames[user_id]) || t("timeline.someone");

  const { post, viewer } = data;
  const latest_review = data.reviews[data.reviews.length - 1];
  const review: Review =
    data.reviews.find((candidate) => candidate.number === read_number(query.review)) ?? latest_review;
  const is_latest = review.id === latest_review.id;
  const is_active = is_review_active(review.status);
  const review_revisions = get_review_revisions(review, data.revisions);
  const latest_revision_of_post: Revision = data.revisions[data.revisions.length - 1];
  const selected_revision: Revision =
    review_revisions.find((revision) => revision.number === read_number(query.revision)) ??
    review_revisions[review_revisions.length - 1];
  // The revision's files (the main file, then its extra files), and the one the File tab shows (`?file=<path>`).
  const selected_files = list_listing_files(
    selected_revision.file_name,
    selected_revision.content,
    read_extra_files(selected_revision.extra_files),
  );
  const requested_file = read_text(query.file);
  const selected_file =
    selected_files.find((file) => file.path !== null && file.path === requested_file) ?? selected_files[0];

  const is_author = viewer.role !== null;
  const can_take_part = is_author || viewer.is_admin;
  // Authors push to the review in progress, or open a new one on an approved post; closed posts take none.
  const can_revise = is_author && is_latest && post.status !== "rejected" && post.status !== "withdrawn";
  const requested_tab = read_tab(query.tab);
  const tab: ReviewTab = requested_tab === "revise" && !can_revise ? "conversation" : requested_tab;
  const is_first_review = review.base_revision_id === null && review.number === 1;
  const tabs: ReviewTab[] = can_revise ? [...REVIEW_TABS] : ["conversation", "file", "changes", "tests"];
  // Tabs that show one revision, so they keep the revision picker and the selected revision.
  const is_revision_tab = (tab_name: ReviewTab): boolean =>
    tab_name === "file" || tab_name === "changes" || tab_name === "tests";
  const selected_test_runs = data.test_runs.filter((run) => run.revision_id === selected_revision.id);
  const latest_review_revision = review_revisions[review_revisions.length - 1];
  const latest_counted_runs = data.test_runs.filter(
    (run) => run.revision_id === latest_review_revision.id && run.included,
  ).length;
  const can_comment_on_lines = can_take_part && is_active && viewer.username !== null;
  // Suggestions are answered by the post's authors only, admins included only when they are one.
  const can_answer = is_author && is_active && viewer.username !== null;
  const revision_numbers = new Map(data.revisions.map((revision) => [revision.id, revision.number]));
  // Every suggestion the authors can still accept, for applying several at once.
  const batch_suggestions: BatchSuggestion[] = data.comments
    .filter((comment) => comment.review_id === review.id)
    .flatMap((comment) => {
      const view = get_suggestion_view(comment, review, data.revisions);
      if (!view || view.status !== "pending" || !view.target || !comment.revision_id) return [];
      return [
        {
          id: comment.id,
          username: name_of(comment.author_id),
          revision_number: revision_numbers.get(comment.revision_id) ?? 0,
          file_path: view.file_path,
          first_line: view.first_line,
          last_line: view.last_line,
          original: view.original,
          proposed: view.proposed,
          target: view.target,
        },
      ];
    });
  // The selected revision's line comments, ready to show; the File tab takes the "new" side only.
  const line_comments: LineComment[] = data.comments
    .filter((comment) => comment.revision_id === selected_revision.id && comment.line_number !== null)
    .map((comment) => ({
      id: comment.id,
      line_number: comment.line_number ?? 0,
      side: comment.line_side,
      file_path: comment.file_path,
      username: name_of(comment.author_id),
      body: comment.body ?? "",
      date: format_date(comment.created_at),
      suggestion: get_suggestion_view(comment, review, data.revisions) ?? undefined,
      resolved_by: comment.resolved_by ? name_of(comment.resolved_by) : null,
    }));

  return (
    <div className={review_page_styles.page}>
      <nav className={styles.breadcrumb} aria-label={t("breadcrumb.label")}>
        <ol>
          <li>
            {viewer.is_admin && !is_author ? (
              <Link href="/reviews">{t("breadcrumb.queue")}</Link>
            ) : (
              <Link href="/my-prompts">{t("breadcrumb.submissions")}</Link>
            )}
          </li>
          <li>
            <span aria-current="page">{post.slug}</span>
          </li>
        </ol>
      </nav>

      <header className={review_page_styles.header}>
        <p className={section_styles.eyebrow}>
          {t("eyebrow", { number: review.number })} · {t(is_first_review ? "kindOf.first" : "kindOf.update")}
        </p>
        <h1 className={review_page_styles.title}>{post.title}</h1>
        <p className={styles.meta}>
          <span className={review_styles.status} data-status={review.status}>
            {t(`status.${review.status}`)}
          </span>
          <span>
            {review.opened_by
              ? t("openedBy", { username: name_of(review.opened_by), date: format_date(review.created_at) })
              : t("openedOn", { date: format_date(review.created_at) })}
          </span>
          <span className={review_styles.status} data-status={post.status}>
            {t(`postStatus.${post.status}`)}
          </span>
          {(post.status === "approved" || post.status === "published") && (
            <Link className={review_styles.inlineLink} href={`/prompts/${post.slug}`}>
              {t("viewPage")}
            </Link>
          )}
        </p>
      </header>

      <div className={review_page_styles.layout}>
        <div className={review_page_styles.content}>
          <nav aria-label={t("tabs.label")}>
            <ul className={styles.tabs}>
              {tabs.map((tab_name) => (
                <li key={tab_name}>
                  <Link
                    className={styles.tab}
                    href={review_href(post.slug, {
                      review: is_latest ? undefined : review.number,
                      tab: tab_name,
                      revision: is_revision_tab(tab_name) ? selected_revision.number : undefined,
                    })}
                    aria-current={tab === tab_name ? "page" : undefined}
                  >
                    {t(`tabs.${tab_name}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {is_revision_tab(tab) && review_revisions.length > 1 && (
            <nav aria-label={t("file.revisionsLabel")}>
              <ul className={styles.revisionPicker}>
                {review_revisions.map((revision, index) => (
                  <li key={revision.id}>
                    <Link
                      className={styles.chip}
                      href={review_href(post.slug, {
                        review: is_latest ? undefined : review.number,
                        tab,
                        revision: revision.number,
                        // The same file in another revision, when it has it (the main file otherwise).
                        file: tab === "file" ? selected_file.path : undefined,
                      })}
                      aria-current={revision.id === selected_revision.id ? "page" : undefined}
                    >
                      {t("file.revision", { number: revision.number })}
                      {index === review_revisions.length - 1 && ` (${t("file.latest")})`}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {tab === "conversation" && (
            <section className={styles.panel} aria-label={t("timeline.label")}>
              {review.status === "published" && is_latest && can_revise && (
                <div className={review_styles.card}>
                  <p className={review_styles.muted}>{t("publishedNote")}</p>
                  <Link className={review_styles.inlineLink} href={review_href(post.slug, { tab: "revise" })}>
                    {t("tabs.revise")}
                  </Link>
                </div>
              )}
              {can_answer && batch_suggestions.length > 1 && (
                <SuggestionBatch review_id={review.id} suggestions={batch_suggestions} />
              )}
              <ReviewTimeline
                slug={post.slug}
                review={review}
                is_latest={is_latest}
                revisions={data.revisions}
                comments={data.comments}
                name_of={name_of}
                format_date={format_date}
                can_answer={can_answer}
              />
              {can_take_part && is_active && !viewer.username && (
                <div className={review_styles.card}>
                  <p className={review_styles.muted}>{t("pickUsername")}</p>
                  <PickUsernameForm />
                </div>
              )}
              {viewer.is_admin && is_active && viewer.username && (
                <DecisionForm
                  review_id={review.id}
                  slug={post.slug}
                  latest_revision_number={latest_review_revision.number}
                  latest_revision_test_runs={latest_counted_runs}
                  is_first_review={is_first_review}
                />
              )}
              {can_take_part && is_active && viewer.username && <CommentForm review_id={review.id} />}
              {!is_active && <p className={review_styles.muted}>{t("comment.closed")}</p>}
            </section>
          )}

          {tab === "file" && (
            <section className={styles.panel} aria-label={t("file.revision", { number: selected_revision.number })}>
              <p className={review_styles.muted}>
                {t("file.pushedBy", {
                  username: name_of(selected_revision.created_by),
                  date: format_date(selected_revision.created_at),
                })}
              </p>
              {selected_files.length > 1 && (
                <nav aria-label={t("file.filesLabel")}>
                  <ul className={styles.revisionPicker}>
                    {selected_files.map((file) => (
                      <li key={file.path ?? ""}>
                        <Link
                          className={styles.chip}
                          href={review_href(post.slug, {
                            review: is_latest ? undefined : review.number,
                            tab: "file",
                            revision: selected_revision.number,
                            file: file.path,
                          })}
                          aria-current={file === selected_file ? "page" : undefined}
                        >
                          {file.path === null ? t("file.mainFile", { fileName: file.name }) : file.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              <RevisionFile
                // A fresh view per file, so an open line form never moves to another file.
                key={`file:${selected_revision.id}:${selected_file.path ?? ""}`}
                review_id={review.id}
                revision_id={selected_revision.id}
                file_name={selected_file.name}
                file_path={selected_file.path}
                lines={splitFileLines(selected_file.content)}
                comments={line_comments.filter(
                  (comment) => comment.side === "new" && comment.file_path === selected_file.path,
                )}
                can_comment={can_comment_on_lines}
                can_answer={can_answer}
              />
              {selected_revision.output_examples.length > 0 && (
                <div className={review_styles.card}>
                  <p className={review_styles.cardTitle}>{t("file.examples")}</p>
                  <ul className={styles.examples}>
                    {selected_revision.output_examples.map((example) => {
                      const src = output_example_url(example.path);
                      return (
                        src && (
                          <li key={example.path}>
                            <figure className={styles.example}>
                              <Image
                                src={src}
                                alt={example.caption || selected_revision.title}
                                width={320}
                                height={200}
                                unoptimized
                                className={styles.exampleImage}
                              />
                              {example.caption && <figcaption>{example.caption}</figcaption>}
                            </figure>
                          </li>
                        )
                      );
                    })}
                  </ul>
                </div>
              )}
              {viewer.is_admin && (
                <FileTranslationForm
                  // A fresh form per revision and file, so the drafts never carry over to another one.
                  key={`translation:${selected_revision.id}:${selected_file.path ?? ""}`}
                  revision_id={selected_revision.id}
                  slug={post.slug}
                  file_name={selected_file.name}
                  path={selected_file.path}
                  translations={
                    selected_file.path === null
                      ? read_file_translations(selected_revision.file_translations)
                      : extra_file_translations_of(selected_revision.extra_file_translations, selected_file.path)
                  }
                />
              )}
            </section>
          )}

          {tab === "changes" && (
            <section className={styles.panel} aria-label={t("tabs.changes")}>
              <RevisionChanges
                revision={selected_revision}
                review={review}
                revisions={data.revisions}
                comments={line_comments}
                can_comment={can_comment_on_lines}
                can_answer={can_answer}
              />
            </section>
          )}

          {tab === "tests" && (
            <section className={styles.panel} aria-label={t("tabs.tests")}>
              <TestRunsPanel
                slug={post.slug}
                revision_id={selected_revision.id}
                revision_number={selected_revision.number}
                version={selected_revision.version}
                file_name={selected_revision.file_name}
                static_tokens={estimate_context_tokens(selected_files.map((file) => file.content).join("\n"))}
                runs={selected_test_runs}
                can_choose={viewer.is_admin}
              />
            </section>
          )}

          {tab === "revise" && (
            <section className={styles.panel} aria-label={t("tabs.revise")}>
              <p className={review_styles.muted}>
                {is_active
                  ? t("revise.intoActive", { number: review.number })
                  : t("revise.newReview", { number: latest_review.number + 1 })}
              </p>
              <div className={review_styles.card}>
                <PostPromptForm
                  mode="revision"
                  post_id={post.id}
                  slug={post.slug}
                  current_file_name={latest_revision_of_post.file_name}
                  current_file_text={latest_revision_of_post.content}
                  current_extra_files={read_extra_files(latest_revision_of_post.extra_files).map((file) => ({
                    path: file.path,
                    text: file.content,
                  }))}
                  // Credited like the listing's byline: the owner first, then the co-authors.
                  byline={data.authors
                    .toSorted((first, second) => Number(second.role === "owner") - Number(first.role === "owner"))
                    .map((author) => `@${author.username}`)
                    .join(", ")}
                  tested_with={{
                    works_with: latest_revision_of_post.works_with,
                    tested_models: to_tested_models(
                      latest_revision_of_post.tested_models,
                      latest_revision_of_post.recommended_models,
                    ),
                  }}
                  initial_values={{
                    kind: latest_revision_of_post.kind,
                    title: latest_revision_of_post.title,
                    tagline: latest_revision_of_post.tagline,
                    summary: latest_revision_of_post.summary,
                    category: latest_revision_of_post.category,
                    meantFor: latest_revision_of_post.meant_for.join("\n"),
                    highlights: latest_revision_of_post.highlights.join("\n"),
                    usageSteps: latest_revision_of_post.usage_steps.join("\n"),
                    outputExamples: latest_revision_of_post.output_examples.map((example) => ({
                      id: example.path,
                      caption: example.caption,
                      path: example.path,
                      file: null,
                    })),
                  }}
                />
              </div>
            </section>
          )}
        </div>

        <aside className={review_page_styles.sidebar}>
          {data.reviews.length > 1 && (
            <section className={review_styles.card} aria-labelledby="review-history-title">
              <h2 id="review-history-title" className={review_styles.cardTitle}>
                {t("history.title")}
              </h2>
              <ol className={`${review_page_styles.sidebarList} ${styles.history}`}>
                {[...data.reviews].reverse().map((item) => (
                  <li key={item.id}>
                    {item.id === review.id ? (
                      <span aria-current="page">
                        {t("history.item", { number: item.number, status: t(`status.${item.status}`) })} ·{" "}
                        {t("history.current")}
                      </span>
                    ) : (
                      <Link
                        href={review_href(post.slug, {
                          review: item.id === latest_review.id ? undefined : item.number,
                        })}
                      >
                        {t("history.item", { number: item.number, status: t(`status.${item.status}`) })}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <AuthorsPanel
            post_id={post.id}
            slug={post.slug}
            authors={data.authors}
            viewer_user_id={viewer.user_id}
            viewer_role={viewer.role}
          />

          {viewer.role === "owner" && is_active && (
            <WithdrawButton review_id={review.id} is_first_review={is_first_review} />
          )}
        </aside>
      </div>
    </div>
  );
}
