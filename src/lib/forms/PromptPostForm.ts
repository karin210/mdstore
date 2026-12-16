import { BaseForm } from "@/lib/forms/BaseForm";
import {
  checkCategory,
  checkKind,
  checkList,
  checkText,
  check_coauthors,
  check_output_examples,
  check_picked_files,
  PROMPT_POST_FIELDS,
  type PromptKind,
  type PromptPostField,
  type ValidationIssue,
} from "@/lib/validation/promptPost";

/**
 * One output example on the form: a picked image (`file`, uploaded on submit; `path` stays null until
 * then) or one already stored (`path` set, no file), like those of the previous version.
 */
export interface OutputExampleItem {
  id: string;
  caption: string;
  path: string | null;
  file: File | null;
}

/**
 * The listing's files as picked: every Markdown file with its path in the folder (just its name when files are
 * picked one by one) and which of them is the main file. See check_picked_files.
 */
export interface PostFiles {
  items: { path: string; file: File }[];
  entry_path: string | null;
}

export interface PromptPostValues {
  kind: PromptKind;
  title: string;
  tagline: string;
  summary: string;
  category: string;
  meantFor: string;
  highlights: string;
  usageSteps: string;
  /** The main file and its extra files; null until something is picked. */
  file: PostFiles | null;
  outputExamples: OutputExampleItem[];
  /** Usernames (without @) to add as co-authors of a new post; a revision leaves it empty. */
  coauthors: string[];
}

const EMPTY_POST: PromptPostValues = {
  kind: "prompt",
  title: "",
  tagline: "",
  summary: "",
  category: "",
  meantFor: "",
  highlights: "",
  usageSteps: "",
  file: null,
  outputExamples: [],
  coauthors: [],
};

/**
 * The upload form's fields and rules; the server actions re-check everything.
 * - New post: starts empty and needs a file (or a folder of them).
 * - New revision of a post: starts from the latest revision's values; the files are optional
 *   (left out, the previous ones are kept; picked, they replace them all).
 */
export class PromptPostForm extends BaseForm<PromptPostField, PromptPostValues, ValidationIssue> {
  private readonly is_revision: boolean;

  constructor(initial_values?: Omit<PromptPostValues, "file" | "coauthors">) {
    // A revision's co-authors are managed from its review, not here.
    super(initial_values ? { ...initial_values, file: null, coauthors: [] } : EMPTY_POST, PROMPT_POST_FIELDS);
    this.is_revision = initial_values !== undefined;
  }

  protected getFieldIssue(field: PromptPostField): ValidationIssue | null {
    const values = this.values;
    switch (field) {
      case "kind":
        return checkKind(values.kind);
      case "title":
      case "tagline":
      case "summary":
        return checkText(field, values[field]);
      case "meantFor":
      case "highlights":
      case "usageSteps":
        return checkList(field, values[field]);
      case "category":
        return checkCategory(values.category);
      case "file":
        return check_picked_files(
          values.file && {
            entry_path: values.file.entry_path,
            files: values.file.items.map((item) => ({ path: item.path, name: item.file.name, size: item.file.size })),
          },
          values.kind,
          this.is_revision,
        );
      case "outputExamples":
        return check_output_examples(values.outputExamples);
      case "coauthors":
        return check_coauthors(values.coauthors);
    }
  }

  /**
   * The values as the multipart body the server actions read: the main file as `file`, and each extra file as an
   * `extraFile` with its path in `extraFilePath`, in the same order (files travel as Files). The output
   * examples travel as storage paths, so every picked image must be uploaded first (those without a path are left out).
   */
  toFormData(): FormData {
    const formData = new FormData();
    const values = this.values;
    formData.set("kind", values.kind);
    formData.set("title", values.title);
    formData.set("tagline", values.tagline);
    formData.set("summary", values.summary);
    formData.set("category", values.category);
    formData.set("meantFor", values.meantFor);
    formData.set("highlights", values.highlights);
    formData.set("usageSteps", values.usageSteps);
    values.outputExamples.forEach((example) => {
      if (!example.path) return;
      formData.append("outputExample", example.path);
      formData.append("outputExampleCaption", example.caption);
    });
    const entry = values.file?.items.find((item) => item.path === values.file?.entry_path);
    if (values.file && entry) {
      formData.set("file", entry.file);
      values.file.items.forEach((item) => {
        if (item === entry) return;
        formData.append("extraFile", item.file);
        formData.append("extraFilePath", item.path);
      });
    }
    if (!this.is_revision) values.coauthors.forEach((username) => formData.append("coauthor", username));
    return formData;
  }
}
