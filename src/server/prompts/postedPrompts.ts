import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { to_tested_models } from "@/data/aiModels";
import type { PromptCategory, PromptKind } from "@/data/prompts";
import { output_example_url } from "@/lib/outputExamples";
import { estimate_context_tokens } from "@/lib/estimateContextTokens";
import type { PromptView } from "@/lib/promptView";
import { to_prompt_rating } from "@/lib/rating";
import { splitFileLines } from "@/lib/splitFileLines";
import { summarize_test_runs, TEST_RUN_COLUMNS, type TestRun } from "@/lib/testRuns/testRuns";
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
  /**
   * Test runs the reader may see (embedded from prompt_test_runs): visitors get the live revision's only, authors
   * and admins every revision's, so toPromptView keeps the live revision's.
   */
  prompt_test_runs: TestRun[] | null;
  /** The byline: the owner and co-authors with their usernames (embedded from post_authors). */
  post_authors: { role: "owner" | "coauthor"; joined_at: string; profiles: { username: string } | null }[];
}

export const DETAIL_COLUMNS = `slug, file_name, author_handle, title, tagline, summary, category, kind, version, meant_for, highlights, usage_steps, works_with, tested_models, recommended_models, output_examples, content, preview_line_count, rating_count, rating_sum, live_revision_id, prompt_test_runs!prompt_test_runs_post_id_fkey(${TEST_RUN_COLUMNS}), post_authors(role, joined_at, profiles(username))`;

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
>;

const SUMMARY_COLUMNS =
  "slug, file_name, author_handle, title, tagline, category, kind, version, rating_count, rating_sum";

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

export function toPromptView(row: PostedPromptRow): PromptView {
  const lines = splitFileLines(row.content);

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
    context_tokens: estimate_context_tokens(row.content),
    worksWith: row.works_with,
    tested_models: to_tested_models(row.tested_models, row.recommended_models),
    excerpt: lines.slice(0, row.preview_line_count).join("\n"),
    outputExamples: to_output_examples(row.output_examples).flatMap((example) => {
      const src = output_example_url(example.path);
      return src ? [{ src, alt: example.caption || row.title, caption: example.caption }] : [];
    }),
    title: row.title,
    tagline: row.tagline,
    summary: row.summary,
    highlights: row.highlights,
    meantFor: row.meant_for,
    usageSteps: row.usage_steps,
    fullMarkdown: row.content,
    isPosted: true,
    rating: to_prompt_rating(row.rating_count, row.rating_sum),
    test_summary: summarize_test_runs(
      (row.prompt_test_runs ?? []).filter((run) => run.revision_id === row.live_revision_id),
    ),
  };
}

/**
 * A posted prompt by slug, or null. Cached until a new post updates its tag; a failed query
 * throws instead of returning null, so an outage is never cached as "not found".
 */
export async function getPostedPrompt(slug: string): Promise<PromptView | null> {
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
  return data ? toPromptView(data) : null;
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
