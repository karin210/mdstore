"use client";

import { useState, type KeyboardEvent, type ReactElement } from "react";
import form_styles from "@/styles/form.module.css";
import utility_styles from "@/styles/utilities.module.css";
import styles from "./PostChipListField.module.css";

interface PostChipListFieldProps {
  /** The text input's id (the field's label points at it, and it gets focus when the field needs a change). */
  id: string;
  label: string;
  hint: string;
  /** What is wrong with the list, once it was edited; empty when there is nothing to say. */
  guidance_text: string;
  /** The created chips, in order. */
  items: string[];
  max_items: number;
  item_max_length: number;
  done_label: string;
  /** Accessible name of a chip's remove button, by chip text. */
  get_remove_label: (item: string) => string;
  /** The state attributes of the field (aria-invalid, data-mark, data-valid), set on the input. */
  control_state: Record<string, string | boolean | undefined>;
  on_change: (items: string[]) => void;
  on_leave: () => void;
}

/**
 * A list built as chips: a small text input with a "Done" button turns what was typed into a chip, and the
 * chips sit in a row beside the input, wrapping onto new rows when they don't fit.
 */
export function PostChipListField({
  id,
  label,
  hint,
  guidance_text,
  items,
  max_items,
  item_max_length,
  done_label,
  get_remove_label,
  control_state,
  on_change,
  on_leave,
}: PostChipListFieldProps): ReactElement {
  const [draft, set_draft] = useState("");
  const is_full = items.length >= max_items;
  const described_by = `${id}-hint ${id}-guidance`;

  /** Turns the draft into a chip; blank and repeated ones are dropped, and the input is emptied either way. */
  function commit_draft(): void {
    const text = draft.trim();
    set_draft("");
    if (text === "" || is_full) return;
    if (items.some((item) => item.toLowerCase() === text.toLowerCase())) return;
    on_change([...items, text]);
  }

  function remove_item(index: number): void {
    on_change(items.filter((_, item_index) => item_index !== index));
    document.getElementById(id)?.focus();
  }

  // Enter creates the chip instead of submitting the whole form half-filled.
  function handle_key_down(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== "Enter") return;
    event.preventDefault();
    commit_draft();
  }

  return (
    <div className={form_styles.field}>
      <label htmlFor={id} className={form_styles.label}>
        {label}
      </label>
      <div className={styles.row}>
        <div className={styles.composer}>
          <input
            id={id}
            type="text"
            autoComplete="off"
            className={`${form_styles.input} ${styles.input}`}
            value={draft}
            maxLength={item_max_length}
            disabled={is_full}
            aria-describedby={described_by}
            {...control_state}
            onChange={(event) => set_draft(event.target.value)}
            onKeyDown={handle_key_down}
            onBlur={() => {
              // What was typed but not confirmed still counts.
              commit_draft();
              on_leave();
            }}
          />
          <button type="button" className={styles.done} disabled={is_full} onClick={commit_draft}>
            {done_label}
          </button>
        </div>
        {items.length > 0 && (
          <ul className={styles.chips}>
            {items.map((item, index) => (
              <li key={item} className={styles.chip}>
                <span className={styles.chipText}>{item}</span>
                <button
                  type="button"
                  className={styles.remove}
                  title={get_remove_label(item)}
                  onClick={() => remove_item(index)}
                >
                  <span aria-hidden="true">×</span>
                  <span className={utility_styles.visuallyHidden}>{get_remove_label(item)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p id={`${id}-hint`} className={form_styles.hint}>
        {hint}
      </p>
      <p id={`${id}-guidance`} className={form_styles.guidance} aria-live="polite" hidden={guidance_text === ""}>
        {guidance_text}
      </p>
    </div>
  );
}
