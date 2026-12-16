// Staff only: post a listing exported from another environment (scripts/staff/import-listing.ps1). It goes
// through the upload form's rules and insert (create_posted_prompt) as the admin whose token was sent, who becomes
// its owner: `publish: true` posts it live at once, false sends it for review. The screenshots must already be in
// that admin's Storage folder (the script uploads them first: request bodies are capped at 4.5 MB on Vercel). The
// reviewers' file translations are saved on its first revision. See docs/features/listing-transfer.
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { list_file_translations, listing_import_schema, to_post_submission } from "@/lib/listingTransfer";
import { promptPostSchema } from "@/lib/validation/promptPost";
import { logServerError } from "@/server/logServerError";
import { create_posted_prompt } from "@/server/prompts/createPostedPrompt";
import { getPostedPromptTag, POSTED_PROMPTS_TAG } from "@/server/prompts/postedPrompts";
import { api_error } from "@/server/prompts/promptApi";
import { toFieldErrors } from "@/server/prompts/submission";
import { get_staff_session, staff_messages } from "@/server/staff/staffSession";
import { refresh_listing_translation } from "@/server/translations/refreshListingTranslation";

const WHERE = "api POST /api/v1/staff/listings";

const messages = {
  invalid: "The listing is invalid.",
  username_required: "Pick a username on your profile before posting.",
} as const;

export async function POST(request: Request): Promise<Response> {
  const staff = await get_staff_session(request, WHERE);
  if ("response" in staff) return staff.response;
  const { supabase, user_id, username } = staff.session;
  if (!username) return api_error(403, messages.username_required);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return api_error(422, messages.invalid);
  }
  const parsed_body = listing_import_schema.safeParse(body);
  if (!parsed_body.success) {
    return Response.json({ status: 422, message: messages.invalid, issues: parsed_body.error.issues }, { status: 422 });
  }
  const listing = parsed_body.data;

  // The same rules as the upload form; field_errors names each wrong field with the form's guidance key.
  const parsed = promptPostSchema.safeParse(to_post_submission(listing));
  if (!parsed.success) {
    const field_errors = toFieldErrors(parsed.error.issues);
    return Response.json({ status: 422, message: messages.invalid, field_errors }, { status: 422 });
  }

  const created = await create_posted_prompt(supabase, { user_id, username }, parsed.data, listing.publish);
  if (created.status === "invalid") {
    return Response.json(
      { status: 422, message: messages.invalid, field_errors: created.fieldErrors },
      { status: 422 },
    );
  }
  if (created.status === "error") {
    if (created.errorKey === "unauthenticated") return api_error(403, staff_messages.forbidden);
    if (created.errorKey === "usernameRequired") return api_error(403, messages.username_required);
    return api_error(500, staff_messages.server_error, created.requestId);
  }
  const { slug, post_id, coauthors_not_added } = created;

  const file_translations_not_saved: string[] = [];
  const translations = list_file_translations(listing);
  if (post_id && translations.length > 0) {
    try {
      const { data: revision, error } = await supabase
        .from("prompt_revisions")
        .select("id")
        .eq("post_id", post_id)
        .eq("number", 1)
        .single<{ id: string }>();
      if (error) throw error;
      for (const translation of translations) {
        const { error: save_error } = await supabase.rpc("save_file_translation", {
          p_revision_id: revision.id,
          p_locale: translation.locale,
          p_content: translation.content,
          p_path: translation.path,
        });
        if (save_error) {
          logServerError(`${WHERE} file translation`, save_error);
          file_translations_not_saved.push(`${translation.locale}: ${translation.path ?? "main file"}`);
        }
      }
    } catch (error) {
      logServerError(`${WHERE} file translations`, error);
      file_translations_not_saved.push(
        ...translations.map((translation) => `${translation.locale}: ${translation.path ?? "main file"}`),
      );
    }
  }

  // updateTag only works in Server Actions: expire the cached reads now, so the new post shows on the next visit.
  revalidateTag(POSTED_PROMPTS_TAG, { expire: 0 });
  revalidateTag(getPostedPromptTag(slug), { expire: 0 });

  // A published post goes live untranslated, as from the upload form: translate its listing once the response is sent.
  if (listing.publish) {
    after(async () => {
      if ((await refresh_listing_translation(slug, supabase)) !== "translated") return;
      revalidateTag(POSTED_PROMPTS_TAG, "max");
      revalidateTag(getPostedPromptTag(slug), "max");
    });
  }

  const { origin } = new URL(request.url);
  return Response.json(
    {
      slug,
      status: listing.publish ? "published" : "pending",
      url: `${origin}/prompts/${slug}`,
      review_url: `${origin}/prompts/${slug}/review`,
      coauthors_not_added,
      file_translations_not_saved,
    },
    { status: 201 },
  );
}
