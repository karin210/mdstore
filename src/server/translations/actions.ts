"use server";

import { updateTag } from "next/cache";
import { logServerError } from "@/server/logServerError";
import { getPostedPromptTag, POSTED_PROMPTS_TAG } from "@/server/prompts/postedPrompts";
import { createServerSupabase } from "@/server/supabase/serverClient";
import { refresh_listing_translation, type TranslationOutcome } from "@/server/translations/refreshListingTranslation";

/**
 * An admin translates a live listing again: for posts approved before translations existed, or after a failed
 * run. The admin check comes first, so nobody else can spend translation requests.
 */
export async function translate_listing_again(slug: string): Promise<TranslationOutcome> {
  const supabase = await createServerSupabase();
  if (!supabase) return "notConfigured";
  const { data: is_admin, error } = await supabase.rpc("is_admin");
  if (error) {
    logServerError("translations.again", error);
    return "failed";
  }
  if (is_admin !== true) return "forbidden";

  const outcome = await refresh_listing_translation(slug);
  if (outcome === "translated") {
    updateTag(POSTED_PROMPTS_TAG);
    updateTag(getPostedPromptTag(slug));
  }
  return outcome;
}
