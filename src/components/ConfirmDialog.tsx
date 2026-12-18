import { useEffect, useId, useRef } from 'react';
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

/** Framed modal built on the native <dialog>. Focus starts on the cancel button. */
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
      dlg.showModal();
      cancelRef.current?.focus();
    } else if (!open && dlg.open) dlg.close();
  }, [open]);

  return createPortal(
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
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
