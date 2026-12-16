import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ListingText } from "@/lib/translations/listingTranslations";
import { logServerError } from "@/server/logServerError";
import { to_output_examples } from "@/server/prompts/outputExamples";
import { POSTED_PROMPTS_TABLE, SLUG_PATTERN } from "@/server/prompts/postedPromptsTable";
import { createServerSupabase } from "@/server/supabase/serverClient";
import { translate_listing, translations_configured } from "@/server/translations/translateListing";

/** How a translation run ended; each is a key under `promptDetail.translation.results` too. */
export type TranslationOutcome = "translated" | "notConfigured" | "notFound" | "forbidden" | "failed";

interface RevisionTextRow {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  highlights: string[];
  usage_steps: string[];
  output_examples: unknown;
}

/**
 * Translates the live revision of a posted listing and saves it (save_listing_translations), as the signed-in
 * visitor: an admin, or an author translating their own live post. A staff endpoint passes `client`, the client that
 * acts as the admin whose token it received, since it has no session cookies. Leaves refreshing the cached pages to the
 * caller, which knows whether it may use updateTag (a Server Action) or only revalidateTag (inside after()).
 * Never throws: failures are logged and the listing keeps showing its original text.
 */
export async function refresh_listing_translation(slug: string, client?: SupabaseClient): Promise<TranslationOutcome> {
  if (!translations_configured()) return "notConfigured";
  if (!SLUG_PATTERN.test(slug)) return "notFound";
  const supabase = client ?? (await createServerSupabase());
  if (!supabase) return "notConfigured";

  try {
    const { data: post, error: post_error } = await supabase
      .from(POSTED_PROMPTS_TABLE)
      .select("live_revision_id")
      .eq("slug", slug)
      .maybeSingle<{ live_revision_id: string | null }>();
    if (post_error) throw post_error;
    if (!post?.live_revision_id) return "notFound";

    const { data: revision, error: revision_error } = await supabase
      .from("prompt_revisions")
      .select("id, title, tagline, summary, highlights, usage_steps, output_examples")
      .eq("id", post.live_revision_id)
      .maybeSingle<RevisionTextRow>();
    if (revision_error) throw revision_error;
    if (!revision) return "notFound";

    const text: ListingText = {
      title: revision.title,
      tagline: revision.tagline,
      summary: revision.summary,
      highlights: revision.highlights,
      usage_steps: revision.usage_steps,
      captions: to_output_examples(revision.output_examples).map((example) => example.caption),
    };
    const translations = await translate_listing(text);
    if (!translations) return "failed";

    const { error: save_error } = await supabase.rpc("save_listing_translations", {
      p_revision_id: revision.id,
      p_translations: translations,
    });
    if (save_error) {
      if (save_error.code === "MD403") return "forbidden";
      throw save_error;
    }
    return "translated";
  } catch (error) {
    logServerError("translations.refresh", error);
    return "failed";
  }
}
