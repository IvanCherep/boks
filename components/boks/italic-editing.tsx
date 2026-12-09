"use client";

import { useCallback, useState, type ClipboardEvent, type KeyboardEvent, type RefObject } from "react";
import { toggleItalic, withItalicFromHtml } from "@/lib/boks/italic";
import { defineMessages } from "@/lib/i18n/messages";
import { useMessages } from "@/components/boks/ui-language";

/*
 * Italics in a plain text field (`docs/italics.md`).
 *
 * A bok's text is plain, so italics are written into it as `*слово*`. The
 * field gets three ways to make them, none of which asks the author to know
 * the mark: a «Курсив» button over a selection, ⌘I / Ctrl+I, and a paste from
 * Word or Google Docs that keeps the document's italics.
 *
 * Every change goes through `insertText`, so the browser's own undo still
 * takes it back; where that is refused the value is set directly.
 */

const italicWords = defineMessages(
  {
    button: "Italic",
    hint: "Select words and press «Italic». In the field they get asterisks; readers see italics.",
  },
  {
    ru: {
      button: "Курсив",
      hint: "Выделите слова и нажмите «Курсив». В поле они встанут в звёздочки, читатель увидит курсив.",
    },
  },
);

/**
 * Italics for one text field: give `attach` to the field's `ref`, spread `onPaste` and `onKeyDown` on
 * `<textarea>` and give `toggle` to an `ItalicButton`. A field that keeps its
 * own ref object passes it in, and it is filled as before.
 */
export function useItalicField(setValue: (next: string) => void, fieldRef?: RefObject<HTMLTextAreaElement | null>) {
  // A callback ref into state: the button needs the field, and render never reads a ref.
  const [field, setField] = useState<HTMLTextAreaElement | null>(null);
  const attach = useCallback(
    (element: HTMLTextAreaElement | null) => {
      setField(element);
      if (fieldRef) fieldRef.current = element;
    },
    [fieldRef],
  );

  const replace = useCallback(
    (field: HTMLTextAreaElement, next: string, selectStart: number, selectEnd: number) => {
      const old = field.value;
      // Only the part that changed is typed over, so undo takes back just that.
      let head = 0;
      while (head < old.length && head < next.length && old[head] === next[head]) head++;
      let tail = 0;
      while (tail < old.length - head && tail < next.length - head && old[old.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
      field.focus();
      field.setSelectionRange(head, old.length - tail);
      const typed = typeof document !== "undefined" && document.execCommand?.("insertText", false, next.slice(head, next.length - tail));
      if (!typed || field.value !== next) setValue(next);
      requestAnimationFrame(() => field.setSelectionRange(selectStart, selectEnd));
    },
    [setValue],
  );

  const toggleIn = useCallback(
    (target: HTMLTextAreaElement | null) => {
      if (!target || target.readOnly || target.disabled) return;
      const result = toggleItalic(target.value, target.selectionStart, target.selectionEnd);
      if (result.value === target.value) {
        target.focus();
        return;
      }
      replace(target, result.value, result.start, result.end);
    },
    [replace],
  );
  const toggle = useCallback(() => toggleIn(field), [toggleIn, field]);

  const onPaste = useCallback(
    (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const marked = withItalicFromHtml(event.clipboardData.getData("text/plain"), event.clipboardData.getData("text/html"));
      if (!marked) return;
      const target = event.currentTarget;
      if (target.readOnly || target.disabled) return;
      event.preventDefault();
      const start = target.selectionStart;
      const next = target.value.slice(0, start) + marked + target.value.slice(target.selectionEnd);
      replace(target, next, start + marked.length, start + marked.length);
    },
    [replace],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      // `code`, not `key`: on a Russian layout the same key is «ш».
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.code === "KeyI") {
        event.preventDefault();
        toggleIn(event.currentTarget);
      }
    },
    [toggleIn],
  );

  return { attach, onPaste, onKeyDown, toggle };
}

/** The «Курсив» button and its one-line hint, for over or under a text field. */
export function ItalicButton({ onToggle, className = "" }: { onToggle: () => void; className?: string }) {
  const words = useMessages(italicWords);
  // The shortcut is named only in the tooltip, which only a mouse ever shows,
  // and in that computer's own words; a phone gets the button alone.
  const [shortcut, setShortcut] = useState("");
  const nameShortcut = () => {
    if (shortcut) return;
    setShortcut(/Mac/i.test(navigator.platform || navigator.userAgent) ? "⌘I" : "Ctrl+I");
  };
  return (
    <div className={`italic-tool ${className}`}>
      <button
        type="button"
        className="italic-tool__button"
        // Keep the selection in the field: a click would otherwise take the focus.
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={nameShortcut}
        onClick={onToggle}
        title={shortcut || undefined}
        aria-keyshortcuts={shortcut ? (shortcut === "⌘I" ? "Meta+I" : "Control+I") : undefined}
      >
        <em>{words.button}</em>
      </button>
      <span className="italic-tool__hint">{words.hint}</span>
    </div>
  );
}
