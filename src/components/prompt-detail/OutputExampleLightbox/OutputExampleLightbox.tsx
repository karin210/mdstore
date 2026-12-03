"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactElement } from "react";
import type { OutputExample } from "@/data/prompts";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/shared/icons/icons";
import modal_styles from "@/styles/modal.module.css";
import styles from "./OutputExampleLightbox.module.css";

interface OutputExampleLightboxProps {
  examples: OutputExample[];
  /** The example shown, or null while the lightbox is closed. */
  open_index: number | null;
  on_navigate: (index: number) => void;
  on_close: () => void;
}

/**
 * A listing's screenshots at full size, in a native modal <dialog>: previous / next buttons (and the arrow keys)
 * step through them, wrapping around; the X, Escape and a click on the backdrop close it. The browser traps focus
 * inside while it is open and returns it to the thumbnail that opened it.
 */
export function OutputExampleLightbox({
  examples,
  open_index,
  on_navigate,
  on_close,
}: OutputExampleLightboxProps): ReactElement {
  const t = useTranslations("promptDetail.examples.lightbox");
  const dialog_ref = useRef<HTMLDialogElement>(null);
  // Set when a press starts on the backdrop, so a drag that only ends there (selecting a caption) doesn't close it.
  const pressed_backdrop_ref = useRef(false);
  const count = examples.length;
  const example = open_index === null ? null : examples[open_index];
  const has_several = count > 1;

  useEffect(() => {
    const dialog = dialog_ref.current;
    if (!dialog) return;
    if (open_index !== null && !dialog.open) dialog.showModal();
    if (open_index === null && dialog.open) dialog.close();
  }, [open_index]);

  function step(offset: number): void {
    if (open_index === null || !has_several) return;
    on_navigate((open_index + offset + count) % count);
  }

  function close(): void {
    dialog_ref.current?.close();
  }

  // The dialog box is filled by its content, so a press whose target is the dialog itself landed on the backdrop.
  function handle_pointer_down(event: PointerEvent<HTMLDialogElement>): void {
    pressed_backdrop_ref.current = event.target === event.currentTarget;
  }

  function handle_click(event: MouseEvent<HTMLDialogElement>): void {
    if (pressed_backdrop_ref.current && event.target === event.currentTarget) close();
    pressed_backdrop_ref.current = false;
  }

  function handle_key_down(event: KeyboardEvent<HTMLDialogElement>): void {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  }

  const number = open_index === null ? 0 : open_index + 1;

  return (
    <dialog
      ref={dialog_ref}
      className={styles.lightbox}
      aria-label={t("label", { number, count })}
      onClose={on_close}
      onPointerDown={handle_pointer_down}
      onClick={handle_click}
      onKeyDown={handle_key_down}
    >
      {/* First in the dialog, so it is the control that takes focus when the lightbox opens. */}
      <button
        type="button"
        className={modal_styles.closeFloating}
        aria-label={t("close")}
        title={t("close")}
        onClick={close}
      >
        <span aria-hidden="true">×</span>
      </button>
      {example && (
        <figure className={styles.figure}>
          <div className={styles.frame}>
            <Image
              key={example.src}
              src={example.src}
              alt={example.alt}
              fill
              sizes="(min-width: 68rem) 64rem, 100vw"
              className={styles.image}
              // Same reason as the thumbnails: Storage and blob: URLs can't go through the optimizer.
              unoptimized={!example.src.startsWith("/")}
            />
            {has_several && (
              <>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.previous}`}
                  aria-label={t("previous")}
                  title={t("previous")}
                  onClick={() => step(-1)}
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.next}`}
                  aria-label={t("next")}
                  title={t("next")}
                  onClick={() => step(1)}
                >
                  <ChevronRightIcon />
                </button>
              </>
            )}
          </div>
          {(example.caption || has_several) && (
            <figcaption className={styles.footer}>
              {example.caption && <span className={styles.caption}>{example.caption}</span>}
              {has_several && <span className={styles.counter}>{t("counter", { number, count })}</span>}
            </figcaption>
          )}
        </figure>
      )}
    </dialog>
  );
}
