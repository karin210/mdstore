import { UserError, type CommandContext } from "./context.js";
import { download_extra_files, install_prompt, report_stale_files } from "./install.js";
import type { Tool } from "./kinds.js";
import { read_lockfile, write_lockfile } from "./lockfile.js";
import { resolve_inside_root } from "./paths.js";
import { detect_tool, NoTargetError, plan_custom_path, plan_install, prompt_not_installable } from "./targets.js";
import { is_valid_slug } from "./validation.js";

export interface AddOptions {
  tool?: Tool;
  path?: string;
  yes: boolean;
}

/** `mdstore add <slug>`: downloads a free prompt, verifies it, installs it for the tool and records it in the lockfile. */
export async function add_command(context: CommandContext, slug: string, options: AddOptions): Promise<void> {
  const { root, client, log } = context;
  if (!is_valid_slug(slug)) {
    throw new UserError(
      `"${slug}" isn't a prompt name. Names use lowercase letters, digits and dashes, like "global".`,
    );
  }
  // Refuse a bad --path before any download.
  if (options.path !== undefined) resolve_inside_root(root, options.path);

  const lock = await read_lockfile(root);
  const details = await client.get_prompt(slug);
  if (details.priceUsd > 0 || details.sha256 === null) throw client.paid_error(slug);
  if (details.kind === "prompt") throw new UserError(prompt_not_installable(slug));

  let tool = options.tool;
  if (!tool) {
    const detected = detect_tool(root);
    tool = detected.tool;
    log(
      detected.marker
        ? `Detected ${tool} (found ${detected.marker}). Use --tool to pick another.`
        : `No AI tool detected; using agents. Use --tool to pick another.`,
    );
  }

  // Checked before downloading. --path covers a skill or agent for a tool whose folder mdstore doesn't know.
  let plan;
  try {
    plan = plan_install(details.kind, tool, slug);
  } catch (error) {
    if (!(error instanceof NoTargetError)) throw error;
    if (options.path === undefined) throw new UserError(error.message);
    plan = plan_custom_path(options.path);
  }
  if (options.path !== undefined) plan = plan_custom_path(options.path);
  // An agents folder reads every .md in it as an agent, so a folder's other files can't go there by default.
  if (details.kind === "agent" && details.extraFiles.length > 0 && options.path === undefined) {
    throw new UserError(
      `"${slug}" is an agent with ${details.extraFiles.length} other file${details.extraFiles.length === 1 ? "" : "s"}, which can't go in ${tool}'s agents folder. Use --path <file> to choose where it goes; its other files go beside it.`,
    );
  }
  const content = await client.get_prompt_file(slug);
  const extra_files = await download_extra_files(context, slug, details);
  const result = await install_prompt({
    root,
    details,
    content,
    extra_files,
    tool,
    plan,
    assume_yes: options.yes,
    previous: lock.prompts[slug],
  });

  lock.prompts[slug] = result.entry;
  await write_lockfile(root, lock);

  const others = details.extraFiles.length;
  const with_others = others > 0 ? ` with ${others} other file${others === 1 ? "" : "s"} beside it` : "";
  log(
    result.wrote_file
      ? `Installed ${slug} v${details.version} (${details.kind}) to ${plan.file}${with_others}.`
      : `${slug} v${details.version} is already in ${plan.file}${with_others}.`,
  );
  report_stale_files(context, slug, result);
}
