import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { isFree } from "@/data/prompts";
import { routing } from "@/i18n/routing";
import { build_listing_zip } from "@/lib/listingZip";
import { logServerError } from "@/server/logServerError";
import { getPromptView } from "@/server/prompts/getPromptView";

/**
 * Serves a free prompt (catalogue or posted) as a download: its .md file, or a .zip of its folder when it has extra
 * files (src/lib/listingZip.ts), each file in the reader's language when a reviewer translated it. Paid files are never
 * served here.
 */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/[locale]/prompts/[slug]/download">,
): Promise<Response> {
  const { locale: requestedLocale, slug } = await ctx.params;
  const locale = hasLocale(routing.locales, requestedLocale) ? requestedLocale : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "promptDetail.download" });

  try {
    const prompt = await getPromptView(slug, locale);

    if (!prompt) {
      return Response.json({ message: t("notFound") }, { status: 404 });
    }
    if (!isFree(prompt) || prompt.fullMarkdown === null) {
      return Response.json({ message: t("purchaseRequired") }, { status: 403 });
    }

    const extra_files = (prompt.extraFiles ?? []).flatMap((file) =>
      file.content === null ? [] : [{ path: file.path, content: file.content }],
    );
    if (extra_files.length > 0) {
      const zip = build_listing_zip({
        slug: prompt.slug,
        kind: prompt.kind,
        fileName: prompt.fileName,
        content: prompt.fullMarkdown,
        extraFiles: extra_files,
      });
      return new Response(new Blob([zip as Uint8Array<ArrayBuffer>]), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${prompt.slug}.zip"`,
        },
      });
    }

    return new Response(prompt.fullMarkdown, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${prompt.fileName}"`,
      },
    });
  } catch (error) {
    const requestId = logServerError(`download GET /prompts/${slug}/download`, error);

    return Response.json({ message: t("serverError"), requestId }, { status: 500 });
  }
}
