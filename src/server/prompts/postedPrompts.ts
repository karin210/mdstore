import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { to_tested_models } from "@/data/aiModels";
import type { PromptCategory, PromptKind } from "@/data/prompts";
import type { Locale } from "@/i18n/routing";
import { output_example_url } from "@/lib/outputExamples";
import { estimate_context_tokens } from "@/lib/estimateContextTokens";
import { read_extra_files } from "@/lib/listingFiles";
import type { PromptView } from "@/lib/promptView";
import { to_prompt_rating } from "@/lib/rating";
import type { PostStatus } from "@/lib/review/types";
import { splitFileLines } from "@/lib/splitFileLines";
import { summarize_test_runs, TEST_RUN_COLUMNS, type TestRun } from "@/lib/testRuns/testRuns";
import { pick_extra_file_translation, pick_file_translation } from "@/lib/translations/fileTranslations";
import { pick_listing_translation } from "@/lib/translations/listingTranslations";
import { to_output_examples } from "@/server/prompts/outputExamples";
import { POSTED_PROMPTS_TABLE, SLUG_PATTERN } from "@/server/prompts/postedPromptsTable";
import { createPublicSupabase } from "@/server/supabase/publicClient";

/** Cache tags: every posted prompt, and one prompt by slug. Updated by the create action. */
export const POSTED_PROMPTS_TAG = "posted-prompts";
export function getPostedPromptTag(slug: string): string {
  return `posted-prompt-${slug}`;
}

/** The columns /prompts/[slug] needs (the row also has id, author_id and created_at). */
export interface PostedPromptRow {
  slug: string;
  file_name: string;
  author_handle: string;
  title: string;
  tagline: string;
  summary: string;
  category: PromptCategory;
  kind: PromptKind;
  /** The tested version of the live revision, e.g. "3.1" ('1' until one is published); see the tested-version migration. */
  version: string;
  /** pending, approved (tested through review), published (live without review), rejected or withdrawn. */
  status: PostStatus;
  meant_for: string[];
  highlights: string[];
  usage_steps: string[];
  works_with: string[];
  /** Model ids (src/data/aiModels.ts); recommended_models is a subset of tested_models. */
  tested_models: string[];
  recommended_models: string[];
  /** Screenshots of the prompt's output: paths in the `output-examples` bucket with captions. */
  output_examples: unknown;
  content: string;
  preview_line_count: number;
  /** Rating totals, kept by rate_prompt() (see the ratings migration). */
  rating_count: number;
  rating_sum: number;
  /** The approved revision the listing shows; null while the post has never been approved. */
  live_revision_id: string | null;
  /** The live revision's machine translations ('{}' until translated); see src/lib/translations. */
  translations: unknown;
  /** The live revision's .md file in other languages, added by a reviewer ('{}' for none); see src/lib/translations. */
  file_translations: unknown;
  /** The listing's other files beside the main one ('[]' for a single file); see src/lib/listingFiles.ts. */
  extra_files: unknown;
  /** Their translations by a reviewer: { "<locale>": { "<path>": "<file>" } } ('{}' for none). */
  extra_file_translations: unknown;
  /**
   * Test runs the reader may see (embedded from prompt_test_runs): visitors get the live revision's only, authors
   * and admins every revision's, so toPromptView keeps the live revision's.
   */
  prompt_test_runs: TestRun[] | null;
  /** The byline: the owner and co-authors with their usernames (embedded from post_authors). */
  post_authors: { role: "owner" | "coauthor"; joined_at: string; profiles: { username: string } | null }[];
}

export const DETAIL_COLUMNS = `slug, file_name, author_handle, title, tagline, summary, category, kind, version, status, meant_for, highlights, usage_steps, works_with, tested_models, recommended_models, output_examples, content, preview_line_count, rating_count, rating_sum, live_revision_id, translations, file_translations, extra_files, extra_file_translations, prompt_test_runs!prompt_test_runs_post_id_fkey(${TEST_RUN_COLUMNS}), post_authors(role, joined_at, profiles(username))`;

/** What a list of posted prompts shows (GET /api/v1/prompts): no file content. */
export type PostedPromptSummaryRow = Pick<
  PostedPromptRow,
  | "slug"
  | "file_name"
  | "author_handle"
  | "title"
  | "tagline"
  | "category"
  | "kind"
  | "version"
  | "rating_count"
  | "rating_sum"
  | "translations"
>;

const SUMMARY_COLUMNS =
  "slug, file_name, author_handle, title, tagline, category, kind, version, rating_count, rating_sum, translations";

/** Newest posts first; the cap keeps one response small until the list is paginated. */
const max_listed_posts = 500;

/** "@owner, @coauthor…": the owner first, then co-authors in the order they joined. */
function getByline(row: PostedPromptRow): string {
  const usernames = [...(row.post_authors ?? [])]
    .sort((first, second) =>
      first.role === second.role ? first.joined_at.localeCompare(second.joined_at) : first.role === "owner" ? -1 : 1,
    )
    .flatMap((author) => (author.profiles ? [`@${author.profiles.username}`] : []));
  return usernames.length > 0 ? usernames.join(", ") : row.author_handle;
}

/** Which file a view carries: the one for the reader's language (the listing page) or always the original (the API). */
export type FileChoice = "reader" | "original";

/**
 * A posted listing as a reader in `locale` sees it: in its machine translation when the author wrote it in
 * another language and one is saved, otherwise as written. The file is the reviewer's translation into `locale`
 * when there is one (unless `file_choice` is "original"), and everything measured from it (length, context,
 * excerpt) follows.
 */
export function toPromptView(row: PostedPromptRow, locale: Locale, file_choice: FileChoice = "reader"): PromptView {
  const file_translation = file_choice === "reader" ? pick_file_translation(row.file_translations, locale) : null;
  const content = file_translation ?? row.content;
  const lines = splitFileLines(content);
  // The extra files follow the same choice, one by one: a file a reviewer hasn't translated stays as written.
  const extra_files = read_extra_files(row.extra_files).map((file) => {
    const translated =
      file_choice === "reader" ? pick_extra_file_translation(row.extra_file_translations, locale, file.path) : null;
    const text = translated ?? file.content;
    return { path: file.path, content: text, lineCount: splitFileLines(text).length, translated: translated !== null };
  });
  const translation = pick_listing_translation(row.translations, locale);
  const text = translation?.text;
  const title = text?.title ?? row.title;
  const test_summary = summarize_test_runs(
    (row.prompt_test_runs ?? []).filter((run) => run.revision_id === row.live_revision_id),
  );

  return {
    slug: row.slug,
    fileName: row.file_name,
    category: row.category,
    kind: row.kind,
    version: row.version,
    author: getByline(row),
    // Posting is free for now; paid posts arrive with checkout.
    priceUsd: 0,
    lineCount: lines.length,
    // Everything the agent may load: the main file and the extra files beside it.
    context_tokens: estimate_context_tokens([content, ...extra_files.map((file) => file.content)].join("\n")),
    worksWith: row.works_with,
    tested_models: to_tested_models(row.tested_models, row.recommended_models),
    excerpt: lines.slice(0, row.preview_line_count).join("\n"),
    outputExamples: to_output_examples(row.output_examples).flatMap((example, index) => {
      const src = output_example_url(example.path);
      const caption = text?.captions[index] ?? example.caption;
      return src ? [{ src, alt: caption || title, caption }] : [];
    }),
    title,
    tagline: text?.tagline ?? row.tagline,
    summary: text?.summary ?? row.summary,
    highlights: text?.highlights ?? row.highlights,
    // Technologies: never translated (docs/translations.md).
    meantFor: row.meant_for,
    usageSteps: text?.usage_steps ?? row.usage_steps,
    translated_from: translation?.source_locale,
    fullMarkdown: content,
    file_translated: file_translation !== null,
    extraFiles: extra_files,
    isPosted: true,
    is_reviewed: row.status === "approved" ? true : row.status === "published" ? false : undefined,
    rating: to_prompt_rating(row.rating_count, row.rating_sum),
    test_summary,
  };
}

/**
 * A posted prompt by slug as a reader in `locale` sees it, or null. Cached per slug, locale and file choice until a
 * new post updates its tag; a failed query throws instead of returning null, so an outage is never cached as "not
 * found".
 */
export async function getPostedPrompt(
  slug: string,
  locale: Locale,
  file_choice: FileChoice = "reader",
): Promise<PromptView | null> {
  "use cache";
  cacheTag(POSTED_PROMPTS_TAG, getPostedPromptTag(slug));
  cacheLife("hours");

  const supabase = createPublicSupabase();
  if (!supabase || !SLUG_PATTERN.test(slug)) return null;

  const { data, error } = await supabase
    .from(POSTED_PROMPTS_TABLE)
    .select(DETAIL_COLUMNS)
    .eq("slug", slug)
    .maybeSingle<PostedPromptRow>();
  if (error) throw new Error(`Couldn't load posted prompt "${slug}": ${error.message}`);
  return data ? toPromptView(data, locale, file_choice) : null;
}

/**
 * Every posted prompt's summary, newest first (up to max_listed_posts); empty while Supabase isn't
 * configured. Cached like getPostedPrompt: a failed query throws, so an outage is never cached.
 */
export async function list_posted_prompts(): Promise<PostedPromptSummaryRow[]> {
  "use cache";
  cacheTag(POSTED_PROMPTS_TAG);
  cacheLife("hours");

  const supabase = createPublicSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(POSTED_PROMPTS_TABLE)
    .select(SUMMARY_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(max_listed_posts)
    .overrideTypes<PostedPromptSummaryRow[], { merge: false }>();
  if (error) throw new Error(`Couldn't list posted prompts: ${error.message}`);
  return data ?? [];
}
