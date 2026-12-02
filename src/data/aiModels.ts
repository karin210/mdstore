/**
 * The specific AI models a listing can say it was tested against, grouped by family.
 *
 * The upload form offers these models, and posts store their ids (posted_prompts.tested_models).
 *
 * PLACEHOLDER DATA: the model list is invented for now. Replace it with real models before launch;
 * keep the ids of models posts already use, or those posts lose them (unknown ids are left out, see
 * to_tested_models).
 */

/** Model families, in the order the detail page lists them. */
export const model_families = ["claude", "chatgpt", "gemini"] as const;

export type ModelFamily = (typeof model_families)[number];

/** Brand names, shown as they are in every language. */
export const model_family_names: Record<ModelFamily, string> = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  gemini: "Gemini",
};

export interface AiModel {
  family: ModelFamily;
  /** The exact model name, as the provider writes it. */
  name: string;
}

export const ai_models = {
  "claude-fable-5-2": { family: "claude", name: "Claude Fable 5.2" },
  "claude-opus-5-5": { family: "claude", name: "Claude Opus 5.5" },
  "claude-sonnet-5-5": { family: "claude", name: "Claude Sonnet 5.5" },
  "claude-haiku-5-5": { family: "claude", name: "Claude Haiku 5.5" },
  "gpt-5-1": { family: "chatgpt", name: "GPT-5.1" },
  "gpt-5-mini": { family: "chatgpt", name: "GPT-5 mini" },
  "gemini-3-pro": { family: "gemini", name: "Gemini 3 Pro" },
  "gemini-3-flash": { family: "gemini", name: "Gemini 3 Flash" },
} as const satisfies Record<string, AiModel>;

export type ModelId = keyof typeof ai_models;

/** One model a listing was tested against. */
export interface TestedModel {
  model_id: ModelId;
  /** The models that gave the best results; the detail page makes them stand out. */
  recommended: boolean;
}

/** A listing's tested models: the recommended ones first, then the others. */
export function build_tested_models(recommended: ModelId[], others: ModelId[]): TestedModel[] {
  return [
    ...recommended.map((model_id) => ({ model_id, recommended: true })),
    ...others.map((model_id) => ({ model_id, recommended: false })),
  ];
}

export function is_model_id(value: string): value is ModelId {
  return Object.hasOwn(ai_models, value);
}

/**
 * A post's tested models from its two stored lists (posted_prompts.tested_models and
 * recommended_models), in the registry's order. Ids the registry doesn't know are left out.
 */
export function to_tested_models(tested: string[], recommended: string[]): TestedModel[] {
  return (Object.keys(ai_models) as ModelId[])
    .filter((model_id) => tested.includes(model_id))
    .map((model_id) => ({ model_id, recommended: recommended.includes(model_id) }));
}
