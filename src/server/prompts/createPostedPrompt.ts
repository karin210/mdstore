import "server-only";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { findPromptBySlug } from "@/data/prompts";
import type { ExtraFile } from "@/lib/listingFiles";
import { slugify } from "@/lib/slugify";
import { checkFileContent, PREVIEW_LINES, type PromptPostInput } from "@/lib/validation/promptPost";
import { logServerError } from "@/server/logServerError";
import { can_use_output_examples } from "@/server/prompts/outputExamples";
import { POSTED_PROMPTS_TABLE } from "@/server/prompts/postedPromptsTable";
import { getFileName, readMarkdown, read_submitted_extra_files, type FieldErrors } from "@/server/prompts/submission";

/** Who posts: the signed-in user (upload form) or the admin whose token a staff script sent (listing import). */
export interface Poster {
  user_id: string;
  username: string;
}

export type CreatePostedPromptResult =
  | { status: "invalid"; fieldErrors: FieldErrors }
  /** `coauthors_not_added`: named co-authors that couldn't be added (the owner can retry from the review). */
  | { status: "created"; slug: string; post_id: string | null; coauthors_not_added: string[] }
  | { status: "error"; errorKey: "unauthenticated" | "usernameRequired" | "server"; requestId?: string };

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const RLS_VIOLATION = "42501";

/** A URL slug from the title that no catalogue listing uses (posted slugs are unique in the database). */
function get_base_slug(title: string): string {
  const slug = slugify(title) || "prompt";
  return findPromptBySlug(slug) ? `${slug}-post` : slug;
}

async function insert_posted_prompt(
  supabase: SupabaseClient,
  input: PromptPostInput,
  content: string,
  extra_files: ExtraFile[],
  poster: Poster,
  slug: string,
  status: "pending" | "published",
): Promise<{ error: PostgrestError | null; post_id: string | null }> {
  // Runs as the poster: row-level security only accepts rows whose author_id is theirs.
  // The keys are the table's snake_case column names. A trigger makes the poster the owner and opens
  // review 1 with this as revision 1; when the status is 'published' that review is born closed and
  // revision 1 becomes live at once.
  const { data, error } = await supabase
    .from(POSTED_PROMPTS_TABLE)
    .insert({
      slug,
      kind: input.kind,
      status,
      author_id: poster.user_id,
      // Kept for older readers of the table; the page's byline comes from post_authors.
      author_handle: `@${poster.username}`,
      file_name: getFileName(input.file, slug),
      title: input.title,
      tagline: input.tagline,
      summary: input.summary,
      category: input.category,
      meant_for: input.meantFor,
      highlights: input.highlights,
      usage_steps: input.usageSteps,
      // What it was tested with is the staff's to add later; a new post starts with none.
      works_with: [],
      tested_models: [],
      recommended_models: [],
      output_examples: input.outputExamples,
      content,
      // The files beside the main one, when a folder was posted; checked by the table too.
      extra_files,
      // Every post is free for now, so the form doesn't ask for a preview length.
      preview_line_count: PREVIEW_LINES.default,
    })
    // The poster can read their own pending post, so the insert can return its id.
    .select("id")
    .single<{ id: string }>();
  return { error, post_id: data?.id ?? null };
}

/**
 * Adds the named co-authors to a post that now exists, through the same database function the review page uses
 * (it checks that the caller owns the post). Returns the usernames that weren't added: unknown ones, and any
 * the database refused. The post stays posted either way.
 */
async function add_coauthors(supabase: SupabaseClient, post_id: string, usernames: string[]): Promise<string[]> {
  const not_added: string[] = [];
  for (const username of usernames) {
    const { data, error } = await supabase.rpc("add_post_coauthor", { p_post_id: post_id, p_username: username });
    if (error) logServerError("prompts.post.coauthor", error);
    // "already_author" is the poster naming themselves: nothing to add, nothing to report.
    if (error || data === "not_found") not_added.push(username);
  }
  return not_added;
}

/**
 * Creates a post from a submission already parsed with promptPostSchema, as `poster` through `supabase` (a client
 * that acts as them, so row-level security applies): checks the screenshots are theirs and the files are text, picks
 * a free slug, inserts the post (status 'published' when `publish_now`, 'pending' otherwise) and adds the co-authors.
 * Shared by the upload form's action and the staff listing import; refreshing caches and translating are the
 * caller's, since only a Server Action may use updateTag.
 */
export async function create_posted_prompt(
  supabase: SupabaseClient,
  poster: Poster,
  input: PromptPostInput,
  publish_now: boolean,
): Promise<CreatePostedPromptResult> {
  // The images were uploaded straight to the poster's own Storage folder; only paths arrive here.
  if (!can_use_output_examples(input.outputExamples, poster.user_id)) {
    return { status: "invalid", fieldErrors: { outputExamples: { key: "imageType" } } };
  }

  const content = await readMarkdown(input.file);
  const content_issue = content === null ? { key: "fileType" as const } : checkFileContent(content);
  if (content === null || content_issue) {
    return { status: "invalid", fieldErrors: { file: content_issue ?? { key: "fileType" } } };
  }

  const status = publish_now ? "published" : "pending";
  const base_slug = get_base_slug(input.title);
  const extras = await read_submitted_extra_files(
    input.extraFiles,
    input.kind,
    getFileName(input.file, base_slug),
    content,
  );
  if ("issue" in extras) return { status: "invalid", fieldErrors: { file: extras.issue } };

  let slug = base_slug;
  let post_id: string | null;
  try {
    const insert = (slug_to_try: string) =>
      insert_posted_prompt(supabase, input, content, extras.files, poster, slug_to_try, status);
    let inserted = await insert(slug);
    if (inserted.error?.code === UNIQUE_VIOLATION) {
      // Another post already has this title's slug: add a short random suffix and try once more.
      slug = `${base_slug}-${crypto.randomUUID().slice(0, 6)}`;
      inserted = await insert(slug);
    }
    const { error } = inserted;
    post_id = inserted.post_id;
    if (error?.code === RLS_VIOLATION) return { status: "error", errorKey: "unauthenticated" };
    // The owner row references the profile: it disappeared, or never existed.
    if (error?.code === FOREIGN_KEY_VIOLATION) return { status: "error", errorKey: "usernameRequired" };
    if (error) return { status: "error", errorKey: "server", requestId: logServerError("prompts.post", error) };
  } catch (error) {
    return { status: "error", errorKey: "server", requestId: logServerError("prompts.post", error) };
  }

  const coauthors_not_added = post_id ? await add_coauthors(supabase, post_id, input.coauthors) : input.coauthors;
  return { status: "created", slug, post_id, coauthors_not_added };
}
