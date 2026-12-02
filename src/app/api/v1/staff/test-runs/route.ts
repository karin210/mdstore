// Staff only: publish the test runs of a prompt revision. Called by mdstore-tests/tools/publish-prompt-test.ps1,
// which signs in as an admin and sends the Supabase access token as `Authorization: Bearer …`. The revision is
// the one whose file has `sha256`, or the one numbered `revision`. `version` (e.g. "3.1") labels that revision, and
// becomes the post's version when it is (or goes) live. See docs/test-data.md.
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { logServerError } from "@/server/logServerError";
import { api_error } from "@/server/prompts/promptApi";
import { getPostedPromptTag } from "@/server/prompts/postedPrompts";
import { createTokenSupabase } from "@/server/supabase/tokenClient";

const short_text = (max: number) => z.string().trim().min(1).max(max);

const run_schema = z.strictObject({
  test_id: short_text(120),
  scenario: short_text(120),
  framework: short_text(40),
  agent: short_text(40),
  agent_version: short_text(40).nullable(),
  model_id: short_text(80),
  model_name: short_text(80).nullable(),
  effort: short_text(20).nullable(),
  run_date: z.iso.date(),
  net_context_growth: z.int().nonnegative(),
  total_tokens: z.int().nonnegative(),
  duration_minutes: z.int().nonnegative(),
});

const body_schema = z
  .strictObject({
    slug: short_text(120),
    sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/i)
      .nullish(),
    revision: z.int().positive().nullish(),
    /** The tested version, as its mdstore-tests folder is named without the "v": 1 to 3 numbers, e.g. "3.1". */
    version: z
      .string()
      .regex(/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){0,2}$/)
      .nullish(),
    runs: z.array(run_schema).min(1).max(200),
  })
  .refine((body) => body.sha256 || body.revision, { message: "Give the file's sha256 or a revision number." });

type TestRunsRequest = z.infer<typeof body_schema>;

const messages = {
  unauthenticated: "Sign in as an admin and send the access token as a Bearer token.",
  forbidden: "Only admins publish test runs.",
  not_found: "No such prompt, or no revision of it has this file.",
  invalid: "The test runs are invalid.",
  unavailable: "The site isn't connected to its database.",
  server_error: "Something went wrong on our side. Please try again in a moment.",
} as const;

/** The SQLSTATE codes record_test_runs raises, as HTTP statuses. */
const status_of_code: Record<string, [number, string]> = {
  MD401: [401, messages.unauthenticated],
  MD428: [403, messages.forbidden],
  PGRST301: [401, messages.unauthenticated],
  PGRST303: [401, messages.unauthenticated],
  MD403: [403, messages.forbidden],
  "42501": [403, messages.forbidden],
  MD404: [404, messages.not_found],
  MD422: [422, messages.invalid],
};

export async function POST(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return api_error(401, messages.unauthenticated);

  let body: TestRunsRequest;
  try {
    const parsed = body_schema.safeParse(await request.json());
    if (!parsed.success)
      return Response.json({ status: 422, message: messages.invalid, issues: parsed.error.issues }, { status: 422 });
    body = parsed.data;
  } catch {
    return api_error(422, messages.invalid);
  }

  try {
    const supabase = createTokenSupabase(token);
    if (!supabase) return api_error(503, messages.unavailable);

    const { data, error } = await supabase.rpc("record_test_runs", {
      p_slug: body.slug,
      p_content_sha256: body.sha256 ?? null,
      p_revision_number: body.revision ?? null,
      p_runs: body.runs,
      p_version: body.version ?? null,
    });
    if (error) {
      const known = status_of_code[error.code];
      // record_test_runs names what it refused (the run, the version), so its own message says more.
      if (known)
        return api_error(known[0], error.code === "MD404" || error.code === "MD422" ? error.message : known[1]);
      return api_error(500, messages.server_error, logServerError("api POST /api/v1/staff/test-runs", error));
    }

    const result = data as {
      revision_number: number;
      version: string | null;
      is_live: boolean;
      inserted: number;
      updated: number;
    };
    if (result.is_live) revalidateTag(getPostedPromptTag(body.slug), "max");
    return Response.json({ slug: body.slug, ...result });
  } catch (error) {
    return api_error(500, messages.server_error, logServerError("api POST /api/v1/staff/test-runs", error));
  }
}
