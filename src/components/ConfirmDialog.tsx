import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import '../styles/dialog.css';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  /** Called for No, Esc and a click on the backdrop. */
  onCancel: () => void;
}

/**
 * Framed modal built on the native <dialog>: a solid card on a dimmed full-screen layer (drawn by
 * the dialog itself, so it never depends on ::backdrop), focus kept inside, Esc closes.
 * Focus starts on the cancel button.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const textId = useId();

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      try {
        dlg.showModal();
      } catch {
        dlg.show(); // still covered by the dialog's own dimmed layer
      }
      cancelRef.current?.focus();
    } else if (!open && dlg.open) dlg.close();
    if (!open) return;
    // No page scroll behind an open dialog.
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, [open]);

  // Focus trap: Tab and Shift+Tab cycle between the dialog's buttons; Esc closes.
  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key !== 'Tab') return;
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (!first || !last) return;
    const inside = buttons.includes(document.activeElement as HTMLButtonElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      aria-modal="true"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault(); // Esc: let the parent close it so state stays in sync
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel(); // backdrop
      }}
    >
      <div className="confirm-card">
        <h2 id={titleId} className="confirm-title">
          {title}
        </h2>
        <p id={textId} className="confirm-text">
          {message}
        </p>
        <div className="confirm-actions">
          <button type="button" className="btn confirm-yes" onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" className="btn confirm-no" onClick={onCancel}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
