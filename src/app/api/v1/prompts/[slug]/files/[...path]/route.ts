// One of a free prompt's extra files (the files beside the main one; src/lib/listingFiles.ts), raw, for the CLI:
// GET /api/v1/prompts/[slug]/files/references/forms.md. Like /file it is read-only and public, always the original
// file, and answers in JSON on errors: 403 for paid prompts, 404 for an unknown slug or a path the listing doesn't have.
import { isFree } from "@/data/prompts";
import { logServerError } from "@/server/logServerError";
import { api_error, api_messages, get_api_prompt_view } from "@/server/prompts/promptApi";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/v1/prompts/[slug]/files/[...path]">,
): Promise<Response> {
  const { slug, path: segments } = await ctx.params;
  const path = segments.join("/");

  try {
    const prompt = await get_api_prompt_view(slug);
    if (!prompt) return api_error(404, api_messages.not_found);
    if (!isFree(prompt)) return api_error(403, api_messages.paid);
    const file = prompt.extraFiles?.find((candidate) => candidate.path === path);
    if (!file || file.content === null) return api_error(404, api_messages.file_not_found);

    return new Response(file.content, {
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
    });
  } catch (error) {
    return api_error(500, api_messages.server_error, logServerError(`api GET /api/v1/prompts/${slug}/files`, error));
  }
}
