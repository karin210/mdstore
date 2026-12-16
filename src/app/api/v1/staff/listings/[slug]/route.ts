// Staff only: one revision of a posted listing, with its files, screenshots (as public URLs) and file translations,
// so scripts/staff/export-listing.ps1 can save it as a bundle and import-listing.ps1 can post it in another
// environment. The newest revision by default, or the one numbered `?revision=`. See docs/features/listing-transfer.
import type { PromptCategory, PromptKind } from "@/data/prompts";
import { read_extra_files } from "@/lib/listingFiles";
import { LISTING_TRANSFER_FORMAT, LISTING_TRANSFER_VERSION, type ExportedListing } from "@/lib/listingTransfer";
import { output_example_url } from "@/lib/outputExamples";
import { logServerError } from "@/server/logServerError";
import { to_output_examples } from "@/server/prompts/outputExamples";
import { POSTED_PROMPTS_TABLE, SLUG_PATTERN } from "@/server/prompts/postedPromptsTable";
import { api_error } from "@/server/prompts/promptApi";
import { get_staff_session, staff_messages } from "@/server/staff/staffSession";

const NOT_FOUND = "No such post, or no revision with that number.";

interface RevisionRow {
  number: number;
  kind: PromptKind;
  file_name: string;
  title: string;
  tagline: string;
  summary: string;
  category: PromptCategory;
  meant_for: string[];
  highlights: string[];
  usage_steps: string[];
  content: string;
  extra_files: unknown;
  output_examples: unknown;
  file_translations: Record<string, string> | null;
  extra_file_translations: Record<string, Record<string, string>> | null;
}

const REVISION_COLUMNS =
  "number, kind, file_name, title, tagline, summary, category, meant_for, highlights, usage_steps, content, " +
  "extra_files, output_examples, file_translations, extra_file_translations";

export async function GET(request: Request, ctx: RouteContext<"/api/v1/staff/listings/[slug]">): Promise<Response> {
  const { slug } = await ctx.params;
  const where = `api GET /api/v1/staff/listings/${slug}`;
  const staff = await get_staff_session(request, where);
  if ("response" in staff) return staff.response;
  const { supabase } = staff.session;

  const revision_param = new URL(request.url).searchParams.get("revision");
  const revision_number = revision_param === null ? null : Number(revision_param);
  if (revision_number !== null && (!Number.isInteger(revision_number) || revision_number < 1)) {
    return api_error(422, "`revision` must be a revision number: 1, 2, 3…");
  }
  if (!SLUG_PATTERN.test(slug)) return api_error(404, NOT_FOUND);

  try {
    const { data: post, error: post_error } = await supabase
      .from(POSTED_PROMPTS_TABLE)
      .select("id, slug, status")
      .eq("slug", slug)
      .maybeSingle<{ id: string; slug: string; status: string }>();
    if (post_error) throw post_error;
    if (!post) return api_error(404, NOT_FOUND);

    let revision_query = supabase.from("prompt_revisions").select(REVISION_COLUMNS).eq("post_id", post.id);
    revision_query =
      revision_number === null
        ? revision_query.order("number", { ascending: false }).limit(1)
        : revision_query.eq("number", revision_number);
    const [revision_result, authors_result] = await Promise.all([
      revision_query.maybeSingle<RevisionRow>(),
      supabase
        .from("post_authors")
        .select("role, joined_at, profiles(username)")
        .eq("post_id", post.id)
        .order("joined_at")
        .returns<{ role: "owner" | "coauthor"; profiles: { username: string } | null }[]>(),
    ]);
    if (revision_result.error) throw revision_result.error;
    if (authors_result.error) throw authors_result.error;
    const revision = revision_result.data;
    if (!revision) return api_error(404, NOT_FOUND);

    const authors = authors_result.data ?? [];
    const username_of = (role: "owner" | "coauthor") =>
      authors.flatMap((author) => (author.role === role && author.profiles ? [author.profiles.username] : []));

    const listing: ExportedListing = {
      format: LISTING_TRANSFER_FORMAT,
      format_version: LISTING_TRANSFER_VERSION,
      slug: post.slug,
      status: post.status,
      revision: revision.number,
      owner: username_of("owner")[0] ?? null,
      kind: revision.kind,
      category: revision.category,
      title: revision.title,
      tagline: revision.tagline,
      summary: revision.summary,
      meant_for: revision.meant_for,
      highlights: revision.highlights,
      usage_steps: revision.usage_steps,
      file_name: revision.file_name,
      content: revision.content,
      extra_files: read_extra_files(revision.extra_files),
      output_examples: to_output_examples(revision.output_examples).map((example) => ({
        ...example,
        url: output_example_url(example.path),
      })),
      coauthors: username_of("coauthor"),
      file_translations: revision.file_translations ?? {},
      extra_file_translations: revision.extra_file_translations ?? {},
    };
    return Response.json(listing, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return api_error(500, staff_messages.server_error, logServerError(where, error));
  }
}
