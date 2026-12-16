"use server";

import { revalidateTag, updateTag } from "next/cache";
import { after } from "next/server";
import { promptPostSchema } from "@/lib/validation/promptPost";
import { logServerError } from "@/server/logServerError";
import { get_signed_in_profile } from "@/server/profiles/profiles";
import { create_posted_prompt } from "@/server/prompts/createPostedPrompt";
import { getPostedPromptTag, POSTED_PROMPTS_TAG } from "@/server/prompts/postedPrompts";
import { read_coauthors, readSubmission, toFieldErrors, type FieldErrors } from "@/server/prompts/submission";
import { createServerSupabase } from "@/server/supabase/serverClient";
import { refresh_listing_translation } from "@/server/translations/refreshListingTranslation";

export type PostPromptResult =
  | { status: "invalid"; fieldErrors: FieldErrors }
  /**
   * `published`: the post went live at once (no review, no tested badge) rather than waiting for review.
   * `coauthors_not_added`: named co-authors that couldn't be added (the owner can retry from the review).
   */
  | { status: "submitted"; slug: string; published: boolean; coauthors_not_added: string[] }
  | {
      status: "error";
      errorKey: "unauthenticated" | "usernameRequired" | "notConfigured" | "server";
      requestId?: string;
    };

/**
 * Posts a prompt on behalf of the signed-in user. Every field is validated again here with the same
 * rules as the form; the author comes from the verified session, never the request. The `publish_now`
 * field chooses between going live at once (status 'published', no review, no tested badge) and
 * waiting for review (status 'pending'); the result carries its slug so the form can link to it.
 */
export async function postPrompt(formData: FormData): Promise<PostPromptResult> {
  let profile;
  try {
    profile = await get_signed_in_profile();
  } catch (error) {
    return { status: "error", errorKey: "server", requestId: logServerError("prompts.post", error) };
  }
  if (!profile) return { status: "error", errorKey: "unauthenticated" };
  if (!profile.username) return { status: "error", errorKey: "usernameRequired" };

  const parsed = promptPostSchema.safeParse({ ...readSubmission(formData), coauthors: read_coauthors(formData) });
  if (!parsed.success) return { status: "invalid", fieldErrors: toFieldErrors(parsed.error.issues) };

  let supabase;
  try {
    supabase = await createServerSupabase();
  } catch (error) {
    return { status: "error", errorKey: "server", requestId: logServerError("prompts.post", error) };
  }
  if (!supabase) return { status: "error", errorKey: "notConfigured" };

  const publish_now = formData.get("publish_now") === "true";
  const poster = { user_id: profile.user_id, username: profile.username };
  const created = await create_posted_prompt(supabase, poster, parsed.data, publish_now);
  if (created.status !== "created") return created;
  const { slug, coauthors_not_added } = created;

  updateTag(POSTED_PROMPTS_TAG);
  updateTag(getPostedPromptTag(slug));

  // A published post goes live untranslated, like a newly approved one: translate its listing after the
  // response is sent, and refresh the cached pages when the translation is saved.
  if (publish_now) {
    after(async () => {
      if ((await refresh_listing_translation(slug)) !== "translated") return;
      // updateTag only works in the action itself; here the next visit refreshes the page in the background.
      revalidateTag(POSTED_PROMPTS_TAG, "max");
      revalidateTag(getPostedPromptTag(slug), "max");
    });
  }

  return { status: "submitted", slug, published: publish_now, coauthors_not_added };
}
